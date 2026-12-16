import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../auth/useAuth';
import { listCompanies } from '../companies/companies.api';
import { listContacts } from '../contacts/contacts.api';
import type { Lead, LeadSource, LeadStatus, Priority, User } from '../../types';
import { LEAD_SOURCES, LEAD_STATUSES, PRIORITIES, type LeadPayload } from './leads.api';

interface LeadFormProps {
  initialLead?: Lead;
  users?: User[];
  submitting: boolean;
  error: string | null;
  submitLabel: string;
  onCancel?: () => void;
  onSubmit: (payload: LeadPayload) => void;
}

export default function LeadForm({
  initialLead,
  users = [],
  submitting,
  error,
  submitLabel,
  onCancel,
  onSubmit,
}: LeadFormProps) {
  const { user: actor } = useAuth();
  const isAdmin = actor?.role === 'ADMIN';

  const [name, setName] = useState(initialLead?.name ?? '');
  const [email, setEmail] = useState(initialLead?.email ?? '');
  const [phone, setPhone] = useState(initialLead?.phone ?? '');
  const [source, setSource] = useState<LeadSource>(initialLead?.source ?? 'OTHER');
  const [status, setStatus] = useState<LeadStatus>(initialLead?.status ?? 'NEW');
  const [priority, setPriority] = useState<Priority>(initialLead?.priority ?? 'MEDIUM');
  const [companyId, setCompanyId] = useState<string>(initialLead?.companyId ?? '');
  const [contactId, setContactId] = useState<string>(initialLead?.contactId ?? '');
  const [ownerId, setOwnerId] = useState<string>(initialLead?.ownerId ?? (isAdmin ? '' : actor?.id ?? ''));
  const [notes, setNotes] = useState(initialLead?.notes ?? '');

  const companiesQuery = useQuery({
    queryKey: ['companies', 'options'],
    queryFn: async () => (await listCompanies({ page: 1, limit: 100 })).data,
  });

  const contactsQuery = useQuery({
    queryKey: ['contacts', 'options'],
    queryFn: async () => (await listContacts({ page: 1, limit: 100 })).data,
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const payload: LeadPayload = {
      name,
      email,
      phone: phone.trim() === '' ? null : phone.trim(),
      source,
      status,
      priority,
      companyId: companyId === '' ? null : companyId,
      contactId: contactId === '' ? null : contactId,
      notes: notes.trim() === '' ? null : notes.trim(),
    };

    if (isAdmin) {
      payload.ownerId = ownerId === '' ? null : ownerId;
    }

    onSubmit(payload);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Name *</label>
          <input
            required
            placeholder="Full name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-md border px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Email *</label>
          <input
            required
            type="email"
            placeholder="lead@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-md border px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Phone</label>
          <input
            placeholder="+92 300 0000000"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full rounded-md border px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Status</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as LeadStatus)}
            className="w-full rounded-md border bg-white px-3 py-2 text-sm"
          >
            {LEAD_STATUSES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Source</label>
          <select
            value={source}
            onChange={(e) => setSource(e.target.value as LeadSource)}
            className="w-full rounded-md border bg-white px-3 py-2 text-sm"
          >
            {LEAD_SOURCES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Priority</label>
          <select
            value={priority}
            onChange={(e) => setPriority(e.target.value as Priority)}
            className="w-full rounded-md border bg-white px-3 py-2 text-sm"
          >
            {PRIORITIES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Company</label>
          <select
            value={companyId}
            onChange={(e) => setCompanyId(e.target.value)}
            className="w-full rounded-md border bg-white px-3 py-2 text-sm"
          >
            <option value="">No company</option>
            {(companiesQuery.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Contact</label>
          <select
            value={contactId}
            onChange={(e) => setContactId(e.target.value)}
            className="w-full rounded-md border bg-white px-3 py-2 text-sm"
          >
            <option value="">No contact</option>
            {(contactsQuery.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {isAdmin && (
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Owner</label>
            <select
              value={ownerId}
              onChange={(e) => setOwnerId(e.target.value)}
              className="w-full rounded-md border bg-white px-3 py-2 text-sm"
            >
              <option value="">Unassigned</option>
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
        <label className="mb-1 block text-xs font-medium text-slate-600">Notes</label>
        <textarea
          rows={3}
          placeholder="Context, requirements, or follow-up details..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full rounded-md border px-3 py-2 text-sm"
        />
      </div>

      <div className="flex items-center gap-2">
        <button
          type="submit"
          disabled={submitting}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-60"
        >
          {submitting ? 'Saving...' : submitLabel}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md border px-4 py-2 text-sm text-slate-700 hover:bg-slate-100"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
