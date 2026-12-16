import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { AuthUser } from '../../middleware/authenticate';
import { AppError } from '../../utils/AppError';
import { assertCanAccess, isAdmin, ownerScope } from '../../utils/ownership';
import { buildMeta, buildPagination } from '../../utils/pagination';
import { dealsRepository } from './deals.repository';
import { CreateDealInput, ListDealsQuery, UpdateDealInput } from './deals.schemas';
import { assertValidStageTransition, computeClosedAt } from './deals.stageRules';

async function validateDealRefs(input: {
  ownerId?: string;
  companyId?: string | null;
  contactId?: string | null;
}) {
  if (input.ownerId) {
    const owner = await prisma.user.findUnique({
      where: { id: input.ownerId },
      select: { id: true, isActive: true },
    });
    if (!owner || !owner.isActive) {
      throw AppError.badRequest('Assigned owner does not exist or is inactive');
    }
  }

  if (input.companyId) {
    const company = await prisma.company.findFirst({
      where: { id: input.companyId, archivedAt: null },
      select: { id: true },
    });
    if (!company) {
      throw AppError.badRequest('Selected company does not exist');
    }
  }

  if (input.contactId) {
    const contact = await prisma.contact.findFirst({
      where: { id: input.contactId, archivedAt: null },
      select: { id: true },
    });
    if (!contact) {
      throw AppError.badRequest('Selected contact does not exist');
    }
  }
}

export async function listDeals(actor: AuthUser, query: ListDealsQuery) {
  const { page, limit, search, stage, ownerId, leadId, companyId, sortBy, sortOrder } = query;

  const where: Prisma.DealWhereInput = {
    AND: [
      { archivedAt: null },
      ownerScope(actor),
      ...(stage ? [{ stage }] : []),
      ...(ownerId ? [{ ownerId }] : []),
      ...(leadId ? [{ leadId }] : []),
      ...(companyId ? [{ companyId }] : []),
      ...(search ? [{ title: { contains: search, mode: 'insensitive' as const } }] : []),
    ],
  };

  const { skip, take } = buildPagination(page, limit);
  const { items, total } = await dealsRepository.list(where, skip, take, { [sortBy]: sortOrder });
  return { items, meta: buildMeta(page, limit, total) };
}

export async function getDeal(actor: AuthUser, id: string) {
  const deal = await dealsRepository.findDetailById(id);
  if (!deal) throw AppError.notFound('Deal not found');
  assertCanAccess(actor, deal.ownerId);
  return deal;
}

export async function createDeal(actor: AuthUser, input: CreateDealInput) {
  if (!isAdmin(actor) && input.ownerId !== undefined && input.ownerId !== actor.id) {
    throw AppError.forbidden('Sales reps can only assign new deals to themselves');
  }

  const lead = await prisma.lead.findFirst({
    where: { id: input.leadId, archivedAt: null },
    select: { id: true, ownerId: true },
  });
  if (!lead) {
    throw AppError.badRequest('Selected lead does not exist');
  }
  assertCanAccess(actor, lead.ownerId);

  const ownerId = isAdmin(actor) ? (input.ownerId ?? actor.id) : actor.id;
  await validateDealRefs({
    ownerId,
    companyId: input.companyId,
    contactId: input.contactId,
  });

  return dealsRepository.createWithHistory(
    {
      title: input.title,
      value: input.value,
      expectedCloseDate: input.expectedCloseDate ?? null,
      stage: input.stage,
      closedAt: computeClosedAt(input.stage),
      leadId: input.leadId,
      companyId: input.companyId ?? null,
      contactId: input.contactId ?? null,
      ownerId,
    },
    actor.id,
  );
}

export async function updateDeal(actor: AuthUser, id: string, input: UpdateDealInput) {
  const existing = await dealsRepository.findActiveById(id);
  if (!existing) throw AppError.notFound('Deal not found');
  assertCanAccess(actor, existing.ownerId);

  if (input.ownerId !== undefined && !isAdmin(actor) && input.ownerId !== existing.ownerId) {
    throw AppError.forbidden('Only admins can reassign deals');
  }

  const nextCompanyId = input.companyId !== undefined ? input.companyId : existing.companyId;
  const nextContactId = input.contactId !== undefined ? input.contactId : existing.contactId;
  if (!nextCompanyId && !nextContactId) {
    throw AppError.badRequest('A deal must remain linked to at least one company or contact');
  }

  await validateDealRefs({
    ownerId: input.ownerId,
    companyId: input.companyId,
    contactId: input.contactId,
  });

  const stageChanged = input.stage !== undefined && input.stage !== existing.stage;
  let stageChange:
    | { fromStage: typeof existing.stage; toStage: NonNullable<typeof input.stage>; changedById: string }
    | undefined;
  let closedAtUpdate: { closedAt: Date | null } | undefined;

  if (stageChanged && input.stage) {
    assertValidStageTransition(existing.stage, input.stage);
    stageChange = {
      fromStage: existing.stage,
      toStage: input.stage,
      changedById: actor.id,
    };
    closedAtUpdate = { closedAt: computeClosedAt(input.stage) };
  }

  return dealsRepository.updateWithStageHistory(
    id,
    { ...input, ...closedAtUpdate },
    stageChange,
  );
}

export async function changeDealStage(
  actor: AuthUser,
  id: string,
  stage: NonNullable<UpdateDealInput['stage']>,
) {
  const existing = await dealsRepository.findActiveById(id);
  if (!existing) throw AppError.notFound('Deal not found');
  assertCanAccess(actor, existing.ownerId);

  assertValidStageTransition(existing.stage, stage);

  return dealsRepository.updateWithStageHistory(
    id,
    { stage, closedAt: computeClosedAt(stage) },
    { fromStage: existing.stage, toStage: stage, changedById: actor.id },
  );
}

export async function archiveDeal(actor: AuthUser, id: string) {
  const existing = await dealsRepository.findActiveById(id);
  if (!existing) throw AppError.notFound('Deal not found');
  assertCanAccess(actor, existing.ownerId);
  return dealsRepository.archive(id, new Date());
}
