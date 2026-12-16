import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../features/auth/useAuth';
import {
  LEAD_SOURCES,
  LEAD_STATUSES,
  PRIORITIES,
  archiveLead,
  createLead,
  formatLeadSource,
  listLeads,
  type LeadPayload,
  type LeadSortField,
} from '../features/leads/leads.api';
import { LeadStatusBadge, PriorityBadge } from '../features/leads/LeadBadges';
import LeadForm from '../features/leads/LeadForm';
import { api, getErrorMessage } from '../lib/api';
import type { ApiSuccess, LeadSource, LeadStatus, Priority, User } from '../types';

const PAGE_SIZE = 10;

export default function LeadsPage() {
  const queryClient = useQueryClient();
  const { user: actor } = useAuth();
  const isAdmin = actor?.role === 'ADMIN';

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<LeadStatus | ''>('');
  const [source, setSource] = useState<LeadSource | ''>('');
  const [priority, setPriority] = useState<Priority | ''>('');
  const [ownerId, setOwnerId] = useState('');
  const [sortBy, setSortBy] = useState<LeadSortField>('createdAt');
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

  const leadsQuery = useQuery({
    queryKey: ['leads', { page, search, status, source, priority, ownerId, sortBy, sortOrder }],
    queryFn: () =>
      listLeads({
        page,
        limit: PAGE_SIZE,
        search: search.trim() || undefined,
        status,
        source,
        priority,
        ownerId: isAdmin ? ownerId || undefined : undefined,
        sortBy,
        sortOrder,
      }),
  });

  const createMutation = useMutation({
    mutationFn: (payload: LeadPayload) => createLead(payload),
    onSuccess: () => {
      setFormError(null);
      setShowCreate(false);
      setPage(1);
      void queryClient.invalidateQueries({ queryKey: ['leads'] });
    },
    onError: (err) => setFormError(getErrorMessage(err, 'Could not create lead')),
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => archiveLead(id),
    onSuccess: () => {
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ['leads'] });
    },
    onError: (err) => setActionError(getErrorMessage(err, 'Could not archive lead')),
  });

  function resetFilters() {
    setSearch('');
    setStatus('');
    setSource('');
    setPriority('');
    setOwnerId('');
    setSortBy('createdAt');
    setSortOrder('desc');
    setPage(1);
  }

  const leads = leadsQuery.data?.data ?? [];
  const meta = leadsQuery.data?.meta;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Leads</h1>
          <p className="text-sm text-slate-500">
            {isAdmin ? 'All active leads across the team' : 'Leads assigned to you'}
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
          {showCreate ? 'Close form' : 'New lead'}
        </button>
      </div>

      {showCreate && (
        <div className="rounded-xl bg-white p-6 shadow">
          <h2 className="mb-4 font-medium text-slate-800">Add lead</h2>
          <LeadForm
            users={usersQuery.data ?? []}
            submitting={createMutation.isPending}
            error={formError}
            submitLabel="Create lead"
            onCancel={() => setShowCreate(false)}
            onSubmit={(payload) => createMutation.mutate(payload)}
          />
        </div>
      )}

      <div className="rounded-xl bg-white p-4 shadow">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <input
            placeholder="Search name, email, phone..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="rounded-md border px-3 py-2 text-sm lg:col-span-2"
          />

          <select
            aria-label="Filter by status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as LeadStatus | '');
              setPage(1);
            }}
            className="rounded-md border bg-white px-3 py-2 text-sm"
          >
            <option value="">All statuses</option>
            {LEAD_STATUSES.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by source"
            value={source}
            onChange={(e) => {
              setSource(e.target.value as LeadSource | '');
              setPage(1);
            }}
            className="rounded-md border bg-white px-3 py-2 text-sm"
          >
            <option value="">All sources</option>
            {LEAD_SOURCES.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by priority"
            value={priority}
            onChange={(e) => {
              setPriority(e.target.value as Priority | '');
              setPage(1);
            }}
            className="rounded-md border bg-white px-3 py-2 text-sm"
          >
            <option value="">All priorities</option>
            {PRIORITIES.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          {isAdmin ? (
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
              <option value="unassigned">Unassigned</option>
              {(usersQuery.data ?? []).map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          ) : (
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-md border px-3 py-2 text-sm text-slate-600 hover:bg-slate-100"
            >
              Reset filters
            </button>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-slate-500">Sort by</span>
            <select
              aria-label="Sort field"
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value as LeadSortField);
                setPage(1);
              }}
              className="rounded-md border bg-white px-2.5 py-1.5 text-sm"
            >
              <option value="createdAt">Created date</option>
              <option value="updatedAt">Updated date</option>
              <option value="name">Name</option>
              <option value="status">Status</option>
              <option value="priority">Priority</option>
            </select>
            <select
              aria-label="Sort direction"
              value={sortOrder}
              onChange={(e) => {
                setSortOrder(e.target.value as 'asc' | 'desc');
                setPage(1);
              }}
              className="rounded-md border bg-white px-2.5 py-1.5 text-sm"
            >
              <option value="desc">Descending</option>
              <option value="asc">Ascending</option>
            </select>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={resetFilters}
              className="rounded-md border px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100"
            >
              Reset filters
            </button>
          )}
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
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Source</th>
              <th className="px-4 py-3">Priority</th>
              <th className="px-4 py-3">Owner</th>
              <th className="px-4 py-3">Company</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {leadsQuery.isLoading && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-slate-500">
                  Loading...
                </td>
              </tr>
            )}
            {leadsQuery.isError && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-red-600">
                  Could not load leads.
                </td>
              </tr>
            )}
            {!leadsQuery.isLoading && !leadsQuery.isError && leads.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-slate-500">
                  No leads match the current filters.
                </td>
              </tr>
            )}
            {leads.map((lead) => (
              <tr key={lead.id} className="border-b last:border-0 hover:bg-slate-50/60">
                <td className="px-4 py-3">
                  <Link to={`/leads/${lead.id}`} className="font-medium text-slate-900 hover:underline">
                    {lead.name}
                  </Link>
                  <div className="text-xs text-slate-500">{lead.email}</div>
                </td>
                <td className="px-4 py-3">
                  <LeadStatusBadge status={lead.status} />
                </td>
                <td className="px-4 py-3 text-slate-600">{formatLeadSource(lead.source)}</td>
                <td className="px-4 py-3">
                  <PriorityBadge priority={lead.priority} />
                </td>
                <td className="px-4 py-3 text-slate-600">{lead.owner?.name ?? 'Unassigned'}</td>
                <td className="px-4 py-3 text-slate-600">{lead.company?.name ?? '—'}</td>
                <td className="px-4 py-3 text-right">
                  <div className="flex justify-end gap-2">
                    <Link
                      to={`/leads/${lead.id}`}
                      className="rounded-md border px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100"
                    >
                      View
                    </Link>
                    <button
                      type="button"
                      disabled={archiveMutation.isPending}
                      onClick={() => {
                        if (window.confirm(`Archive lead "${lead.name}"?`)) {
                          archiveMutation.mutate(lead.id);
                        }
                      }}
                      className="rounded-md border border-red-200 px-2.5 py-1 text-xs text-red-700 hover:bg-red-50 disabled:opacity-40"
                    >
                      Archive
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {meta && (
        <div className="flex items-center justify-between text-sm text-slate-600">
          <span>
            Page {meta.page} of {Math.max(meta.totalPages, 1)} ({meta.total} leads)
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
