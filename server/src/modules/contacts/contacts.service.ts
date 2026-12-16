import { Prisma } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { AuthUser } from '../../middleware/authenticate';
import { AppError } from '../../utils/AppError';
import { assertCanAccess, ownerScope } from '../../utils/ownership';
import { buildMeta, buildPagination } from '../../utils/pagination';
import {
  CreateContactInput,
  ListContactsQuery,
  UpdateContactInput,
} from './contacts.schemas';
import { contactsRepository } from './contacts.repository';

async function validateCompanyRef(companyId?: string | null) {
  if (!companyId) return;
  const company = await prisma.company.findFirst({
    where: { id: companyId, archivedAt: null },
    select: { id: true },
  });
  if (!company) {
    throw AppError.badRequest('Selected company does not exist');
  }
}

export async function listContacts(query: ListContactsQuery) {
  const { page, limit, search, companyId, sortBy, sortOrder } = query;

  const where: Prisma.ContactWhereInput = {
    archivedAt: null,
    ...(companyId ? { companyId } : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
            { phone: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const { skip, take } = buildPagination(page, limit);
  const { items, total } = await contactsRepository.list(where, skip, take, {
    [sortBy]: sortOrder,
  });
  return { items, meta: buildMeta(page, limit, total) };
}

export async function getContact(actor: AuthUser, id: string) {
  const scope = ownerScope(actor);
  const contact = await contactsRepository.findDetailById(id, scope, scope);
  if (!contact) throw AppError.notFound('Contact not found');
  return contact;
}

export async function createContact(actor: AuthUser, input: CreateContactInput) {
  await validateCompanyRef(input.companyId);

  if (input.email) {
    const existing = await contactsRepository.findByEmail(input.email);
    if (existing) {
      throw AppError.conflict('A contact with this email already exists');
    }
  }

  return contactsRepository.create({
    name: input.name,
    email: input.email ?? null,
    phone: input.phone ?? null,
    companyId: input.companyId ?? null,
    createdById: actor.id,
  });
}

export async function updateContact(actor: AuthUser, id: string, input: UpdateContactInput) {
  const existing = await contactsRepository.findActiveById(id);
  if (!existing) throw AppError.notFound('Contact not found');
  assertCanAccess(actor, existing.createdById);

  await validateCompanyRef(input.companyId);

  if (input.email) {
    const byEmail = await contactsRepository.findByEmail(input.email);
    if (byEmail && byEmail.id !== id) {
      throw AppError.conflict('A contact with this email already exists');
    }
  }

  return contactsRepository.update(id, input);
}

export async function archiveContact(actor: AuthUser, id: string) {
  const existing = await contactsRepository.findActiveById(id);
  if (!existing) throw AppError.notFound('Contact not found');
  assertCanAccess(actor, existing.createdById);
  return contactsRepository.archive(id, new Date());
}
