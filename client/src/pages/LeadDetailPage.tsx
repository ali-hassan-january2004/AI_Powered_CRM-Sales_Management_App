import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import ActivityPanel from '../features/activities/ActivityPanel';
import { useAuth } from '../features/auth/useAuth';
import {
  archiveLead,
  formatLeadSource,
  generateLeadEmailDraft,
  generateLeadSummary,
  getLead,
  updateLead,
  type LeadPayload,
} from '../features/leads/leads.api';
import { LeadStatusBadge, PriorityBadge } from '../features/leads/LeadBadges';
import LeadForm from '../features/leads/LeadForm';
import { api, getErrorMessage } from '../lib/api';
import type { ApiSuccess, User } from '../types';

function LeadSummaryPanel({ leadId }: { leadId: string }) {
  const summaryMutation = useMutation({
    mutationFn: () => generateLeadSummary(leadId),
  });

  return (
    <div className="space-y-3 rounded-xl bg-white p-6 shadow">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-medium text-slate-900">AI lead summary</h2>
        <button
          type="button"
          disabled={summaryMutation.isPending}
          onClick={() => summaryMutation.mutate()}
          className="rounded-md border px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
        >
          {summaryMutation.isPending
            ? 'Generating...'
            : summaryMutation.data
              ? 'Regenerate'
              : 'Generate summary'}
        </button>
      </div>
      {summaryMutation.isError && (
        <p role="alert" className="text-sm text-red-700">
          {getErrorMessage(summaryMutation.error, 'Could not generate a lead summary.')}
        </p>
      )}
      {summaryMutation.data ? (
        <p className="whitespace-pre-wrap text-sm text-slate-600">{summaryMutation.data}</p>
      ) : (
        !summaryMutation.isError && (
          <p className="text-sm text-slate-500">
            Generate a concise summary from the lead&apos;s available details.
          </p>
        )
      )}
    </div>
  );
}

function LeadEmailDraftPanel({ leadId }: { leadId: string }) {
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [hasDraft, setHasDraft] = useState(false);
  const draftMutation = useMutation({
    mutationFn: () => generateLeadEmailDraft(leadId),
    onSuccess: (draft) => {
      setSubject(draft.subject);
      setBody(draft.body);
      setHasDraft(true);
    },
  });

  return (
    <div className="space-y-3 rounded-xl bg-white p-6 shadow">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-medium text-slate-900">AI email draft</h2>
        <button
          type="button"
          disabled={draftMutation.isPending}
          onClick={() => draftMutation.mutate()}
          className="rounded-md border px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
        >
          {draftMutation.isPending ? 'Generating...' : hasDraft ? 'Regenerate' : 'Generate draft'}
        </button>
      </div>
      {draftMutation.isError && (
        <p role="alert" className="text-sm text-red-700">
          {getErrorMessage(draftMutation.error, 'Could not generate an email draft.')}
        </p>
      )}
      {hasDraft ? (
        <div className="space-y-3">
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-slate-700">Subject</span>
            <input
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              className="w-full rounded-md border px-3 py-2 text-slate-900"
            />
          </label>
          <label className="block space-y-1 text-sm">
            <span className="font-medium text-slate-700">Body</span>
            <textarea
              value={body}
              onChange={(event) => setBody(event.target.value)}
              rows={7}
              className="w-full rounded-md border px-3 py-2 text-slate-900"
            />
          </label>
        </div>
      ) : (
        !draftMutation.isError && (
          <p className="text-sm text-slate-500">
            Generate an editable follow-up draft. It will never be sent automatically.
          </p>
        )
      )}
      {hasDraft && (
        <p className="text-xs text-slate-500">This draft is not sent automatically.</p>
      )}
    </div>
  );
}

export default function LeadDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user: actor } = useAuth();
  const isAdmin = actor?.role === 'ADMIN';

  const [editing, setEditing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const leadQuery = useQuery({
    queryKey: ['leads', id],
    enabled: Boolean(id),
    retry: false,
    queryFn: () => getLead(id),
  });

  const usersQuery = useQuery({
    queryKey: ['users', 'active-options'],
    enabled: isAdmin && editing,
    queryFn: async () =>
      (await api.get<ApiSuccess<User[]>>('/users', { params: { limit: 100, isActive: 'true' } }))
        .data.data,
  });

  const updateMutation = useMutation({
    mutationFn: (payload: LeadPayload) => updateLead(id, payload),
    onSuccess: (updated) => {
      setFormError(null);
      setEditing(false);
      queryClient.setQueryData(['leads', id], updated);
      void queryClient.invalidateQueries({ queryKey: ['leads'] });
    },
    onError: (err) => setFormError(getErrorMessage(err, 'Could not update lead')),
  });

  const archiveMutation = useMutation({
    mutationFn: () => archiveLead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['leads'] });
      navigate('/leads', { replace: true });
    },
    onError: (err) => setActionError(getErrorMessage(err, 'Could not archive lead')),
  });

  if (leadQuery.isLoading) {
    return <div className="rounded-xl bg-white p-6 text-slate-500 shadow">Loading lead...</div>;
  }

  if (leadQuery.isError) {
    const status = isAxiosError(leadQuery.error) ? leadQuery.error.response?.status : undefined;
    return (
      <div className="space-y-3 rounded-xl bg-white p-6 shadow">
        <p className="text-red-600">
          {status === 403
            ? 'You do not have permission to view this lead.'
            : status === 404
              ? 'Lead not found.'
              : getErrorMessage(leadQuery.error, 'Could not load lead.')}
        </p>
        <Link to="/leads" className="inline-block text-sm font-medium text-slate-900 hover:underline">
          Back to leads
        </Link>
      </div>
    );
  }

  const lead = leadQuery.data;
  if (!lead) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/leads" className="text-sm text-slate-500 hover:text-slate-900">
            ← Back to leads
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold text-slate-900">{lead.name}</h1>
            <LeadStatusBadge status={lead.status} />
            <PriorityBadge priority={lead.priority} />
          </div>
          <p className="text-sm text-slate-500">{lead.email}</p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setEditing((prev) => !prev);
            }}
            className="rounded-md border px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            {editing ? 'Cancel edit' : 'Edit lead'}
          </button>
          <button
            type="button"
            disabled={archiveMutation.isPending}
            onClick={() => {
              if (window.confirm(`Archive lead "${lead.name}"?`)) {
                archiveMutation.mutate();
              }
            }}
            className="rounded-md border border-red-200 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-40"
          >
            Archive
          </button>
        </div>
      </div>

      {actionError && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {actionError}
        </p>
      )}

      {editing ? (
        <div className="rounded-xl bg-white p-6 shadow">
          <h2 className="mb-4 font-medium text-slate-800">Edit lead</h2>
          <LeadForm
            initialLead={lead}
            users={usersQuery.data ?? []}
            submitting={updateMutation.isPending}
            error={formError}
            submitLabel="Save changes"
            onCancel={() => setEditing(false)}
            onSubmit={(payload) => updateMutation.mutate(payload)}
          />
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-3">
          <div className="space-y-4 rounded-xl bg-white p-6 shadow md:col-span-2">
            <h2 className="font-medium text-slate-900">Lead details</h2>
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-slate-500">Email</dt>
                <dd className="font-medium text-slate-900">{lead.email}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Phone</dt>
                <dd className="font-medium text-slate-900">{lead.phone ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Source</dt>
                <dd className="font-medium text-slate-900">{formatLeadSource(lead.source)}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Owner</dt>
                <dd className="font-medium text-slate-900">{lead.owner?.name ?? 'Unassigned'}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Created by</dt>
                <dd className="font-medium text-slate-900">{lead.createdBy.name}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Created at</dt>
                <dd className="font-medium text-slate-900">
                  {new Date(lead.createdAt).toLocaleDateString()}
                </dd>
              </div>
            </dl>

            <div className="border-t pt-4">
              <h3 className="text-sm font-medium text-slate-700">Notes</h3>
              <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">
                {lead.notes ?? 'No notes recorded.'}
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="rounded-xl bg-white p-6 shadow">
              <h2 className="font-medium text-slate-900">Related records</h2>
              <div className="mt-3 space-y-3 text-sm">
                <div>
                  <div className="text-xs uppercase text-slate-400">Company</div>
                  <div className="font-medium text-slate-900">
                    {lead.company && !lead.company.archivedAt ? (
                      <Link
                        to={`/companies/${lead.company.id}`}
                        className="text-sky-700 hover:underline"
                      >
                        {lead.company.name}
                      </Link>
                    ) : (
                      lead.company?.name ?? 'No company linked'
                    )}
                  </div>
                  {lead.company?.industry && (
                    <div className="text-xs text-slate-500">{lead.company.industry}</div>
                  )}
                </div>

                <div className="border-t pt-3">
                  <div className="text-xs uppercase text-slate-400">Contact</div>
                  <div className="font-medium text-slate-900">
                    {lead.contact && !lead.contact.archivedAt ? (
                      <Link
                        to={`/contacts/${lead.contact.id}`}
                        className="text-sky-700 hover:underline"
                      >
                        {lead.contact.name}
                      </Link>
                    ) : (
                      lead.contact?.name ?? 'No contact linked'
                    )}
                  </div>
                  {lead.contact?.email && (
                    <div className="text-xs text-slate-500">{lead.contact.email}</div>
                  )}
                </div>
              </div>
            </div>

            <LeadSummaryPanel key={lead.id} leadId={lead.id} />
            <LeadEmailDraftPanel key={lead.id} leadId={lead.id} />
          </div>

          <div className="md:col-span-3">
            <ActivityPanel leadId={lead.id} />
          </div>
        </div>
      )}
    </div>
  );
}
