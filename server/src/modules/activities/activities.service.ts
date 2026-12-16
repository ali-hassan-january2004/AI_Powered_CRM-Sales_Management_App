import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { AuthUser } from '../../middleware/authenticate';
import { AppError } from '../../utils/AppError';
import { assertCanAccess, isAdmin, ownerScope } from '../../utils/ownership';
import { buildMeta, buildPagination } from '../../utils/pagination';
import { activitiesRepository } from './activities.repository';
import { CreateActivityInput, ListActivitiesQuery } from './activities.schemas';

async function assertLeadAccess(actor: AuthUser, leadId: string, missingStatus: 'notFound' | 'badRequest') {
  const lead = await prisma.lead.findFirst({
    where: { id: leadId, archivedAt: null },
    select: { id: true, ownerId: true },
  });
  if (!lead) {
    throw missingStatus === 'notFound'
      ? AppError.notFound('Lead not found')
      : AppError.badRequest('Selected lead does not exist');
  }
  assertCanAccess(actor, lead.ownerId);
}

async function assertDealAccess(actor: AuthUser, dealId: string, missingStatus: 'notFound' | 'badRequest') {
  const deal = await prisma.deal.findFirst({
    where: { id: dealId, archivedAt: null },
    select: { id: true, ownerId: true },
  });
  if (!deal) {
    throw missingStatus === 'notFound'
      ? AppError.notFound('Deal not found')
      : AppError.badRequest('Selected deal does not exist');
  }
  assertCanAccess(actor, deal.ownerId);
}

export async function listActivities(actor: AuthUser, query: ListActivitiesQuery) {
  const { page, limit, leadId, dealId, type } = query;

  if (leadId) await assertLeadAccess(actor, leadId, 'notFound');
  if (dealId) await assertDealAccess(actor, dealId, 'notFound');

  const visibilityScope: Prisma.ActivityWhereInput = isAdmin(actor)
    ? {}
    : {
        OR: [
          { lead: { archivedAt: null, ...ownerScope(actor) } },
          { deal: { archivedAt: null, ...ownerScope(actor) } },
        ],
      };

  const where: Prisma.ActivityWhereInput = {
    AND: [
      visibilityScope,
      ...(leadId ? [{ leadId }] : []),
      ...(dealId ? [{ dealId }] : []),
      ...(type ? [{ type }] : []),
    ],
  };

  const { skip, take } = buildPagination(page, limit);
  const { items, total } = await activitiesRepository.list(where, skip, take);
  return { items, meta: buildMeta(page, limit, total) };
}

export async function createActivity(actor: AuthUser, input: CreateActivityInput) {
  if (input.leadId) await assertLeadAccess(actor, input.leadId, 'badRequest');
  if (input.dealId) await assertDealAccess(actor, input.dealId, 'badRequest');

  return activitiesRepository.create({
    type: input.type,
    content: input.content,
    leadId: input.leadId ?? null,
    dealId: input.dealId ?? null,
    authorId: actor.id,
  });
}

export async function deleteActivity(actor: AuthUser, id: string) {
  const activity = await activitiesRepository.findById(id);
  if (!activity) throw AppError.notFound('Activity not found');
  assertCanAccess(actor, activity.authorId);
  return activitiesRepository.remove(id);
}
