import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../features/auth/useAuth';
import { listCompanies } from '../features/companies/companies.api';
import {
  archiveContact,
  getContact,
  updateContact,
  type ContactPayload,
} from '../features/contacts/contacts.api';
import ContactForm from '../features/contacts/ContactForm';
import { LeadStatusBadge, PriorityBadge } from '../features/leads/LeadBadges';
import { getErrorMessage } from '../lib/api';

export default function ContactDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user: actor } = useAuth();

  const [editing, setEditing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const contactQuery = useQuery({
    queryKey: ['contacts', id],
    enabled: Boolean(id),
    retry: false,
    queryFn: () => getContact(id),
  });

  const companiesQuery = useQuery({
    queryKey: ['companies', 'options'],
    enabled: editing,
    queryFn: async () => (await listCompanies({ page: 1, limit: 100 })).data,
  });

  const updateMutation = useMutation({
    mutationFn: (payload: ContactPayload) => updateContact(id, payload),
    onSuccess: () => {
      setFormError(null);
      setEditing(false);
      void queryClient.invalidateQueries({ queryKey: ['contacts'] });
      void queryClient.invalidateQueries({ queryKey: ['companies'] });
    },
    onError: (err) => setFormError(getErrorMessage(err, 'Could not update contact')),
  });

  const archiveMutation = useMutation({
    mutationFn: () => archiveContact(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['contacts'] });
      navigate('/contacts', { replace: true });
    },
    onError: (err) => setActionError(getErrorMessage(err, 'Could not archive contact')),
  });

  if (contactQuery.isLoading) {
    return <div className="rounded-xl bg-white p-6 text-slate-500 shadow">Loading contact...</div>;
  }

  if (contactQuery.isError || !contactQuery.data) {
    return (
      <div className="space-y-3 rounded-xl bg-white p-6 shadow">
        <p className="text-red-600">
          {getErrorMessage(contactQuery.error, 'Contact not found or could not be loaded.')}
        </p>
        <Link to="/contacts" className="text-sm font-medium text-slate-900 hover:underline">
          Back to contacts
        </Link>
      </div>
    );
  }

  const contact = contactQuery.data;
  const canModify = actor?.role === 'ADMIN' || contact.createdById === actor?.id;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/contacts" className="text-sm text-slate-500 hover:text-slate-900">
            ← Back to contacts
          </Link>
          <h1 className="mt-1 text-2xl font-semibold text-slate-900">{contact.name}</h1>
          <p className="text-sm text-slate-500">{contact.email ?? 'No email'}</p>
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
              {editing ? 'Cancel edit' : 'Edit contact'}
            </button>
            <button
              type="button"
              disabled={archiveMutation.isPending}
              onClick={() => {
                if (window.confirm(`Archive contact "${contact.name}"?`)) {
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
          <h2 className="mb-4 font-medium text-slate-800">Edit contact</h2>
          <ContactForm
            initial={contact}
            companies={companiesQuery.data ?? []}
            submitting={updateMutation.isPending}
            error={formError}
            submitLabel="Save changes"
            onCancel={() => setEditing(false)}
            onSubmit={(payload) => updateMutation.mutate(payload)}
          />
        </div>
      ) : (
        <div className="rounded-xl bg-white p-6 shadow">
          <dl className="grid gap-4 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-slate-500">Email</dt>
              <dd className="font-medium text-slate-900">{contact.email ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Phone</dt>
              <dd className="font-medium text-slate-900">{contact.phone ?? '—'}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Company</dt>
              <dd className="font-medium text-slate-900">
                {contact.company && !contact.company.archivedAt ? (
                  <Link
                    to={`/companies/${contact.company.id}`}
                    className="text-sky-700 hover:underline"
                  >
                    {contact.company.name}
                  </Link>
                ) : (
                  contact.company?.name ?? '—'
                )}
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Created by</dt>
              <dd className="font-medium text-slate-900">{contact.createdBy.name}</dd>
            </div>
          </dl>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <div className="rounded-xl bg-white p-6 shadow">
          <h2 className="font-medium text-slate-900">Related leads ({contact.leads.length})</h2>
          {contact.leads.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No visible leads for this contact.</p>
          ) : (
            <ul className="mt-3 divide-y text-sm">
              {contact.leads.map((lead) => (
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

        <div className="rounded-xl bg-white p-6 shadow">
          <h2 className="font-medium text-slate-900">Related deals ({contact.deals.length})</h2>
          {contact.deals.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">No visible deals for this contact.</p>
          ) : (
            <ul className="mt-3 divide-y text-sm">
              {contact.deals.map((deal) => (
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
    </div>
  );
}
