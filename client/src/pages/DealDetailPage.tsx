import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import ActivityPanel from '../features/activities/ActivityPanel';
import { useAuth } from '../features/auth/useAuth';
import {
  ALLOWED_NEXT_STAGES,
  archiveDeal,
  changeDealStage,
  formatCurrency,
  formatDealStage,
  getDeal,
  updateDeal,
  type UpdateDealPayload,
} from '../features/deals/deals.api';
import DealForm from '../features/deals/DealForm';
import { DealStageBadge } from '../features/deals/DealStageBadge';
import { api, getErrorMessage } from '../lib/api';
import type { ApiSuccess, DealStage, User } from '../types';

export default function DealDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user: actor } = useAuth();
  const isAdmin = actor?.role === 'ADMIN';

  const [editing, setEditing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const dealQuery = useQuery({
    queryKey: ['deals', id],
    enabled: Boolean(id),
    retry: false,
    queryFn: () => getDeal(id),
  });

  const usersQuery = useQuery({
    queryKey: ['users', 'active-options'],
    enabled: isAdmin && editing,
    queryFn: async () =>
      (await api.get<ApiSuccess<User[]>>('/users', { params: { limit: 100, isActive: 'true' } }))
        .data.data,
  });

  const updateMutation = useMutation({
    mutationFn: (payload: UpdateDealPayload) => updateDeal(id, payload),
    onSuccess: (updated) => {
      setFormError(null);
      setEditing(false);
      queryClient.setQueryData(['deals', id], updated);
      void queryClient.invalidateQueries({ queryKey: ['deals'] });
    },
    onError: (err) => setFormError(getErrorMessage(err, 'Could not update deal')),
  });

  const stageMutation = useMutation({
    mutationFn: (nextStage: DealStage) => changeDealStage(id, nextStage),
    onSuccess: (updated) => {
      setActionError(null);
      queryClient.setQueryData(['deals', id], updated);
      void queryClient.invalidateQueries({ queryKey: ['deals'] });
    },
    onError: (err) => setActionError(getErrorMessage(err, 'Could not change deal stage')),
  });

  const archiveMutation = useMutation({
    mutationFn: () => archiveDeal(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['deals'] });
      navigate('/deals', { replace: true });
    },
    onError: (err) => setActionError(getErrorMessage(err, 'Could not archive deal')),
  });

  if (dealQuery.isLoading) {
    return <div className="rounded-xl bg-white p-6 text-slate-500 shadow">Loading deal...</div>;
  }

  if (dealQuery.isError || !dealQuery.data) {
    const status = isAxiosError(dealQuery.error) ? dealQuery.error.response?.status : undefined;
    return (
      <div className="space-y-3 rounded-xl bg-white p-6 shadow">
        <p className="text-red-600">
          {status === 403
            ? 'You do not have permission to view this deal.'
            : getErrorMessage(dealQuery.error, 'Deal not found.')}
        </p>
        <Link to="/deals" className="text-sm font-medium text-slate-900 hover:underline">
          Back to deals
        </Link>
      </div>
    );
  }

  const deal = dealQuery.data;
  const nextStages = ALLOWED_NEXT_STAGES[deal.stage];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/deals" className="text-sm text-slate-500 hover:text-slate-900">
            ← Back to deals
          </Link>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold text-slate-900">{deal.title}</h1>
            <DealStageBadge stage={deal.stage} />
          </div>
          <p className="text-sm font-medium text-slate-600">{formatCurrency(deal.value)}</p>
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
            {editing ? 'Cancel edit' : 'Edit deal'}
          </button>
          <button
            type="button"
            disabled={archiveMutation.isPending}
            onClick={() => {
              if (window.confirm(`Archive deal "${deal.title}"?`)) {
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

      {nextStages.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-white p-4 shadow">
          <span className="text-sm font-medium text-slate-700">Move stage:</span>
          {nextStages.map((nextStage) => (
            <button
              key={nextStage}
              type="button"
              disabled={stageMutation.isPending}
              onClick={() => stageMutation.mutate(nextStage)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium ${
                nextStage === 'WON'
                  ? 'bg-green-600 text-white hover:bg-green-700'
                  : nextStage === 'LOST'
                    ? 'border border-red-200 text-red-700 hover:bg-red-50'
                    : 'border text-slate-700 hover:bg-slate-100'
              } disabled:opacity-50`}
            >
              {formatDealStage(nextStage)}
            </button>
          ))}
        </div>
      )}

      {editing ? (
        <div className="rounded-xl bg-white p-6 shadow">
          <h2 className="mb-4 font-medium text-slate-800">Edit deal</h2>
          <DealForm
            initialDeal={deal}
            users={usersQuery.data ?? []}
            submitting={updateMutation.isPending}
            error={formError}
            submitLabel="Save changes"
            onCancel={() => setEditing(false)}
            onUpdate={(payload) => updateMutation.mutate(payload)}
          />
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-3">
          <div className="space-y-4 rounded-xl bg-white p-6 shadow md:col-span-2">
            <h2 className="font-medium text-slate-900">Deal details</h2>
            <dl className="grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-slate-500">Owner</dt>
                <dd className="font-medium text-slate-900">{deal.owner.name}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Expected close date</dt>
                <dd className="font-medium text-slate-900">
                  {deal.expectedCloseDate
                    ? new Date(deal.expectedCloseDate).toLocaleDateString()
                    : '—'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Lead</dt>
                <dd className="font-medium text-slate-900">
                  <Link to={`/leads/${deal.lead.id}`} className="text-sky-700 hover:underline">
                    {deal.lead.name}
                  </Link>
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Closed at</dt>
                <dd className="font-medium text-slate-900">
                  {deal.closedAt ? new Date(deal.closedAt).toLocaleString() : 'Open'}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Company</dt>
                <dd className="font-medium text-slate-900">
                  {deal.company && !deal.company.archivedAt ? (
                    <Link
                      to={`/companies/${deal.company.id}`}
                      className="text-sky-700 hover:underline"
                    >
                      {deal.company.name}
                    </Link>
                  ) : (
                    deal.company?.name ?? '—'
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Contact</dt>
                <dd className="font-medium text-slate-900">
                  {deal.contact && !deal.contact.archivedAt ? (
                    <Link
                      to={`/contacts/${deal.contact.id}`}
                      className="text-sky-700 hover:underline"
                    >
                      {deal.contact.name}
                    </Link>
                  ) : (
                    deal.contact?.name ?? '—'
                  )}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl bg-white p-6 shadow">
            <h2 className="font-medium text-slate-900">Stage history</h2>
            <ul className="mt-3 space-y-3 text-sm">
              {deal.stageHistory.map((entry) => (
                <li key={entry.id} className="border-l-2 border-slate-200 pl-3">
                  <div className="font-medium text-slate-900">
                    {entry.fromStage
                      ? `${formatDealStage(entry.fromStage)} → ${formatDealStage(entry.toStage)}`
                      : `Created at ${formatDealStage(entry.toStage)}`}
                  </div>
                  <div className="text-xs text-slate-500">
                    {entry.changedBy.name} · {new Date(entry.changedAt).toLocaleString()}
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-3">
            <ActivityPanel dealId={deal.id} />
          </div>
        </div>
      )}
    </div>
  );
}
