import { DealStage, LeadStatus, Prisma } from '@prisma/client';
import { AuthUser } from '../../middleware/authenticate';
import { assigneeScope, isAdmin, ownerScope } from '../../utils/ownership';
import { dashboardRepository } from './dashboard.repository';
import { DashboardQuery } from './dashboard.schemas';
import { DashboardSummary } from './dashboard.types';

export async function getDashboardSummary(
  actor: AuthUser,
  query: DashboardQuery,
): Promise<DashboardSummary> {
  const now = new Date();
  const reps = await dashboardRepository.findSalesReps(isAdmin(actor) ? undefined : actor.id);
  const repIds = reps.map((r) => r.id);

  const closedAtFilter: Prisma.DateTimeNullableFilter | undefined =
    query.from || query.to
      ? {
          ...(query.from ? { gte: query.from } : {}),
          ...(query.to ? { lte: query.to } : {}),
        }
      : undefined;

  const data = await dashboardRepository.fetchAggregates({
    leadScope: ownerScope(actor),
    dealScope: ownerScope(actor),
    taskScope: assigneeScope(actor),
    closedAtFilter,
    now,
    repIds,
  });

  const byStatus: Record<LeadStatus, number> = {
    NEW: 0,
    CONTACTED: 0,
    QUALIFIED: 0,
    CONVERTED: 0,
    LOST: 0,
  };
  let leadsTotal = 0;
  for (const row of data.leadsByStatus) {
    byStatus[row.status] = row._count._all;
    leadsTotal += row._count._all;
  }

  const byStage: Record<DealStage, number> = {
    NEW_OPPORTUNITY: 0,
    IN_DISCUSSION: 0,
    PROPOSAL: 0,
    NEGOTIATION: 0,
    WON: 0,
    LOST: 0,
  };
  let openCount = 0;
  let pipelineValue = 0;
  for (const row of data.openDealsByStage) {
    byStage[row.stage] = row._count._all;
    openCount += row._count._all;
    pipelineValue += Number(row._sum.value ?? 0);
  }

  let wonCount = 0;
  let wonValue = 0;
  let lostCount = 0;
  for (const row of data.closedDealsByStage) {
    byStage[row.stage] = row._count._all;
    if (row.stage === DealStage.WON) {
      wonCount = row._count._all;
      wonValue = Number(row._sum.value ?? 0);
    } else if (row.stage === DealStage.LOST) {
      lostCount = row._count._all;
    }
  }

  const repLeadsMap = new Map(data.repLeads.map((r) => [r.ownerId, r._count._all]));
  const repOpenDealsMap = new Map(
    data.repOpenDeals.map((r) => [
      r.ownerId,
      { count: r._count._all, value: Number(r._sum.value ?? 0) },
    ]),
  );
  const repWonDealsMap = new Map(
    data.repWonDeals.map((r) => [
      r.ownerId,
      { count: r._count._all, value: Number(r._sum.value ?? 0) },
    ]),
  );
  const repPendingMap = new Map(data.repPendingTasks.map((r) => [r.assigneeId, r._count._all]));
  const repOverdueMap = new Map(data.repOverdueTasks.map((r) => [r.assigneeId, r._count._all]));

  const perRepSummary = reps.map((rep) => {
    const open = repOpenDealsMap.get(rep.id);
    const won = repWonDealsMap.get(rep.id);
    return {
      rep,
      leadsCount: repLeadsMap.get(rep.id) ?? 0,
      openDealsCount: open?.count ?? 0,
      pipelineValue: open?.value ?? 0,
      wonDealsCount: won?.count ?? 0,
      wonValue: won?.value ?? 0,
      pendingTasksCount: repPendingMap.get(rep.id) ?? 0,
      overdueTasksCount: repOverdueMap.get(rep.id) ?? 0,
    };
  });

  return {
    dateRange: {
      from: query.fromRaw,
      to: query.toRaw,
    },
    leads: {
      total: leadsTotal,
      unassigned: data.unassignedLeads,
      byStatus,
    },
    deals: {
      openCount,
      pipelineValue,
      wonCount,
      wonValue,
      lostCount,
      byStage,
    },
    tasks: {
      pending: data.pendingTasks,
      overdue: data.overdueTasks,
      upcoming: data.upcomingTasks,
      completed: data.completedTasks,
    },
    perRepSummary,
  };
}
