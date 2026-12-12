from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Task, TaskPriority, TaskStatus, User
from ..schemas import TaskCreate, TaskList, TaskOut, TaskStats, TaskUpdate
from ..security import get_current_user

router = APIRouter(prefix="/api/tasks", tags=["tasks"])


def _get_owned_task(task_id: int, db: Session, user: User) -> Task:
    task = db.get(Task, task_id)
    # Return 404 (not 403) for other users' tasks so IDs can't be probed.
    if task is None or task.owner_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Task not found")
    return task


@router.get("", response_model=TaskList)
def list_tasks(
    status_: TaskStatus | None = Query(default=None, alias="status"),
    priority: TaskPriority | None = None,
    search: str | None = Query(default=None, max_length=100),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=100),
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    query = select(Task).where(Task.owner_id == user.id)
    if status_:
        query = query.where(Task.status == status_)
    if priority:
        query = query.where(Task.priority == priority)
    if search:
        like = f"%{search}%"
        query = query.where(or_(Task.title.ilike(like), Task.description.ilike(like)))

    total = db.scalar(select(func.count()).select_from(query.subquery()))
    items = db.scalars(query.order_by(Task.created_at.desc(), Task.id.desc()).offset(skip).limit(limit)).all()
    return TaskList(items=items, total=total)


@router.get("/stats", response_model=TaskStats)
def task_stats(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    rows = db.execute(
        select(Task.status, func.count()).where(Task.owner_id == user.id).group_by(Task.status)
    ).all()
    counts = {s.value: 0 for s in TaskStatus}
    counts.update({row[0].value: row[1] for row in rows})
    total = sum(counts.values())
    overdue = db.scalar(
        select(func.count()).where(
            Task.owner_id == user.id,
            Task.status != TaskStatus.done,
            Task.due_date < date.today(),
        )
    )
    return TaskStats(
        total=total,
        overdue=overdue,
        completion_rate=round(counts["done"] / total, 2) if total else 0.0,
        **counts,
    )


@router.post("", response_model=TaskOut, status_code=status.HTTP_201_CREATED)
def create_task(payload: TaskCreate, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    task = Task(**payload.model_dump(), owner_id=user.id)
    db.add(task)
    db.commit()
    db.refresh(task)
    return task


@router.get("/{task_id}", response_model=TaskOut)
def get_task(task_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return _get_owned_task(task_id, db, user)


@router.patch("/{task_id}", response_model=TaskOut)
def update_task(
    task_id: int, payload: TaskUpdate, db: Session = Depends(get_db), user: User = Depends(get_current_user)
):
    task = _get_owned_task(task_id, db, user)
    for field, value in payload.model_dump(exclude_unset=True).items():
        if field in {"title", "status", "priority"} and value is None:
            raise HTTPException(422, f"{field} cannot be null")
        setattr(task, field, value)
    db.commit()
    db.refresh(task)
    return task


@router.delete("/{task_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_task(task_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    task = _get_owned_task(task_id, db, user)
    db.delete(task)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
