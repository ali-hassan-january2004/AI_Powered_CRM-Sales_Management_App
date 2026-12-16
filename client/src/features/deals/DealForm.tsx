import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../auth/useAuth';
import { listCompanies } from '../companies/companies.api';
import { listContacts } from '../contacts/contacts.api';
import { listLeads } from '../leads/leads.api';
import type { Deal, User } from '../../types';
import {
  OPEN_DEAL_STAGES,
  type CreateDealPayload,
  type UpdateDealPayload,
} from './deals.api';

interface DealFormProps {
  initialDeal?: Deal;
  users?: User[];
  submitting: boolean;
  error: string | null;
  submitLabel: string;
  onCancel?: () => void;
  onCreate?: (payload: CreateDealPayload) => void;
  onUpdate?: (payload: UpdateDealPayload) => void;
}

export default function DealForm({
  initialDeal,
  users = [],
  submitting,
  error,
  submitLabel,
  onCancel,
  onCreate,
  onUpdate,
}: DealFormProps) {
  const { user: actor } = useAuth();
  const isAdmin = actor?.role === 'ADMIN';
  const isEdit = Boolean(initialDeal);

  const [title, setTitle] = useState(initialDeal?.title ?? '');
  const [value, setValue] = useState(initialDeal ? String(initialDeal.value) : '0');
  const [expectedCloseDate, setExpectedCloseDate] = useState(
    initialDeal?.expectedCloseDate ? initialDeal.expectedCloseDate.slice(0, 10) : '',
  );
  const [stage, setStage] = useState<
    'NEW_OPPORTUNITY' | 'IN_DISCUSSION' | 'PROPOSAL' | 'NEGOTIATION'
  >('NEW_OPPORTUNITY');
  const [leadId, setLeadId] = useState(initialDeal?.leadId ?? '');
  const [companyId, setCompanyId] = useState(initialDeal?.companyId ?? '');
  const [contactId, setContactId] = useState(initialDeal?.contactId ?? '');
  const [ownerId, setOwnerId] = useState(initialDeal?.ownerId ?? actor?.id ?? '');
  const [localError, setLocalError] = useState<string | null>(null);

  const leadsQuery = useQuery({
    queryKey: ['leads', 'options'],
    enabled: !isEdit,
    queryFn: async () => (await listLeads({ page: 1, limit: 100 })).data,
  });

  const companiesQuery = useQuery({
    queryKey: ['companies', 'options'],
    queryFn: async () => (await listCompanies({ page: 1, limit: 100 })).data,
  });

  const contactsQuery = useQuery({
    queryKey: ['contacts', 'options'],
    queryFn: async () => (await listContacts({ page: 1, limit: 100 })).data,
  });

  function handleLeadChange(selectedId: string) {
    setLeadId(selectedId);
    const chosen = (leadsQuery.data ?? []).find((l) => l.id === selectedId);
    if (chosen) {
      if (chosen.companyId && !companyId) setCompanyId(chosen.companyId);
      if (chosen.contactId && !contactId) setContactId(chosen.contactId);
      if (isAdmin && chosen.ownerId) setOwnerId(chosen.ownerId);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setLocalError(null);

    if (!companyId && !contactId) {
      setLocalError('Select at least one company or contact for this deal.');
      return;
    }

    const numericValue = Number(value);
    if (!Number.isFinite(numericValue) || numericValue < 0) {
      setLocalError('Deal value must be zero or greater.');
      return;
    }

    if (isEdit && onUpdate) {
      const payload: UpdateDealPayload = {
        title,
        value: numericValue,
        expectedCloseDate: expectedCloseDate === '' ? null : expectedCloseDate,
        companyId: companyId === '' ? null : companyId,
        contactId: contactId === '' ? null : contactId,
      };
      if (isAdmin && ownerId) payload.ownerId = ownerId;
      onUpdate(payload);
      return;
    }

    if (onCreate) {
      const payload: CreateDealPayload = {
        title,
        value: numericValue,
        expectedCloseDate: expectedCloseDate === '' ? null : expectedCloseDate,
        stage,
        leadId,
        companyId: companyId === '' ? null : companyId,
        contactId: contactId === '' ? null : contactId,
      };
      if (isAdmin && ownerId) payload.ownerId = ownerId;
      onCreate(payload);
    }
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
          <label className="mb-1 block text-xs font-medium text-slate-600">Deal title *</label>
          <input
            required
            placeholder="Enterprise CRM Rollout"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-md border px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">Value (USD) *</label>
          <input
            required
            type="number"
            min="0"
            step="0.01"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="w-full rounded-md border px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Expected close date
          </label>
          <input
            type="date"
            value={expectedCloseDate}
            onChange={(e) => setExpectedCloseDate(e.target.value)}
            className="w-full rounded-md border px-3 py-2 text-sm"
          />
        </div>

        {!isEdit && (
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Lead *</label>
            <select
              required
              value={leadId}
              onChange={(e) => handleLeadChange(e.target.value)}
              className="w-full rounded-md border bg-white px-3 py-2 text-sm"
            >
              <option value="">Select lead...</option>
              {(leadsQuery.data ?? []).map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} ({l.email})
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Company (company or contact required)
          </label>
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

        {!isEdit && (
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Initial stage</label>
            <select
              value={stage}
              onChange={(e) =>
                setStage(
                  e.target.value as
                    | 'NEW_OPPORTUNITY'
                    | 'IN_DISCUSSION'
                    | 'PROPOSAL'
                    | 'NEGOTIATION',
                )
              }
              className="w-full rounded-md border bg-white px-3 py-2 text-sm"
            >
              {OPEN_DEAL_STAGES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
        )}

        {isAdmin && (
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Owner</label>
            <select
              value={ownerId}
              onChange={(e) => setOwnerId(e.target.value)}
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

      <div className="flex gap-2">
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
