import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';

import { api, Task, TaskPriority, TaskStats, TaskStatus } from '../api/client';
import { StatsBar } from '../components/StatsBar';
import { TaskCard } from '../components/TaskCard';
import { Chip, ErrorText } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { colors, priorityMeta, radius, statusMeta } from '../theme';
import type { RootStackParamList } from '../navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'Tasks'>;

export default function TasksScreen({ navigation }: Props) {
  const { user, logout } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [stats, setStats] = useState<TaskStats | null>(null);
  const [status, setStatus] = useState<TaskStatus | undefined>();
  const [priority, setPriority] = useState<TaskPriority | undefined>();
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable onPress={logout} hitSlop={10} style={{ paddingHorizontal: 8 }}>
          <Text style={{ color: colors.primary, fontWeight: '600' }}>Log out</Text>
        </Pressable>
      ),
    });
  }, [navigation, logout]);

  // Debounce the search box so we don't hit the API on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const load = useCallback(async () => {
    try {
      setError(null);
      const [list, s] = await Promise.all([
        api.listTasks({ status, priority, search: debouncedSearch || undefined }),
        api.stats(),
      ]);
      setTasks(list.items);
      setStats(s);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [status, priority, debouncedSearch]);

  // Reload whenever the screen gains focus (e.g. after creating/editing a task) or filters change.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  async function cycleStatus(task: Task, next: TaskStatus) {
    // Optimistic update: change the UI immediately, roll back if the API call fails.
    const previous = tasks;
    setTasks((ts) => ts.map((t) => (t.id === task.id ? { ...t, status: next } : t)));
    try {
      await api.updateTask(task.id, { status: next });
      load();
    } catch (e) {
      setTasks(previous);
      setError((e as Error).message);
    }
  }

  const header = (
    <View>
      <Text style={styles.greeting}>Hi, {user?.full_name.split(' ')[0]} 👋</Text>
      <StatsBar stats={stats} />
      <TextInput
        style={styles.search}
        placeholder="Search tasks…"
        placeholderTextColor={colors.muted}
        value={search}
        onChangeText={setSearch}
      />
      <View style={styles.chips}>
        {(Object.keys(statusMeta) as TaskStatus[]).map((s) => (
          <Chip
            key={s}
            label={statusMeta[s].label}
            color={statusMeta[s].color}
            selected={status === s}
            onPress={() => setStatus(status === s ? undefined : s)}
          />
        ))}
        {(Object.keys(priorityMeta) as TaskPriority[]).map((p) => (
          <Chip
            key={p}
            label={priorityMeta[p].label}
            color={priorityMeta[p].color}
            selected={priority === p}
            onPress={() => setPriority(priority === p ? undefined : p)}
          />
        ))}
      </View>
      <ErrorText message={error} />
    </View>
  );

  return (
    <View style={styles.screen}>
      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={colors.primary} />
      ) : (
        <FlatList
          data={tasks}
          keyExtractor={(t) => String(t.id)}
          contentContainerStyle={styles.list}
          ListHeaderComponent={header}
          ListEmptyComponent={
            <Text style={styles.empty}>
              {status || priority || debouncedSearch ? 'No tasks match these filters.' : 'No tasks yet. Tap + to add one.'}
            </Text>
          }
          renderItem={({ item }) => (
            <TaskCard
              task={item}
              onPress={() => navigation.navigate('TaskForm', { task: item })}
              onCycleStatus={(next) => cycleStatus(item, next)}
            />
          )}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
        />
      )}

      <Pressable accessibilityLabel="Add task" style={styles.fab} onPress={() => navigation.navigate('TaskForm', {})}>
        <Text style={styles.fabText}>+</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  list: { padding: 16, paddingBottom: 100, width: '100%', maxWidth: 720, alignSelf: 'center' },
  greeting: { fontSize: 22, fontWeight: '700', color: colors.text, marginBottom: 12 },
  search: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 16,
    marginBottom: 10,
    color: colors.text,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 6 },
  empty: { textAlign: 'center', color: colors.muted, marginTop: 40, fontSize: 15 },
  fab: {
    position: 'absolute',
    right: 24,
    bottom: 32,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  fabText: { color: '#fff', fontSize: 32, lineHeight: 34, fontWeight: '400' },
});
