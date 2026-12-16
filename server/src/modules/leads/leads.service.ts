import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { AuthUser } from '../../middleware/authenticate';
import { AppError } from '../../utils/AppError';
import { assertCanAccess, isAdmin, ownerScope } from '../../utils/ownership';
import { buildMeta, buildPagination } from '../../utils/pagination';
import { buildLeadSummaryPrompts } from '../ai/ai.prompts';
import { generateAiText } from '../ai/ai.provider';
import { CreateLeadInput, ListLeadsQuery, UpdateLeadInput } from './leads.schemas';
import { leadsRepository } from './leads.repository';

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
  const prompts = buildLeadSummaryPrompts({
    name: lead.name,
    status: lead.status,
    source: lead.source,
    priority: lead.priority,
    notes: lead.notes,
    company: lead.company
      ? { name: lead.company.name, industry: lead.company.industry }
      : null,
  });
  return generateAiText(prompts);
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

  return leadsRepository.create({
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
  });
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

  return leadsRepository.update(id, input);
}

export async function archiveLead(actor: AuthUser, id: string) {
  await getLead(actor, id);
  return leadsRepository.archive(id, new Date());
}
