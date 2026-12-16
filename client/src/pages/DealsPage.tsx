import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../features/auth/useAuth';
import {
  ALLOWED_NEXT_STAGES,
  DEAL_STAGES,
  archiveDeal,
  changeDealStage,
  createDeal,
  formatCurrency,
  formatDealStage,
  listDeals,
  type CreateDealPayload,
  type DealSortField,
} from '../features/deals/deals.api';
import DealForm from '../features/deals/DealForm';
import { DealStageBadge } from '../features/deals/DealStageBadge';
import { api, getErrorMessage } from '../lib/api';
import type { ApiSuccess, DealStage, User } from '../types';

const PAGE_SIZE = 10;

export default function DealsPage() {
  const queryClient = useQueryClient();
  const { user: actor } = useAuth();
  const isAdmin = actor?.role === 'ADMIN';

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [stage, setStage] = useState<DealStage | ''>('');
  const [ownerId, setOwnerId] = useState('');
  const [sortBy, setSortBy] = useState<DealSortField>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');

  const [showCreate, setShowCreate] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const usersQuery = useQuery({
    queryKey: ['users', 'active-options'],
    enabled: isAdmin,
    queryFn: async () =>
      (await api.get<ApiSuccess<User[]>>('/users', { params: { limit: 100, isActive: 'true' } }))
        .data.data,
  });

  const dealsQuery = useQuery({
    queryKey: ['deals', { page, search, stage, ownerId, sortBy, sortOrder }],
    queryFn: () =>
      listDeals({
        page,
        limit: PAGE_SIZE,
        search: search.trim() || undefined,
        stage,
        ownerId: isAdmin ? ownerId || undefined : undefined,
        sortBy,
        sortOrder,
      }),
  });

  const createMutation = useMutation({
    mutationFn: (payload: CreateDealPayload) => createDeal(payload),
    onSuccess: () => {
      setFormError(null);
      setShowCreate(false);
      setPage(1);
      void queryClient.invalidateQueries({ queryKey: ['deals'] });
    },
    onError: (err) => setFormError(getErrorMessage(err, 'Could not create deal')),
  });

  const stageMutation = useMutation({
    mutationFn: ({ id, nextStage }: { id: string; nextStage: DealStage }) =>
      changeDealStage(id, nextStage),
    onSuccess: () => {
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ['deals'] });
    },
    onError: (err) => setActionError(getErrorMessage(err, 'Could not change deal stage')),
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => archiveDeal(id),
    onSuccess: () => {
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ['deals'] });
    },
    onError: (err) => setActionError(getErrorMessage(err, 'Could not archive deal')),
  });

  const deals = dealsQuery.data?.data ?? [];
  const meta = dealsQuery.data?.meta;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Deals</h1>
          <p className="text-sm text-slate-500">
            {isAdmin ? 'All active deals across the pipeline' : 'Deals owned by you'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setShowCreate((prev) => !prev);
          }}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
        >
          {showCreate ? 'Close form' : 'New deal'}
        </button>
      </div>

      {showCreate && (
        <div className="rounded-xl bg-white p-6 shadow">
          <h2 className="mb-4 font-medium text-slate-800">Add deal</h2>
          <DealForm
            users={usersQuery.data ?? []}
            submitting={createMutation.isPending}
            error={formError}
            submitLabel="Create deal"
            onCancel={() => setShowCreate(false)}
            onCreate={(payload) => createMutation.mutate(payload)}
          />
        </div>
      )}

      <div className="rounded-xl bg-white p-4 shadow">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <input
            placeholder="Search deal title..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="rounded-md border px-3 py-2 text-sm lg:col-span-2"
          />

          <select
            aria-label="Filter by stage"
            value={stage}
            onChange={(e) => {
              setStage(e.target.value as DealStage | '');
              setPage(1);
            }}
            className="rounded-md border bg-white px-3 py-2 text-sm"
          >
            <option value="">All stages</option>
            {DEAL_STAGES.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {isAdmin && (
            <select
              aria-label="Filter by owner"
              value={ownerId}
              onChange={(e) => {
                setOwnerId(e.target.value);
                setPage(1);
              }}
              className="rounded-md border bg-white px-3 py-2 text-sm"
            >
              <option value="">All owners</option>
              {(usersQuery.data ?? []).map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          )}

          <div className="flex gap-2">
            <select
              aria-label="Sort deals by"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as DealSortField);
                setPage(1);
              }}
              className="w-full rounded-md border bg-white px-2.5 py-2 text-sm"
            >
              <option value="createdAt">Created</option>
              <option value="value">Value</option>
              <option value="expectedCloseDate">Expected close</option>
              <option value="title">Title</option>
              <option value="stage">Stage</option>
            </select>
            <select
              aria-label="Sort direction"
              value={sortOrder}
              onChange={(e) => {
                setSortOrder(e.target.value as 'asc' | 'desc');
                setPage(1);
              }}
              className="rounded-md border bg-white px-2.5 py-2 text-sm"
            >
              <option value="desc">Desc</option>
              <option value="asc">Asc</option>
            </select>
          </div>
        </div>
      </div>

      {actionError && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {actionError}
        </p>
      )}

      <div className="overflow-x-auto rounded-xl bg-white shadow">
        <table className="w-full text-left text-sm">
          <thead className="border-b bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-3">Deal</th>
              <th className="px-4 py-3">Value</th>
              <th className="px-4 py-3">Stage</th>
              <th className="px-4 py-3">Move stage</th>
              <th className="px-4 py-3">Expected close</th>
              <th className="px-4 py-3">Owner</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {dealsQuery.isLoading && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-slate-500">
                  Loading...
                </td>
              </tr>
            )}
            {dealsQuery.isError && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-red-600">
                  Could not load deals.
                </td>
              </tr>
            )}
            {!dealsQuery.isLoading && !dealsQuery.isError && deals.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-slate-500">
                  No deals match the current filters.
                </td>
              </tr>
            )}
            {deals.map((deal) => {
              const nextStages = ALLOWED_NEXT_STAGES[deal.stage];
              return (
                <tr key={deal.id} className="border-b last:border-0 hover:bg-slate-50/60">
                  <td className="px-4 py-3">
                    <Link
                      to={`/deals/${deal.id}`}
                      className="font-medium text-slate-900 hover:underline"
                    >
                      {deal.title}
                    </Link>
                    <div className="text-xs text-slate-500">
                      {deal.company?.name ?? deal.contact?.name ?? deal.lead.name}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {formatCurrency(deal.value)}
                  </td>
                  <td className="px-4 py-3">
                    <DealStageBadge stage={deal.stage} />
                  </td>
                  <td className="px-4 py-3">
                    {nextStages.length === 0 ? (
                      <span className="text-xs text-slate-400">Closed</span>
                    ) : (
                      <select
                        aria-label={`Move stage for ${deal.title}`}
                        value=""
                        disabled={stageMutation.isPending}
                        onChange={(e) => {
                          if (e.target.value) {
                            stageMutation.mutate({
                              id: deal.id,
                              nextStage: e.target.value as DealStage,
                            });
                          }
                        }}
                        className="rounded-md border bg-white px-2 py-1 text-xs"
                      >
                        <option value="">Move to...</option>
                        {nextStages.map((s) => (
                          <option key={s} value={s}>
                            {formatDealStage(s)}
                          </option>
                        ))}
                      </select>
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {deal.expectedCloseDate
                      ? new Date(deal.expectedCloseDate).toLocaleDateString()
                      : '—'}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{deal.owner.name}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-2">
                      <Link
                        to={`/deals/${deal.id}`}
                        className="rounded-md border px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100"
                      >
                        View
                      </Link>
                      <button
                        type="button"
                        disabled={archiveMutation.isPending}
                        onClick={() => {
                          if (window.confirm(`Archive deal "${deal.title}"?`)) {
                            archiveMutation.mutate(deal.id);
                          }
                        }}
                        className="rounded-md border border-red-200 px-2.5 py-1 text-xs text-red-700 hover:bg-red-50 disabled:opacity-40"
                      >
                        Archive
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {meta && (
        <div className="flex items-center justify-between text-sm text-slate-600">
          <span>
            Page {meta.page} of {Math.max(meta.totalPages, 1)} ({meta.total} deals)
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-md border px-3 py-1 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= meta.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-md border px-3 py-1 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
