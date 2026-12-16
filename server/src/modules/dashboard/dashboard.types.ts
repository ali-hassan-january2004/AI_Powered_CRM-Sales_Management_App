import { DealStage, LeadStatus } from '@prisma/client';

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
    rep: {
      id: string;
      name: string;
      email: string;
      isActive: boolean;
    };
    leadsCount: number;
    openDealsCount: number;
    pipelineValue: number;
    wonDealsCount: number;
    wonValue: number;
    pendingTasksCount: number;
    overdueTasksCount: number;
  }[];
}
