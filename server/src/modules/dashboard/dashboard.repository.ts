import { DealStage, Prisma, Role, TaskStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { OPEN_DEAL_STAGES } from '../deals/deals.stageRules';

export interface DashboardQueryFilters {
  leadScope: Prisma.LeadWhereInput;
  dealScope: Prisma.DealWhereInput;
  taskScope: Prisma.TaskWhereInput;
  closedAtFilter?: Prisma.DateTimeNullableFilter;
  now: Date;
  repIds: string[];
}

export const dashboardRepository = {
  findSalesReps: (onlyUserId?: string) =>
    prisma.user.findMany({
      where: onlyUserId
        ? { id: onlyUserId }
        : {
            role: Role.SALES_REP,
            OR: [
              { isActive: true },
              { ownedLeads: { some: { archivedAt: null } } },
              { ownedDeals: { some: { archivedAt: null } } },
              { assignedTasks: { some: {} } },
            ],
          },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, email: true, isActive: true },
    }),

  async fetchAggregates(filters: DashboardQueryFilters) {
    const { leadScope, dealScope, taskScope, closedAtFilter, now, repIds } = filters;

    const activeLeadWhere: Prisma.LeadWhereInput = { archivedAt: null, ...leadScope };
    const activeDealWhere: Prisma.DealWhereInput = { archivedAt: null, ...dealScope };
    const closedDateWhere: Prisma.DealWhereInput = closedAtFilter
      ? { closedAt: closedAtFilter }
      : {};

    const [
      leadsByStatus,
      unassignedLeads,
      openDealsByStage,
      closedDealsByStage,
      pendingTasks,
      overdueTasks,
      upcomingTasks,
      completedTasks,
      repLeads,
      repOpenDeals,
      repWonDeals,
      repPendingTasks,
      repOverdueTasks,
    ] = await Promise.all([
      prisma.lead.groupBy({
        by: ['status'],
        where: activeLeadWhere,
        _count: { _all: true },
      }),
      prisma.lead.count({
        where: { AND: [activeLeadWhere, { ownerId: null }] },
      }),
      prisma.deal.groupBy({
        by: ['stage'],
        where: { ...activeDealWhere, stage: { in: [...OPEN_DEAL_STAGES] } },
        _count: { _all: true },
        _sum: { value: true },
      }),
      prisma.deal.groupBy({
        by: ['stage'],
        where: {
          ...activeDealWhere,
          stage: { in: [DealStage.WON, DealStage.LOST] },
          ...closedDateWhere,
        },
        _count: { _all: true },
        _sum: { value: true },
      }),
      prisma.task.count({ where: { ...taskScope, status: TaskStatus.PENDING } }),
      prisma.task.count({
        where: { ...taskScope, status: TaskStatus.PENDING, dueDate: { lt: now } },
      }),
      prisma.task.count({
        where: { ...taskScope, status: TaskStatus.PENDING, dueDate: { gte: now } },
      }),
      prisma.task.count({ where: { ...taskScope, status: TaskStatus.COMPLETED } }),
      repIds.length
        ? prisma.lead.groupBy({
            by: ['ownerId'],
            where: { archivedAt: null, ownerId: { in: repIds } },
            _count: { _all: true },
          })
        : Promise.resolve([]),
      repIds.length
        ? prisma.deal.groupBy({
            by: ['ownerId'],
            where: {
              archivedAt: null,
              ownerId: { in: repIds },
              stage: { in: [...OPEN_DEAL_STAGES] },
            },
            _count: { _all: true },
            _sum: { value: true },
          })
        : Promise.resolve([]),
      repIds.length
        ? prisma.deal.groupBy({
            by: ['ownerId'],
            where: {
              archivedAt: null,
              ownerId: { in: repIds },
              stage: DealStage.WON,
              ...closedDateWhere,
            },
            _count: { _all: true },
            _sum: { value: true },
          })
        : Promise.resolve([]),
      repIds.length
        ? prisma.task.groupBy({
            by: ['assigneeId'],
            where: { assigneeId: { in: repIds }, status: TaskStatus.PENDING },
            _count: { _all: true },
          })
        : Promise.resolve([]),
      repIds.length
        ? prisma.task.groupBy({
            by: ['assigneeId'],
            where: {
              assigneeId: { in: repIds },
              status: TaskStatus.PENDING,
              dueDate: { lt: now },
            },
            _count: { _all: true },
          })
        : Promise.resolve([]),
    ]);

    return {
      leadsByStatus,
      unassignedLeads,
      openDealsByStage,
      closedDealsByStage,
      pendingTasks,
      overdueTasks,
      upcomingTasks,
      completedTasks,
      repLeads,
      repOpenDeals,
      repWonDeals,
      repPendingTasks,
      repOverdueTasks,
    };
  },
};
