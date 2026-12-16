import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../features/auth/useAuth';
import {
  archiveCompany,
  createCompany,
  listCompanies,
  type CompanyPayload,
} from '../features/companies/companies.api';
import CompanyForm from '../features/companies/CompanyForm';
import { getErrorMessage } from '../lib/api';

const PAGE_SIZE = 10;

export default function CompaniesPage() {
  const queryClient = useQueryClient();
  const { user: actor } = useAuth();
  const isAdmin = actor?.role === 'ADMIN';

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const companiesQuery = useQuery({
    queryKey: ['companies', { page, search }],
    queryFn: () =>
      listCompanies({
        page,
        limit: PAGE_SIZE,
        search: search.trim() || undefined,
      }),
  });

  const createMutation = useMutation({
    mutationFn: (payload: CompanyPayload) => createCompany(payload),
    onSuccess: () => {
      setFormError(null);
      setShowCreate(false);
      setPage(1);
      void queryClient.invalidateQueries({ queryKey: ['companies'] });
    },
    onError: (err) => setFormError(getErrorMessage(err, 'Could not create company')),
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => archiveCompany(id),
    onSuccess: () => {
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ['companies'] });
    },
    onError: (err) => setActionError(getErrorMessage(err, 'Could not archive company')),
  });

  const companies = companiesQuery.data?.data ?? [];
  const meta = companiesQuery.data?.meta;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Companies</h1>
          <p className="text-sm text-slate-500">
            Shared directory. You can edit or archive companies you created.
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
          {showCreate ? 'Close form' : 'New company'}
        </button>
      </div>

      {showCreate && (
        <div className="rounded-xl bg-white p-6 shadow">
          <h2 className="mb-4 font-medium text-slate-800">Add company</h2>
          <CompanyForm
            submitting={createMutation.isPending}
            error={formError}
            submitLabel="Create company"
            onCancel={() => setShowCreate(false)}
            onSubmit={(payload) => createMutation.mutate(payload)}
          />
        </div>
      )}

      <div className="rounded-xl bg-white p-4 shadow">
        <input
          placeholder="Search company name, industry, website..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="w-full rounded-md border px-3 py-2 text-sm sm:max-w-md"
        />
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
              <th className="px-4 py-3">Industry</th>
              <th className="px-4 py-3">Website</th>
              <th className="px-4 py-3">Contacts</th>
              <th className="px-4 py-3">Created by</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {companiesQuery.isLoading && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-slate-500">
                  Loading...
                </td>
              </tr>
            )}
            {companiesQuery.isError && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-red-600">
                  Could not load companies.
                </td>
              </tr>
            )}
            {!companiesQuery.isLoading && !companiesQuery.isError && companies.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-slate-500">
                  No companies found.
                </td>
              </tr>
            )}
            {companies.map((company) => {
              const canModify = isAdmin || company.createdById === actor?.id;
              return (
                <tr key={company.id} className="border-b last:border-0 hover:bg-slate-50/60">
                  <td className="px-4 py-3">
                    <Link
                      to={`/companies/${company.id}`}
                      className="font-medium text-slate-900 hover:underline"
                    >
                      {company.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{company.industry ?? '—'}</td>
                  <td className="px-4 py-3 text-slate-600">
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
                  </td>
                  <td className="px-4 py-3 text-slate-600">{company._count.contacts}</td>
                  <td className="px-4 py-3 text-slate-600">{company.createdBy.name}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-2">
                      <Link
                        to={`/companies/${company.id}`}
                        className="rounded-md border px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100"
                      >
                        View
                      </Link>
                      {canModify && (
                        <button
                          type="button"
                          disabled={archiveMutation.isPending}
                          onClick={() => {
                            if (window.confirm(`Archive company "${company.name}"?`)) {
                              archiveMutation.mutate(company.id);
                            }
                          }}
                          className="rounded-md border border-red-200 px-2.5 py-1 text-xs text-red-700 hover:bg-red-50 disabled:opacity-40"
                        >
                          Archive
                        </button>
                      )}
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
            Page {meta.page} of {Math.max(meta.totalPages, 1)} ({meta.total} companies)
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
