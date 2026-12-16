import { api } from '../../lib/api';
import type { Activity, ActivityType, ApiSuccess } from '../../types';

export const ACTIVITY_TYPES: { value: ActivityType; label: string }[] = [
  { value: 'NOTE', label: 'Note' },
  { value: 'CALL', label: 'Call' },
  { value: 'EMAIL', label: 'Email' },
  { value: 'MEETING', label: 'Meeting' },
];

export async function listActivities(params: { leadId?: string; dealId?: string; limit?: number }) {
  const res = await api.get<ApiSuccess<Activity[]>>('/activities', {
    params: { page: 1, limit: params.limit ?? 50, ...params },
  });
  return res.data.data;
}

export async function createActivity(payload: {
  type: ActivityType;
  content: string;
  leadId?: string;
  dealId?: string;
}) {
  const res = await api.post<ApiSuccess<Activity>>('/activities', payload);
  return res.data.data;
}

export async function deleteActivity(id: string) {
  const res = await api.delete<ApiSuccess<{ id: string }>>(`/activities/${id}`);
  return res.data.data;
}
