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

export interface Company {
  id: string;
  name: string;
  website: string | null;
  industry: string | null;
  createdById: string;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: UserRef;
  _count: {
    contacts: number;
    leads: number;
  };
}

export interface CompanyDetail {
  id: string;
  name: string;
  website: string | null;
  industry: string | null;
  createdById: string;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: UserRef;
  contacts: {
    id: string;
    name: string;
    email: string | null;
    phone: string | null;
    createdById: string;
  }[];
  leads: {
    id: string;
    name: string;
    email: string;
    status: LeadStatus;
    priority: Priority;
    owner: { id: string; name: string } | null;
  }[];
  deals: {
    id: string;
    title: string;
    value: string;
    stage: string;
    owner: { id: string; name: string };
  }[];
}

export interface Contact {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  companyId: string | null;
  createdById: string;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  company: {
    id: string;
    name: string;
    industry: string | null;
    archivedAt: string | null;
  } | null;
  createdBy: UserRef;
  _count: {
    leads: number;
  };
}

export interface ContactDetail {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  companyId: string | null;
  createdById: string;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  company: CompanyRef | null;
  createdBy: UserRef;
  leads: {
    id: string;
    name: string;
    email: string;
    status: LeadStatus;
    priority: Priority;
    owner: { id: string; name: string } | null;
  }[];
  deals: {
    id: string;
    title: string;
    value: string;
    stage: string;
    owner: { id: string; name: string };
  }[];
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
