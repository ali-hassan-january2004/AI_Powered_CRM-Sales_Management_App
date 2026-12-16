import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../features/auth/useAuth';
import { listCompanies } from '../features/companies/companies.api';
import {
  archiveContact,
  createContact,
  listContacts,
  type ContactPayload,
} from '../features/contacts/contacts.api';
import ContactForm from '../features/contacts/ContactForm';
import { getErrorMessage } from '../lib/api';

const PAGE_SIZE = 10;

export default function ContactsPage() {
  const queryClient = useQueryClient();
  const { user: actor } = useAuth();
  const isAdmin = actor?.role === 'ADMIN';

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [companyId, setCompanyId] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const companiesQuery = useQuery({
    queryKey: ['companies', 'options'],
    queryFn: async () => (await listCompanies({ page: 1, limit: 100 })).data,
  });

  const contactsQuery = useQuery({
    queryKey: ['contacts', { page, search, companyId }],
    queryFn: () =>
      listContacts({
        page,
        limit: PAGE_SIZE,
        search: search.trim() || undefined,
        companyId: companyId || undefined,
      }),
  });

  const createMutation = useMutation({
    mutationFn: (payload: ContactPayload) => createContact(payload),
    onSuccess: () => {
      setFormError(null);
      setShowCreate(false);
      setPage(1);
      void queryClient.invalidateQueries({ queryKey: ['contacts'] });
      void queryClient.invalidateQueries({ queryKey: ['companies'] });
    },
    onError: (err) => setFormError(getErrorMessage(err, 'Could not create contact')),
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => archiveContact(id),
    onSuccess: () => {
      setActionError(null);
      void queryClient.invalidateQueries({ queryKey: ['contacts'] });
      void queryClient.invalidateQueries({ queryKey: ['companies'] });
    },
    onError: (err) => setActionError(getErrorMessage(err, 'Could not archive contact')),
  });

  const contacts = contactsQuery.data?.data ?? [];
  const meta = contactsQuery.data?.meta;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900">Contacts</h1>
          <p className="text-sm text-slate-500">
            Shared directory. You can edit or archive contacts you created.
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
          {showCreate ? 'Close form' : 'New contact'}
        </button>
      </div>

      {showCreate && (
        <div className="rounded-xl bg-white p-6 shadow">
          <h2 className="mb-4 font-medium text-slate-800">Add contact</h2>
          <ContactForm
            companies={companiesQuery.data ?? []}
            submitting={createMutation.isPending}
            error={formError}
            submitLabel="Create contact"
            onCancel={() => setShowCreate(false)}
            onSubmit={(payload) => createMutation.mutate(payload)}
          />
        </div>
      )}

      <div className="grid gap-3 rounded-xl bg-white p-4 shadow sm:grid-cols-2">
        <input
          placeholder="Search name, email, phone..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="rounded-md border px-3 py-2 text-sm"
        />
        <select
          aria-label="Filter by company"
          value={companyId}
          onChange={(e) => {
            setCompanyId(e.target.value);
            setPage(1);
          }}
          className="rounded-md border bg-white px-3 py-2 text-sm"
        >
          <option value="">All companies</option>
          {(companiesQuery.data ?? []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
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
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Phone</th>
              <th className="px-4 py-3">Company</th>
              <th className="px-4 py-3">Created by</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {contactsQuery.isLoading && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-slate-500">
                  Loading...
                </td>
              </tr>
            )}
            {contactsQuery.isError && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-red-600">
                  Could not load contacts.
                </td>
              </tr>
            )}
            {!contactsQuery.isLoading && !contactsQuery.isError && contacts.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-slate-500">
                  No contacts found.
                </td>
              </tr>
            )}
            {contacts.map((contact) => {
              const canModify = isAdmin || contact.createdById === actor?.id;
              return (
                <tr key={contact.id} className="border-b last:border-0 hover:bg-slate-50/60">
                  <td className="px-4 py-3">
                    <Link
                      to={`/contacts/${contact.id}`}
                      className="font-medium text-slate-900 hover:underline"
                    >
                      {contact.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-600">{contact.email ?? '—'}</td>
                  <td className="px-4 py-3 text-slate-600">{contact.phone ?? '—'}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {contact.company ? (
                      <Link
                        to={`/companies/${contact.company.id}`}
                        className="text-sky-700 hover:underline"
                      >
                        {contact.company.name}
                      </Link>
                    ) : (
                      '—'
                    )}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{contact.createdBy.name}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex justify-end gap-2">
                      <Link
                        to={`/contacts/${contact.id}`}
                        className="rounded-md border px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-100"
                      >
                        View
                      </Link>
                      {canModify && (
                        <button
                          type="button"
                          disabled={archiveMutation.isPending}
                          onClick={() => {
                            if (window.confirm(`Archive contact "${contact.name}"?`)) {
                              archiveMutation.mutate(contact.id);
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
            Page {meta.page} of {Math.max(meta.totalPages, 1)} ({meta.total} contacts)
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
