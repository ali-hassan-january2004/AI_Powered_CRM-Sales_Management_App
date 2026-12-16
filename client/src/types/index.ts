export type Role = 'ADMIN' | 'SALES_REP';

export type LeadStatus = 'NEW' | 'CONTACTED' | 'QUALIFIED' | 'CONVERTED' | 'LOST';
export type LeadSource = 'WEBSITE' | 'REFERRAL' | 'SOCIAL_MEDIA' | 'OTHER';
export type Priority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserRef {
  id: string;
  name: string;
  email: string;
}

export interface CompanyRef {
  id: string;
  name: string;
  industry: string | null;
  website: string | null;
  archivedAt: string | null;
}

export interface ContactRef {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  archivedAt: string | null;
}

export interface Lead {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  source: LeadSource;
  status: LeadStatus;
  priority: Priority;
  notes: string | null;
  companyId: string | null;
  contactId: string | null;
  ownerId: string | null;
  createdById: string;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  owner: UserRef | null;
  createdBy: UserRef;
  company: CompanyRef | null;
  contact: ContactRef | null;
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
  meta?: PageMeta;
}
