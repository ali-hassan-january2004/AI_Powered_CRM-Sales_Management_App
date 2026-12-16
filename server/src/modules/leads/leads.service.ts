import { LeadStatus, Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../lib/prisma';
import { AuthUser } from '../../middleware/authenticate';
import { AppError } from '../../utils/AppError';
import { assertCanAccess, isAdmin, ownerScope } from '../../utils/ownership';
import { buildMeta, buildPagination } from '../../utils/pagination';
import { ensureQualifiedLeadFollowup } from '../automation/qualifiedLead.automation';
import {
  buildLeadEmailDraftPrompts,
  buildLeadSummaryPrompts,
  type LeadAiFacts,
} from '../ai/ai.prompts';
import { generateAiText } from '../ai/ai.provider';
import { CreateLeadInput, ListLeadsQuery, UpdateLeadInput } from './leads.schemas';
import { leadsRepository } from './leads.repository';
import { leadSelect, LeadRecord } from './leads.types';

const leadEmailDraftSchema = z
  .object({
    subject: z.string().trim().min(1),
    body: z.string().trim().min(1),
  })
  .strict();

function getLeadAiFacts(lead: LeadRecord): LeadAiFacts {
  return {
    name: lead.name,
    status: lead.status,
    source: lead.source,
    priority: lead.priority,
    notes: lead.notes,
    company: lead.company ? { name: lead.company.name, industry: lead.company.industry } : null,
  };
}

async function validateLeadRelations(input: {
  ownerId?: string | null;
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

export async function listLeads(actor: AuthUser, query: ListLeadsQuery) {
  const { page, limit, search, status, source, priority, ownerId, sortBy, sortOrder } = query;

  const ownerFilter: Prisma.LeadWhereInput =
    ownerId === undefined
      ? {}
      : ownerId === 'unassigned'
        ? { ownerId: null }
        : { ownerId };

  const where: Prisma.LeadWhereInput = {
    AND: [
      { archivedAt: null },
      ownerScope(actor),
      ownerFilter,
      ...(status ? [{ status }] : []),
      ...(source ? [{ source }] : []),
      ...(priority ? [{ priority }] : []),
      ...(search
        ? [
            {
              OR: [
                { name: { contains: search, mode: 'insensitive' as const } },
                { email: { contains: search, mode: 'insensitive' as const } },
                { phone: { contains: search, mode: 'insensitive' as const } },
              ],
            },
          ]
        : []),
    ],
  };

  const { skip, take } = buildPagination(page, limit);
  const { items, total } = await leadsRepository.list(where, skip, take, { [sortBy]: sortOrder });
  return { items, meta: buildMeta(page, limit, total) };
}

export async function getLead(actor: AuthUser, id: string) {
  const lead = await leadsRepository.findActiveById(id);
  if (!lead) throw AppError.notFound('Lead not found');
  assertCanAccess(actor, lead.ownerId);
  return lead;
}

export async function generateLeadSummary(actor: AuthUser, id: string) {
  const lead = await getLead(actor, id);
  return generateAiText(buildLeadSummaryPrompts(getLeadAiFacts(lead)));
}

export async function generateLeadEmailDraft(actor: AuthUser, id: string) {
  const lead = await getLead(actor, id);
  const content = await generateAiText({
    ...buildLeadEmailDraftPrompts(getLeadAiFacts(lead)),
    responseFormat: 'json_object',
  });

  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new AppError(502, 'AI provider returned an invalid email draft', 'AI_INVALID_RESPONSE');
  }

  const result = leadEmailDraftSchema.safeParse(parsed);
  if (!result.success) {
    throw new AppError(502, 'AI provider returned an invalid email draft', 'AI_INVALID_RESPONSE');
  }
  return result.data;
}

export async function createLead(actor: AuthUser, input: CreateLeadInput) {
  if (!isAdmin(actor) && input.ownerId !== undefined && input.ownerId !== actor.id) {
    throw AppError.forbidden('Sales reps can only assign new leads to themselves');
  }

  const ownerId = isAdmin(actor) ? (input.ownerId ?? null) : actor.id;
  await validateLeadRelations({
    ownerId,
    companyId: input.companyId,
    contactId: input.contactId,
  });

  const data = {
    name: input.name,
    email: input.email,
    phone: input.phone ?? null,
    source: input.source,
    status: input.status,
    priority: input.priority,
    notes: input.notes ?? null,
    companyId: input.companyId ?? null,
    contactId: input.contactId ?? null,
    ownerId,
    createdById: actor.id,
  };

  if (input.status === LeadStatus.QUALIFIED) {
    return prisma.$transaction(async (tx) => {
      const lead = await tx.lead.create({ data, select: leadSelect });
      await ensureQualifiedLeadFollowup(lead, actor.id, tx);
      return lead;
    });
  }

  return leadsRepository.create(data);
}

export async function updateLead(actor: AuthUser, id: string, input: UpdateLeadInput) {
  const existing = await getLead(actor, id);

  if (input.ownerId !== undefined && !isAdmin(actor) && input.ownerId !== existing.ownerId) {
    throw AppError.forbidden('Only admins can reassign leads');
  }

  await validateLeadRelations({
    ownerId: input.ownerId,
    companyId: input.companyId,
    contactId: input.contactId,
  });

  if (input.status === LeadStatus.QUALIFIED && existing.status !== LeadStatus.QUALIFIED) {
    return prisma.$transaction(async (tx) => {
      const lead = await tx.lead.update({ where: { id }, data: input, select: leadSelect });
      await ensureQualifiedLeadFollowup(lead, actor.id, tx);
      return lead;
    });
  }

  return leadsRepository.update(id, input);
}

export async function archiveLead(actor: AuthUser, id: string) {
  await getLead(actor, id);
  return leadsRepository.archive(id, new Date());
}
