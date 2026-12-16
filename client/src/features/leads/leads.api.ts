import { api } from '../../lib/api';
import type { ApiSuccess, Lead, LeadSource, LeadStatus, Priority } from '../../types';

export const LEAD_STATUSES: { value: LeadStatus; label: string }[] = [
  { value: 'NEW', label: 'New' },
  { value: 'CONTACTED', label: 'Contacted' },
  { value: 'QUALIFIED', label: 'Qualified' },
  { value: 'CONVERTED', label: 'Converted' },
  { value: 'LOST', label: 'Lost' },
];

export const LEAD_SOURCES: { value: LeadSource; label: string }[] = [
  { value: 'WEBSITE', label: 'Website' },
  { value: 'REFERRAL', label: 'Referral' },
  { value: 'SOCIAL_MEDIA', label: 'Social Media' },
  { value: 'OTHER', label: 'Other' },
];

export const PRIORITIES: { value: Priority; label: string }[] = [
  { value: 'LOW', label: 'Low' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HIGH', label: 'High' },
];

const sourceLabels: Record<LeadSource, string> = {
  WEBSITE: 'Website',
  REFERRAL: 'Referral',
  SOCIAL_MEDIA: 'Social Media',
  OTHER: 'Other',
};

export function formatLeadSource(source: LeadSource): string {
  return sourceLabels[source] ?? source;
}

export type LeadSortField = 'createdAt' | 'updatedAt' | 'name' | 'status' | 'priority';

export interface ListLeadsParams {
  page: number;
  limit: number;
  search?: string;
  status?: LeadStatus | '';
  source?: LeadSource | '';
  priority?: Priority | '';
  ownerId?: string;
  sortBy?: LeadSortField;
  sortOrder?: 'asc' | 'desc';
}

export interface LeadPayload {
  name: string;
  email: string;
  phone?: string | null;
  source: LeadSource;
  status: LeadStatus;
  priority: Priority;
  notes?: string | null;
  companyId?: string | null;
  contactId?: string | null;
  ownerId?: string | null;
}

export async function listLeads(params: ListLeadsParams) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== '' && value !== undefined),
  );
  const res = await api.get<ApiSuccess<Lead[]>>('/leads', { params: cleanParams });
  return res.data;
}

export async function getLead(id: string) {
  const res = await api.get<ApiSuccess<Lead>>(`/leads/${id}`);
  return res.data.data;
}

export async function generateLeadSummary(id: string) {
  const res = await api.post<ApiSuccess<{ summary: string }>>(`/leads/${id}/ai-summary`);
  return res.data.data.summary;
}

export async function generateLeadEmailDraft(id: string) {
  const res = await api.post<ApiSuccess<{ subject: string; body: string }>>(
    `/leads/${id}/ai-email-draft`,
  );
  return res.data.data;
}

export async function createLead(payload: LeadPayload) {
  const res = await api.post<ApiSuccess<Lead>>('/leads', payload);
  return res.data.data;
}

export async function updateLead(id: string, payload: Partial<LeadPayload>) {
  const res = await api.patch<ApiSuccess<Lead>>(`/leads/${id}`, payload);
  return res.data.data;
}

export async function archiveLead(id: string) {
  const res = await api.delete<ApiSuccess<{ id: string; archivedAt: string }>>(`/leads/${id}`);
  return res.data.data;
}
