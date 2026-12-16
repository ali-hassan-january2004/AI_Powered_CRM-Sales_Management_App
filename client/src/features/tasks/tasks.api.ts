import { api } from '../../lib/api';
import type { ApiSuccess, Task, TaskStatus } from '../../types';

export type TaskView = 'all' | 'overdue' | 'upcoming' | 'completed' | 'cancelled';

export interface ListTasksParams {
  page: number;
  limit: number;
  search?: string;
  view?: TaskView;
  assigneeId?: string;
  sortBy?: 'dueDate' | 'createdAt' | 'status';
  sortOrder?: 'asc' | 'desc';
}

export interface CreateTaskPayload {
  title: string;
  description?: string | null;
  dueDate: string;
  assigneeId?: string;
  leadId?: string | null;
  contactId?: string | null;
  dealId?: string | null;
}

export async function listTasks(params: ListTasksParams) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== '' && value !== undefined),
  );
  const res = await api.get<ApiSuccess<Task[]>>('/tasks', { params: cleanParams });
  return res.data;
}

export async function createTask(payload: CreateTaskPayload) {
  const res = await api.post<ApiSuccess<Task>>('/tasks', payload);
  return res.data.data;
}

export async function updateTaskStatus(id: string, status: TaskStatus) {
  const res = await api.patch<ApiSuccess<Task>>(`/tasks/${id}/status`, { status });
  return res.data.data;
}

export async function deleteTask(id: string) {
  const res = await api.delete<ApiSuccess<{ id: string }>>(`/tasks/${id}`);
  return res.data.data;
}
