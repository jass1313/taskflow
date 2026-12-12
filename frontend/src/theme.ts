import type { TaskPriority, TaskStatus } from './api/client';

export const colors = {
  bg: '#F6F7FB',
  card: '#FFFFFF',
  text: '#14161F',
  muted: '#6B7080',
  border: '#E3E5EE',
  primary: '#4F46E5',
  primaryText: '#FFFFFF',
  danger: '#DC2626',
};

export const statusMeta: Record<TaskStatus, { label: string; color: string }> = {
  todo: { label: 'To do', color: '#64748B' },
  in_progress: { label: 'In progress', color: '#D97706' },
  done: { label: 'Done', color: '#16A34A' },
};

export const priorityMeta: Record<TaskPriority, { label: string; color: string }> = {
  low: { label: 'Low', color: '#0EA5E9' },
  medium: { label: 'Medium', color: '#8B5CF6' },
  high: { label: 'High', color: '#E11D48' },
};

export const radius = 12;
