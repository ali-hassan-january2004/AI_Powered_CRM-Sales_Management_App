import { api } from '../../lib/api';
import type { ApiSuccess, Company, CompanyDetail } from '../../types';

export interface ListCompaniesParams {
  page: number;
  limit: number;
  search?: string;
  sortBy?: 'name' | 'createdAt' | 'updatedAt';
  sortOrder?: 'asc' | 'desc';
}

export interface CompanyPayload {
  name: string;
  website?: string | null;
  industry?: string | null;
}

export async function listCompanies(params: ListCompaniesParams) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== '' && value !== undefined),
  );
  const res = await api.get<ApiSuccess<Company[]>>('/companies', { params: cleanParams });
  return res.data;
}

export async function getCompany(id: string) {
  const res = await api.get<ApiSuccess<CompanyDetail>>(`/companies/${id}`);
  return res.data.data;
}

export async function createCompany(payload: CompanyPayload) {
  const res = await api.post<ApiSuccess<Company>>('/companies', payload);
  return res.data.data;
}

export async function updateCompany(id: string, payload: Partial<CompanyPayload>) {
  const res = await api.patch<ApiSuccess<Company>>(`/companies/${id}`, payload);
  return res.data.data;
}

export async function archiveCompany(id: string) {
  const res = await api.delete<ApiSuccess<{ id: string; archivedAt: string }>>(`/companies/${id}`);
  return res.data.data;
}
