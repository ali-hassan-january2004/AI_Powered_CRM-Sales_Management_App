import { api } from '../../lib/api';
import type { ApiSuccess, Deal, DealDetail, DealStage } from '../../types';

export const DEAL_STAGES: { value: DealStage; label: string }[] = [
  { value: 'NEW_OPPORTUNITY', label: 'New Opportunity' },
  { value: 'IN_DISCUSSION', label: 'In Discussion' },
  { value: 'PROPOSAL', label: 'Proposal' },
  { value: 'NEGOTIATION', label: 'Negotiation' },
  { value: 'WON', label: 'Won' },
  { value: 'LOST', label: 'Lost' },
];

export const OPEN_DEAL_STAGES = DEAL_STAGES.filter(
  (s) => s.value !== 'WON' && s.value !== 'LOST',
);

export const ALLOWED_NEXT_STAGES: Record<DealStage, DealStage[]> = {
  NEW_OPPORTUNITY: ['IN_DISCUSSION', 'LOST'],
  IN_DISCUSSION: ['NEW_OPPORTUNITY', 'PROPOSAL', 'WON', 'LOST'],
  PROPOSAL: ['IN_DISCUSSION', 'NEGOTIATION', 'WON', 'LOST'],
  NEGOTIATION: ['PROPOSAL', 'WON', 'LOST'],
  WON: [],
  LOST: [],
};

const stageLabelMap: Record<DealStage, string> = Object.fromEntries(
  DEAL_STAGES.map((s) => [s.value, s.label]),
) as Record<DealStage, string>;

export function formatDealStage(stage: DealStage): string {
  return stageLabelMap[stage] ?? stage;
}

export function formatCurrency(value: string | number): string {
  const num = typeof value === 'string' ? Number(value) : value;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(Number.isFinite(num) ? num : 0);
}

export type DealSortField =
  | 'createdAt'
  | 'updatedAt'
  | 'title'
  | 'value'
  | 'expectedCloseDate'
  | 'stage';

export interface ListDealsParams {
  page: number;
  limit: number;
  search?: string;
  stage?: DealStage | '';
  ownerId?: string;
  sortBy?: DealSortField;
  sortOrder?: 'asc' | 'desc';
}

export interface CreateDealPayload {
  title: string;
  value: number;
  expectedCloseDate?: string | null;
  stage?: 'NEW_OPPORTUNITY' | 'IN_DISCUSSION' | 'PROPOSAL' | 'NEGOTIATION';
  leadId: string;
  companyId?: string | null;
  contactId?: string | null;
  ownerId?: string;
}

export interface UpdateDealPayload {
  title?: string;
  value?: number;
  expectedCloseDate?: string | null;
  companyId?: string | null;
  contactId?: string | null;
  ownerId?: string;
}

export async function listDeals(params: ListDealsParams) {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== '' && value !== undefined),
  );
  const res = await api.get<ApiSuccess<Deal[]>>('/deals', { params: cleanParams });
  return res.data;
}

export async function getDeal(id: string) {
  const res = await api.get<ApiSuccess<DealDetail>>(`/deals/${id}`);
  return res.data.data;
}

export async function createDeal(payload: CreateDealPayload) {
  const res = await api.post<ApiSuccess<DealDetail>>('/deals', payload);
  return res.data.data;
}

export async function updateDeal(id: string, payload: UpdateDealPayload) {
  const res = await api.patch<ApiSuccess<DealDetail>>(`/deals/${id}`, payload);
  return res.data.data;
}

export async function changeDealStage(id: string, stage: DealStage) {
  const res = await api.patch<ApiSuccess<DealDetail>>(`/deals/${id}/stage`, { stage });
  return res.data.data;
}

export async function archiveDeal(id: string) {
  const res = await api.delete<ApiSuccess<{ id: string; archivedAt: string }>>(`/deals/${id}`);
  return res.data.data;
}
