from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app

engine = create_engine(
    "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
)
TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)


def override_get_db():
    db = TestingSession()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db


@pytest.fixture(autouse=True)
def fresh_db():
    Base.metadata.create_all(bind=engine)
    yield
    Base.metadata.drop_all(bind=engine)


@pytest.fixture
def client():
    return TestClient(app)


def auth_headers(client, email="ada@example.com", password="password123"):
    client.post("/api/auth/register", json={"email": email, "full_name": "Ada", "password": password})
    res = client.post("/api/auth/token", data={"username": email, "password": password})
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


# ---------- auth ----------
def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}


def test_register_and_me(client):
    headers = auth_headers(client)
    res = client.get("/api/auth/me", headers=headers)
    assert res.status_code == 200
    assert res.json()["email"] == "ada@example.com"


def test_duplicate_email_rejected(client):
    body = {"email": "a@b.com", "full_name": "A", "password": "password123"}
    assert client.post("/api/auth/register", json=body).status_code == 201
    assert client.post("/api/auth/register", json=body).status_code == 409


def test_short_password_rejected(client):
    body = {"email": "a@b.com", "full_name": "A", "password": "short"}
    assert client.post("/api/auth/register", json=body).status_code == 422


def test_wrong_password(client):
    auth_headers(client)
    res = client.post("/api/auth/token", data={"username": "ada@example.com", "password": "nope12345"})
    assert res.status_code == 401


def test_requires_auth(client):
    assert client.get("/api/tasks").status_code == 401
    assert client.get("/api/tasks", headers={"Authorization": "Bearer garbage"}).status_code == 401


# ---------- tasks ----------
def test_task_crud(client):
    h = auth_headers(client)
    res = client.post("/api/tasks", json={"title": "Write README", "priority": "high"}, headers=h)
    assert res.status_code == 201
    task = res.json()
    assert task["status"] == "todo" and task["priority"] == "high"

    res = client.patch(f"/api/tasks/{task['id']}", json={"status": "done"}, headers=h)
    assert res.json()["status"] == "done"
    assert res.json()["title"] == "Write README"  # untouched

    assert client.get(f"/api/tasks/{task['id']}", headers=h).status_code == 200
    assert client.delete(f"/api/tasks/{task['id']}", headers=h).status_code == 204
    assert client.get(f"/api/tasks/{task['id']}", headers=h).status_code == 404


def test_filters_and_search(client):
    h = auth_headers(client)
    client.post("/api/tasks", json={"title": "Buy milk", "priority": "low"}, headers=h)
    client.post("/api/tasks", json={"title": "Fix login bug", "priority": "high", "status": "in_progress"}, headers=h)
    client.post("/api/tasks", json={"title": "Deploy", "description": "fix CI first"}, headers=h)

    assert client.get("/api/tasks", headers=h).json()["total"] == 3
    assert client.get("/api/tasks?priority=high", headers=h).json()["total"] == 1
    assert client.get("/api/tasks?status=in_progress", headers=h).json()["total"] == 1
    assert client.get("/api/tasks?search=fix", headers=h).json()["total"] == 2  # title + description
    page = client.get("/api/tasks?limit=2", headers=h).json()
    assert len(page["items"]) == 2 and page["total"] == 3


def test_users_cannot_see_each_others_tasks(client):
    h1 = auth_headers(client, "one@example.com")
    h2 = auth_headers(client, "two@example.com")
    task_id = client.post("/api/tasks", json={"title": "Private"}, headers=h1).json()["id"]

    assert client.get("/api/tasks", headers=h2).json()["total"] == 0
    assert client.get(f"/api/tasks/{task_id}", headers=h2).status_code == 404
    assert client.patch(f"/api/tasks/{task_id}", json={"title": "x"}, headers=h2).status_code == 404
    assert client.delete(f"/api/tasks/{task_id}", headers=h2).status_code == 404


def test_stats(client):
    h = auth_headers(client)
    yesterday = (date.today() - timedelta(days=1)).isoformat()
    client.post("/api/tasks", json={"title": "a", "status": "done"}, headers=h)
    client.post("/api/tasks", json={"title": "b", "due_date": yesterday}, headers=h)
    client.post("/api/tasks", json={"title": "c", "status": "in_progress"}, headers=h)
    client.post("/api/tasks", json={"title": "d", "status": "done"}, headers=h)

    stats = client.get("/api/tasks/stats", headers=h).json()
    assert stats == {
        "total": 4, "todo": 1, "in_progress": 1, "done": 2, "overdue": 1, "completion_rate": 0.5,
    }


def test_patch_null_title_rejected(client):
    h = auth_headers(client)
    task_id = client.post("/api/tasks", json={"title": "a"}, headers=h).json()["id"]
    assert client.patch(f"/api/tasks/{task_id}", json={"title": None}, headers=h).status_code == 422
