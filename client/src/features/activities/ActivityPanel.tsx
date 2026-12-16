import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../auth/useAuth';
import { getErrorMessage } from '../../lib/api';
import type { ActivityType } from '../../types';
import {
  ACTIVITY_TYPES,
  createActivity,
  deleteActivity,
  listActivities,
} from './activities.api';

interface ActivityPanelProps {
  leadId?: string;
  dealId?: string;
}

const typeBadgeClasses: Record<ActivityType, string> = {
  NOTE: 'bg-slate-100 text-slate-700',
  CALL: 'bg-sky-100 text-sky-700',
  EMAIL: 'bg-purple-100 text-purple-700',
  MEETING: 'bg-amber-100 text-amber-800',
};

export default function ActivityPanel({ leadId, dealId }: ActivityPanelProps) {
  const queryClient = useQueryClient();
  const { user: actor } = useAuth();
  const [type, setType] = useState<ActivityType>('NOTE');
  const [content, setContent] = useState('');
  const [error, setError] = useState<string | null>(null);

  const queryKey = ['activities', { leadId: leadId ?? null, dealId: dealId ?? null }];

  const activitiesQuery = useQuery({
    queryKey,
    enabled: Boolean(leadId || dealId),
    queryFn: () => listActivities({ leadId, dealId }),
  });

  const createMutation = useMutation({
    mutationFn: () => createActivity({ type, content, leadId, dealId }),
    onSuccess: () => {
      setContent('');
      setError(null);
      void queryClient.invalidateQueries({ queryKey });
    },
    onError: (err) => setError(getErrorMessage(err, 'Could not add activity')),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteActivity(id),
    onSuccess: () => {
      setError(null);
      void queryClient.invalidateQueries({ queryKey });
    },
    onError: (err) => setError(getErrorMessage(err, 'Could not delete activity')),
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!content.trim()) return;
    setError(null);
    createMutation.mutate();
  }

  const activities = activitiesQuery.data ?? [];

  return (
    <div className="space-y-4 rounded-xl bg-white p-6 shadow">
      <h2 className="font-medium text-slate-900">Activities & Notes ({activities.length})</h2>

      <form onSubmit={handleSubmit} className="space-y-3 border-b pb-4">
        {error && (
          <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Activity type"
            value={type}
            onChange={(e) => setType(e.target.value as ActivityType)}
            className="rounded-md border bg-white px-3 py-1.5 text-sm"
          >
            {ACTIVITY_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
        <textarea
          required
          rows={2}
          placeholder="Add a note, call summary, email log, or meeting update..."
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="w-full rounded-md border px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={createMutation.isPending}
          className="rounded-md bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-60"
        >
          {createMutation.isPending ? 'Saving...' : 'Add note'}
        </button>
      </form>

      {activitiesQuery.isLoading && <p className="text-sm text-slate-500">Loading activities...</p>}
      {activitiesQuery.isError && (
        <p className="text-sm text-red-600">Could not load activities.</p>
      )}
      {!activitiesQuery.isLoading && !activitiesQuery.isError && activities.length === 0 && (
        <p className="text-sm text-slate-500">No notes or activities recorded yet.</p>
      )}

      <ul className="space-y-3">
        {activities.map((activity) => {
          const canDelete = actor?.role === 'ADMIN' || activity.authorId === actor?.id;
          return (
            <li key={activity.id} className="rounded-lg border border-slate-100 bg-slate-50/70 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <span
                    className={`rounded-full px-2 py-0.5 font-medium ${typeBadgeClasses[activity.type]}`}
                  >
                    {activity.type}
                  </span>
                  <span className="font-medium text-slate-800">{activity.author.name}</span>
                  <span className="text-slate-400">
                    {new Date(activity.createdAt).toLocaleString()}
                  </span>
                </div>
                {canDelete && (
                  <button
                    type="button"
                    disabled={deleteMutation.isPending}
                    onClick={() => deleteMutation.mutate(activity.id)}
                    className="text-xs text-red-600 hover:underline disabled:opacity-40"
                  >
                    Delete
                  </button>
                )}
              </div>
              <p className="mt-1.5 whitespace-pre-wrap text-sm text-slate-700">
                {activity.content}
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
