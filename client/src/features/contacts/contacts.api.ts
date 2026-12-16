import { api } from '../../lib/api';
import type { ApiSuccess, Contact, ContactDetail } from '../../types';

export interface ListContactsParams {
  page: number;
  limit: number;
  search?: string;
  companyId?: string;
  sortBy?: 'name' | 'createdAt' | 'updatedAt';
  sortOrder?: 'asc' | 'desc';
}

export interface ContactPayload {
  name: string;
  email?: string | null;
  phone?: string | null;
  companyId?: string | null;
}

export async function listContacts(params: ListContactsParams) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== '' && value !== undefined),
  );
  const res = await api.get<ApiSuccess<Contact[]>>('/contacts', { params: cleanParams });
  return res.data;
}

export async function getContact(id: string) {
  const res = await api.get<ApiSuccess<ContactDetail>>(`/contacts/${id}`);
  return res.data.data;
}

export async function createContact(payload: ContactPayload) {
  const res = await api.post<ApiSuccess<Contact>>('/contacts', payload);
  return res.data.data;
}

export async function updateContact(id: string, payload: Partial<ContactPayload>) {
  const res = await api.patch<ApiSuccess<Contact>>(`/contacts/${id}`, payload);
  return res.data.data;
}

export async function archiveContact(id: string) {
  const res = await api.delete<ApiSuccess<{ id: string; archivedAt: string }>>(`/contacts/${id}`);
  return res.data.data;
}
