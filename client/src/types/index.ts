export type Role = 'ADMIN' | 'SALES_REP';

export type LeadStatus = 'NEW' | 'CONTACTED' | 'QUALIFIED' | 'CONVERTED' | 'LOST';
export type LeadSource = 'WEBSITE' | 'REFERRAL' | 'SOCIAL_MEDIA' | 'OTHER';
export type Priority = 'LOW' | 'MEDIUM' | 'HIGH';
export type DealStage =
  | 'NEW_OPPORTUNITY'
  | 'IN_DISCUSSION'
  | 'PROPOSAL'
  | 'NEGOTIATION'
  | 'WON'
  | 'LOST';
export type TaskStatus = 'PENDING' | 'COMPLETED' | 'CANCELLED';
export type ActivityType = 'NOTE' | 'CALL' | 'EMAIL' | 'MEETING';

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

export interface DealStageHistoryEntry {
  id: string;
  fromStage: DealStage | null;
  toStage: DealStage;
  changedAt: string;
  changedBy: UserRef;
}

export interface Deal {
  id: string;
  title: string;
  value: string;
  expectedCloseDate: string | null;
  stage: DealStage;
  closedAt: string | null;
  leadId: string;
  companyId: string | null;
  contactId: string | null;
  ownerId: string;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  owner: UserRef;
  lead: { id: string; name: string; email: string; status: LeadStatus };
  company: { id: string; name: string; archivedAt: string | null } | null;
  contact: { id: string; name: string; email: string | null; archivedAt: string | null } | null;
}

export interface DealDetail extends Deal {
  stageHistory: DealStageHistoryEntry[];
}

export interface Task {
  id: string;
  title: string;
  description: string | null;
  dueDate: string;
  status: TaskStatus;
  completedAt: string | null;
  automationKey: string | null;
  assigneeId: string;
  leadId: string | null;
  contactId: string | null;
  dealId: string | null;
  createdAt: string;
  updatedAt: string;
  assignee: UserRef;
  lead: { id: string; name: string; email: string } | null;
  contact: { id: string; name: string; email: string | null } | null;
  deal: { id: string; title: string; stage: DealStage } | null;
}

export interface Activity {
  id: string;
  type: ActivityType;
  content: string;
  leadId: string | null;
  dealId: string | null;
  authorId: string;
  createdAt: string;
  author: UserRef;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
  meta?: PageMeta;
}

export interface DashboardSummary {
  dateRange: {
    from: string | null;
    to: string | null;
  };
  leads: {
    total: number;
    unassigned: number;
    byStatus: Record<LeadStatus, number>;
  };
  deals: {
    openCount: number;
    pipelineValue: number;
    wonCount: number;
    wonValue: number;
    lostCount: number;
    byStage: Record<DealStage, number>;
  };
  tasks: {
    pending: number;
    overdue: number;
    upcoming: number;
    completed: number;
  };
  perRepSummary: {
    rep: Pick<User, 'id' | 'name' | 'email' | 'isActive'>;
    leadsCount: number;
    openDealsCount: number;
    pipelineValue: number;
    wonDealsCount: number;
    wonValue: number;
    pendingTasksCount: number;
    overdueTasksCount: number;
  }[];
}
