import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useLayoutEffect, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';

import { api, TaskPriority, TaskStatus } from '../api/client';
import { Button, Chip, ErrorText, Field } from '../components/ui';
import { colors, priorityMeta, statusMeta } from '../theme';
import type { RootStackParamList } from '../navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'TaskForm'>;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Create a new task, or edit/delete an existing one. */
export default function TaskFormScreen({ navigation, route }: Props) {
  const existing = route.params?.task;
  const [title, setTitle] = useState(existing?.title ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [status, setStatus] = useState<TaskStatus>(existing?.status ?? 'todo');
  const [priority, setPriority] = useState<TaskPriority>(existing?.priority ?? 'medium');
  const [dueDate, setDueDate] = useState(existing?.due_date ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useLayoutEffect(() => {
    navigation.setOptions({ title: existing ? 'Edit task' : 'New task' });
  }, [navigation, existing]);

  async function save() {
    setError(null);
    if (!title.trim()) return setError('Title is required.');
    if (dueDate && !DATE_RE.test(dueDate)) return setError('Due date must look like YYYY-MM-DD.');

    const input = {
      title: title.trim(),
      description: description.trim() || null,
      status,
      priority,
      due_date: dueDate || null,
    };
    setSaving(true);
    try {
      if (existing) await api.updateTask(existing.id, input);
      else await api.createTask(input);
      navigation.goBack();
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  }

  async function doDelete() {
    if (!existing) return;
    try {
      await api.deleteTask(existing.id);
      navigation.goBack();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  function confirmDelete() {
    // Alert.alert has no buttons on web, so fall back to window.confirm there.
    if (Platform.OS === 'web') {
      if (window.confirm('Delete this task?')) doDelete();
      return;
    }
    Alert.alert('Delete task?', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: doDelete },
    ]);
  }

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <Field label="Title" value={title} onChangeText={setTitle} placeholder="What needs doing?" autoFocus={!existing} />
      <Field label="Description" value={description} onChangeText={setDescription} placeholder="Optional details" multiline />
      <Field
        label="Due date (YYYY-MM-DD)"
        value={dueDate}
        onChangeText={setDueDate}
        placeholder="2026-12-31"
        keyboardType={Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'default'}
      />

      <Text style={styles.label}>Status</Text>
      <View style={styles.row}>
        {(Object.keys(statusMeta) as TaskStatus[]).map((s) => (
          <Chip key={s} label={statusMeta[s].label} color={statusMeta[s].color} selected={status === s} onPress={() => setStatus(s)} />
        ))}
      </View>

      <Text style={styles.label}>Priority</Text>
      <View style={styles.row}>
        {(Object.keys(priorityMeta) as TaskPriority[]).map((p) => (
          <Chip key={p} label={priorityMeta[p].label} color={priorityMeta[p].color} selected={priority === p} onPress={() => setPriority(p)} />
        ))}
      </View>

      <ErrorText message={error} />
      <Button title={existing ? 'Save changes' : 'Create task'} onPress={save} loading={saving} />
      {existing && <Button title="Delete task" variant="danger" onPress={confirmDelete} style={{ marginTop: 12 }} />}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, width: '100%', maxWidth: 720, alignSelf: 'center' },
  label: { fontSize: 13, fontWeight: '600', color: colors.muted, marginBottom: 8 },
  row: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 12 },
});
