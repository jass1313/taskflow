import type { Task } from './api/client';

export type RootStackParamList = {
  Auth: undefined;
  Tasks: undefined;
  TaskForm: { task?: Task };
};
