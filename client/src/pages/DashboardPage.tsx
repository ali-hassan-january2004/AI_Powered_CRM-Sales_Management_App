import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DEAL_STAGES, formatCurrency } from '../features/deals/deals.api';
import { api, getErrorMessage } from '../lib/api';
import type { ApiSuccess, DashboardSummary, LeadStatus } from '../types';

const LEAD_STATUSES: LeadStatus[] = ['NEW', 'CONTACTED', 'QUALIFIED', 'CONVERTED', 'LOST'];

const LEAD_STATUS_LABELS: Record<LeadStatus, string> = {
  NEW: 'New',
  CONTACTED: 'Contacted',
  QUALIFIED: 'Qualified',
  CONVERTED: 'Converted',
  LOST: 'Lost',
};

function MetricCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: string | number;
  detail: string;
}) {
  return (
    <article className="rounded-xl bg-white p-5 shadow">
      <h2 className="text-sm font-medium text-slate-500">{label}</h2>
      <p className="mt-2 text-2xl font-semibold text-slate-900">{value}</p>
      <p className="mt-1 text-sm text-slate-500">{detail}</p>
    </article>
  );
}

export default function DashboardPage() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const hasInvalidRange = Boolean(from && to && from > to);

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['dashboard', from, to],
    queryFn: async () => {
      const params = {
        ...(from ? { from } : {}),
        ...(to ? { to } : {}),
      };
      const response = await api.get<ApiSuccess<DashboardSummary>>('/dashboard', { params });
      return response.data.data;
    },
    enabled: !hasInvalidRange,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500">
            Closed-deal counts and won value use the selected close-date range; other metrics show
            current totals.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="block text-sm text-slate-600">
            Won deals from
            <input
              aria-label="Won deals from"
              type="date"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
              className="mt-1 block rounded-md border bg-white px-3 py-2 text-slate-900"
            />
          </label>
          <label className="block text-sm text-slate-600">
            To
            <input
              aria-label="Won deals to"
              type="date"
              value={to}
              onChange={(event) => setTo(event.target.value)}
              className="mt-1 block rounded-md border bg-white px-3 py-2 text-slate-900"
            />
          </label>
          <button
            type="button"
            disabled={!from && !to}
            onClick={() => {
              setFrom('');
              setTo('');
            }}
            className="rounded-md border bg-white px-3 py-2 text-sm text-slate-700 hover:bg-slate-100 disabled:opacity-40"
          >
            Clear dates
          </button>
        </div>
      </div>

      {hasInvalidRange && (
        <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
          The start date must be on or before the end date.
        </p>
      )}

      {isLoading && <p className="text-sm text-slate-500">Loading dashboard...</p>}
      {isError && (
        <p role="alert" className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
          {getErrorMessage(error, 'Could not load dashboard metrics')}
        </p>
      )}

      {data && (
        <>
          <section aria-label="Key metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard
              label="Leads"
              value={data.leads.total}
              detail={`${data.leads.unassigned} unassigned`}
            />
            <MetricCard
              label="Open deals"
              value={data.deals.openCount}
              detail={`${formatCurrency(data.deals.pipelineValue)} pipeline`}
            />
            <MetricCard
              label="Won deals"
              value={formatCurrency(data.deals.wonValue)}
              detail={`${data.deals.wonCount} ${
                data.deals.wonCount === 1 ? 'deal' : 'deals'
              } in selected range`}
            />
            <MetricCard
              label="Pending tasks"
              value={data.tasks.pending}
              detail={`${data.tasks.overdue} overdue · ${data.tasks.upcoming} upcoming`}
            />
          </section>

          <section className="grid gap-6 lg:grid-cols-3">
            <div className="rounded-xl bg-white p-5 shadow">
              <h2 className="font-semibold text-slate-900">Leads by status</h2>
              <dl className="mt-4 space-y-3">
                {LEAD_STATUSES.map((status) => (
                  <div key={status} className="flex justify-between text-sm">
                    <dt className="text-slate-600">{LEAD_STATUS_LABELS[status]}</dt>
                    <dd className="font-medium text-slate-900">{data.leads.byStatus[status]}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="rounded-xl bg-white p-5 shadow">
              <h2 className="font-semibold text-slate-900">Deals by stage</h2>
              <dl className="mt-4 space-y-3">
                {DEAL_STAGES.map(({ value, label }) => (
                  <div key={value} className="flex justify-between text-sm">
                    <dt className="text-slate-600">{label}</dt>
                    <dd className="font-medium text-slate-900">{data.deals.byStage[value]}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 border-t pt-3 text-sm text-slate-600">
                Lost deals: <span className="font-medium text-slate-900">{data.deals.lostCount}</span>
              </p>
            </div>

            <div className="rounded-xl bg-white p-5 shadow">
              <h2 className="font-semibold text-slate-900">Tasks</h2>
              <dl className="mt-4 space-y-3">
                <div className="flex justify-between text-sm">
                  <dt className="text-slate-600">Pending</dt>
                  <dd className="font-medium text-slate-900">{data.tasks.pending}</dd>
                </div>
                <div className="flex justify-between text-sm">
                  <dt className="text-slate-600">Overdue</dt>
                  <dd className="font-medium text-red-700">{data.tasks.overdue}</dd>
                </div>
                <div className="flex justify-between text-sm">
                  <dt className="text-slate-600">Upcoming</dt>
                  <dd className="font-medium text-slate-900">{data.tasks.upcoming}</dd>
                </div>
                <div className="flex justify-between text-sm">
                  <dt className="text-slate-600">Completed</dt>
                  <dd className="font-medium text-slate-900">{data.tasks.completed}</dd>
                </div>
              </dl>
            </div>
          </section>

          <section className="overflow-hidden rounded-xl bg-white shadow">
            <div className="border-b px-5 py-4">
              <h2 className="font-semibold text-slate-900">Per-rep summary</h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th scope="col" className="px-4 py-3">Sales rep</th>
                    <th scope="col" className="px-4 py-3">Leads</th>
                    <th scope="col" className="px-4 py-3">Open deals</th>
                    <th scope="col" className="px-4 py-3">Pipeline</th>
                    <th scope="col" className="px-4 py-3">Won value</th>
                    <th scope="col" className="px-4 py-3">Pending tasks</th>
                    <th scope="col" className="px-4 py-3">Overdue tasks</th>
                  </tr>
                </thead>
                <tbody>
                  {data.perRepSummary.map((summary) => (
                    <tr key={summary.rep.id} className="border-t">
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {summary.rep.name}
                        {!summary.rep.isActive && (
                          <span className="ml-2 text-xs font-normal text-slate-500">Inactive</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{summary.leadsCount}</td>
                      <td className="px-4 py-3 text-slate-700">{summary.openDealsCount}</td>
                      <td className="px-4 py-3 text-slate-700">
                        {formatCurrency(summary.pipelineValue)}
                      </td>
                      <td className="px-4 py-3 text-slate-700">
                        {formatCurrency(summary.wonValue)}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{summary.pendingTasksCount}</td>
                      <td className="px-4 py-3 text-slate-700">{summary.overdueTasksCount}</td>
                    </tr>
                  ))}
                  {data.perRepSummary.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-6 text-center text-slate-500">
                        No sales representative metrics available.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
