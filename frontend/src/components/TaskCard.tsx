import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Task, TaskStatus } from '../api/client';
import { colors, priorityMeta, radius, statusMeta } from '../theme';

const NEXT_STATUS: Record<TaskStatus, TaskStatus> = { todo: 'in_progress', in_progress: 'done', done: 'todo' };

function isOverdue(task: Task) {
  if (!task.due_date || task.status === 'done') return false;
  return task.due_date < new Date().toISOString().slice(0, 10);
}

export function TaskCard({
  task,
  onPress,
  onCycleStatus,
}: {
  task: Task;
  onPress: () => void;
  onCycleStatus: (next: TaskStatus) => void;
}) {
  const status = statusMeta[task.status];
  const priority = priorityMeta[task.priority];
  const overdue = isOverdue(task);

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}>
      <Pressable
        accessibilityLabel={`Status: ${status.label}. Tap to change.`}
        onPress={() => onCycleStatus(NEXT_STATUS[task.status])}
        hitSlop={8}
        style={[styles.statusDot, { borderColor: status.color, backgroundColor: task.status === 'done' ? status.color : 'transparent' }]}
      >
        {task.status === 'done' && <Text style={styles.check}>✓</Text>}
        {task.status === 'in_progress' && <View style={[styles.half, { backgroundColor: status.color }]} />}
      </Pressable>

      <View style={{ flex: 1 }}>
        <Text style={[styles.title, task.status === 'done' && styles.doneTitle]} numberOfLines={1}>
          {task.title}
        </Text>
        {!!task.description && (
          <Text style={styles.desc} numberOfLines={2}>
            {task.description}
          </Text>
        )}
        <View style={styles.meta}>
          <Text style={[styles.badge, { color: priority.color, backgroundColor: priority.color + '1A' }]}>{priority.label}</Text>
          <Text style={[styles.badge, { color: status.color, backgroundColor: status.color + '1A' }]}>{status.label}</Text>
          {task.due_date && (
            <Text style={[styles.due, overdue && { color: colors.danger, fontWeight: '600' }]}>
              {overdue ? 'Overdue · ' : 'Due '}
              {task.due_date}
            </Text>
          )}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: radius,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statusDot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, marginTop: 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  half: { position: 'absolute', left: 0, top: 0, bottom: 0, width: '50%' },
  check: { color: '#fff', fontSize: 13, fontWeight: '800' },
  title: { fontSize: 16, fontWeight: '600', color: colors.text },
  doneTitle: { textDecorationLine: 'line-through', color: colors.muted },
  desc: { color: colors.muted, marginTop: 4, fontSize: 14 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 8 },
  badge: { fontSize: 12, fontWeight: '600', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  due: { fontSize: 12, color: colors.muted },
});
