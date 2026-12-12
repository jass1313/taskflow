import { StyleSheet, Text, View } from 'react-native';

import { TaskStats } from '../api/client';
import { colors, radius, statusMeta } from '../theme';

export function StatsBar({ stats }: { stats: TaskStats | null }) {
  if (!stats) return null;
  const pct = Math.round(stats.completion_rate * 100);
  const items = [
    { label: 'Total', value: stats.total, color: colors.text },
    { label: 'To do', value: stats.todo, color: statusMeta.todo.color },
    { label: 'Doing', value: stats.in_progress, color: statusMeta.in_progress.color },
    { label: 'Done', value: stats.done, color: statusMeta.done.color },
    { label: 'Overdue', value: stats.overdue, color: colors.danger },
  ];

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        {items.map((i) => (
          <View key={i.label} style={styles.stat}>
            <Text style={[styles.value, { color: i.color }]}>{i.value}</Text>
            <Text style={styles.label}>{i.label}</Text>
          </View>
        ))}
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${pct}%` }]} />
      </View>
      <Text style={styles.caption}>{pct}% complete</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius, padding: 14, borderWidth: 1, borderColor: colors.border, marginBottom: 12 },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  stat: { alignItems: 'center', flex: 1 },
  value: { fontSize: 20, fontWeight: '700' },
  label: { fontSize: 12, color: colors.muted, marginTop: 2 },
  track: { height: 6, backgroundColor: colors.border, borderRadius: 3, marginTop: 12, overflow: 'hidden' },
  fill: { height: 6, backgroundColor: statusMeta.done.color },
  caption: { fontSize: 12, color: colors.muted, marginTop: 6, textAlign: 'right' },
});
