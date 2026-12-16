import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../features/auth/useAuth';
import {
  archiveCompany,
  getCompany,
  updateCompany,
  type CompanyPayload,
} from '../features/companies/companies.api';
import CompanyForm from '../features/companies/CompanyForm';
import { LeadStatusBadge, PriorityBadge } from '../features/leads/LeadBadges';
import { getErrorMessage } from '../lib/api';

export default function CompanyDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user: actor } = useAuth();

  const [editing, setEditing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const companyQuery = useQuery({
    queryKey: ['companies', id],
    enabled: Boolean(id),
    retry: false,
    queryFn: () => getCompany(id),
  });

  const updateMutation = useMutation({
    mutationFn: (payload: CompanyPayload) => updateCompany(id, payload),
    onSuccess: () => {
      setFormError(null);
      setEditing(false);
      void queryClient.invalidateQueries({ queryKey: ['companies'] });
    },
    onError: (err) => setFormError(getErrorMessage(err, 'Could not update company')),
  });

  const archiveMutation = useMutation({
    mutationFn: () => archiveCompany(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['companies'] });
      navigate('/companies', { replace: true });
    },
    onError: (err) => setActionError(getErrorMessage(err, 'Could not archive company')),
  });

  if (companyQuery.isLoading) {
    return <div className="rounded-xl bg-white p-6 text-slate-500 shadow">Loading company...</div>;
  }

  if (companyQuery.isError || !companyQuery.data) {
    return (
      <div className="space-y-3 rounded-xl bg-white p-6 shadow">
        <p className="text-red-600">
          {getErrorMessage(companyQuery.error, 'Company not found or could not be loaded.')}
        </p>
        <Link to="/companies" className="text-sm font-medium text-slate-900 hover:underline">
          Back to companies
        </Link>
      </div>
    );
  }

  const company = companyQuery.data;
  const canModify = actor?.role === 'ADMIN' || company.createdById === actor?.id;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/companies" className="text-sm text-slate-500 hover:text-slate-900">
            ← Back to companies
          </Link>
          <h1 className="mt-1 text-2xl font-semibold text-slate-900">{company.name}</h1>
          <p className="text-sm text-slate-500">{company.industry ?? 'No industry specified'}</p>
        </div>

        {canModify && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setEditing((prev) => !prev);
              }}
              className="rounded-md border px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              {editing ? 'Cancel edit' : 'Edit company'}
            </button>
            <button
              type="button"
              disabled={archiveMutation.isPending}
              onClick={() => {
                if (window.confirm(`Archive company "${company.name}"?`)) {
                  archiveMutation.mutate();
                }
              }}
              className="rounded-md border border-red-200 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-40"
            >
              Archive
            </button>
          </div>
        )}
      </div>

      {actionError && (
        <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
          {actionError}
        </p>
      )}

      {editing ? (
        <div className="rounded-xl bg-white p-6 shadow">
          <h2 className="mb-4 font-medium text-slate-800">Edit company</h2>
          <CompanyForm
            initial={company}
            submitting={updateMutation.isPending}
            error={formError}
            submitLabel="Save changes"
            onCancel={() => setEditing(false)}
            onSubmit={(payload) => updateMutation.mutate(payload)}
          />
        </div>
      ) : (
        <div className="rounded-xl bg-white p-6 shadow">
          <dl className="grid gap-4 text-sm sm:grid-cols-3">
            <div>
              <dt className="text-slate-500">Website</dt>
              <dd className="font-medium text-slate-900">
                {company.website ? (
                  <a
                    href={company.website}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sky-700 hover:underline"
                  >
                    {company.website}
                  </a>
                ) : (
                  '—'
                )}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Industry</dt>
              <dd className="font-medium text-slate-900">{company.industry ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Created by</dt>
              <dd className="font-medium text-slate-900">{company.createdBy.name}</dd>
            </div>
          </dl>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-xl bg-white p-6 shadow">
          <h2 className="font-medium text-slate-900">
            Contacts ({company.contacts.length})
          </h2>
          {company.contacts.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No contacts linked to this company.</p>
          ) : (
            <ul className="mt-3 divide-y text-sm">
              {company.contacts.map((contact) => (
                <li key={contact.id} className="flex items-center justify-between py-2.5">
                  <div>
                    <Link
                      to={`/contacts/${contact.id}`}
                      className="font-medium text-slate-900 hover:underline"
                    >
                      {contact.name}
                    </Link>
                    <div className="text-xs text-slate-500">
                      {contact.email ?? contact.phone ?? 'No contact info'}
                    </div>
                  </div>
                  <Link
                    to={`/contacts/${contact.id}`}
                    className="text-xs text-slate-600 hover:underline"
                  >
                    View
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl bg-white p-6 shadow">
          <h2 className="font-medium text-slate-900">
            Related leads ({company.leads.length})
          </h2>
          {company.leads.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No visible leads for this company.</p>
          ) : (
            <ul className="mt-3 divide-y text-sm">
              {company.leads.map((lead) => (
                <li key={lead.id} className="flex items-center justify-between gap-2 py-2.5">
                  <div>
                    <Link
                      to={`/leads/${lead.id}`}
                      className="font-medium text-slate-900 hover:underline"
                    >
                      {lead.name}
                    </Link>
                    <div className="text-xs text-slate-500">
                      {lead.owner?.name ?? 'Unassigned'}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <LeadStatusBadge status={lead.status} />
                    <PriorityBadge priority={lead.priority} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="rounded-xl bg-white p-6 shadow">
        <h2 className="font-medium text-slate-900">Related deals ({company.deals.length})</h2>
        {company.deals.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No visible deals for this company.</p>
        ) : (
          <ul className="mt-3 divide-y text-sm">
            {company.deals.map((deal) => (
              <li key={deal.id} className="flex items-center justify-between py-2.5">
                <div>
                  <Link
                    to={`/deals/${deal.id}`}
                    className="font-medium text-slate-900 hover:underline"
                  >
                    {deal.title}
                  </Link>
                  <div className="text-xs text-slate-500">Owner: {deal.owner.name}</div>
                </div>
                <div className="text-right">
                  <div className="font-medium text-slate-900">${deal.value}</div>
                  <div className="text-xs text-slate-500">{deal.stage}</div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
