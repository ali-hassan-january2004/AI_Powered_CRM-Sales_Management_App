import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../auth/useAuth';
import { listContacts } from '../contacts/contacts.api';
import { listDeals } from '../deals/deals.api';
import { listLeads } from '../leads/leads.api';
import type { User } from '../../types';
import type { CreateTaskPayload } from './tasks.api';

interface TaskFormProps {
  users?: User[];
  submitting: boolean;
  error: string | null;
  onCancel: () => void;
  onSubmit: (payload: CreateTaskPayload) => void;
}

export default function TaskForm({
  users = [],
  submitting,
  error,
  onCancel,
  onSubmit,
}: TaskFormProps) {
  const { user: actor } = useAuth();
  const isAdmin = actor?.role === 'ADMIN';

  const [title, setTitle] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [description, setDescription] = useState('');
  const [linkType, setLinkType] = useState<'lead' | 'deal' | 'contact'>('lead');
  const [linkId, setLinkId] = useState('');
  const [assigneeId, setAssigneeId] = useState(actor?.id ?? '');
  const [localError, setLocalError] = useState<string | null>(null);

  const leadsQuery = useQuery({
    queryKey: ['leads', 'options'],
    enabled: linkType === 'lead',
    queryFn: async () => (await listLeads({ page: 1, limit: 100 })).data,
  });

  const dealsQuery = useQuery({
    queryKey: ['deals', 'options'],
    enabled: linkType === 'deal',
    queryFn: async () => (await listDeals({ page: 1, limit: 100 })).data,
  });

  const contactsQuery = useQuery({
    queryKey: ['contacts', 'options'],
    enabled: linkType === 'contact',
    queryFn: async () => (await listContacts({ page: 1, limit: 100 })).data,
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLocalError(null);

    if (!linkId) {
      setLocalError('Select a linked lead, deal, or contact.');
      return;
    }

    const payload: CreateTaskPayload = {
      title,
      dueDate: new Date(dueDate).toISOString(),
      description: description.trim() === '' ? null : description.trim(),
      leadId: linkType === 'lead' ? linkId : null,
      dealId: linkType === 'deal' ? linkId : null,
      contactId: linkType === 'contact' ? linkId : null,
    };

    if (isAdmin && assigneeId) {
      payload.assigneeId = assigneeId;
    }

    onSubmit(payload);
  }

  const displayError = localError ?? error;

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {displayError && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {displayError}
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Task title *</label>
          <input
            required
            placeholder="Follow up on proposal"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-md border px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Due date *</label>
          <input
            required
            type="datetime-local"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="w-full rounded-md border px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Link to *</label>
          <div className="flex gap-2">
            <select
              aria-label="Record type"
              value={linkType}
              onChange={(e) => {
                setLinkType(e.target.value as 'lead' | 'deal' | 'contact');
                setLinkId('');
              }}
              className="rounded-md border bg-white px-2.5 py-2 text-sm"
            >
              <option value="lead">Lead</option>
              <option value="deal">Deal</option>
              <option value="contact">Contact</option>
            </select>
            <select
              required
              aria-label="Linked record"
              value={linkId}
              onChange={(e) => setLinkId(e.target.value)}
              className="w-full rounded-md border bg-white px-2.5 py-2 text-sm"
            >
              <option value="">Select {linkType}...</option>
              {linkType === 'lead' &&
                (leadsQuery.data ?? []).map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              {linkType === 'deal' &&
                (dealsQuery.data ?? []).map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))}
              {linkType === 'contact' &&
                (contactsQuery.data ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
          </div>
        </div>

        {isAdmin && (
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Assignee</label>
            <select
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
              className="w-full rounded-md border bg-white px-3 py-2 text-sm"
            >
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name} ({u.role === 'ADMIN' ? 'Admin' : 'Rep'})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div>
        <label className="mb-1 block text-xs font-medium text-slate-600">Description</label>
        <textarea
          rows={2}
          placeholder="Notes for this follow-up..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="w-full rounded-md border px-3 py-2 text-sm"
        />
      </div>

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={submitting}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-60"
        >
          {submitting ? 'Creating...' : 'Create task'}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-md border px-4 py-2 text-sm text-slate-700 hover:bg-slate-100"
        >
          Cancel
        </button>
      </div>
    </form>
  );
}
