import { Prisma } from '@prisma/client';
import { AuthUser } from '../../middleware/authenticate';
import { AppError } from '../../utils/AppError';
import { assertCanAccess, ownerScope } from '../../utils/ownership';
import { buildMeta, buildPagination } from '../../utils/pagination';
import {
  CreateCompanyInput,
  ListCompaniesQuery,
  UpdateCompanyInput,
} from './companies.schemas';
import { companiesRepository } from './companies.repository';

export async function listCompanies(query: ListCompaniesQuery) {
  const { page, limit, search, sortBy, sortOrder } = query;

  const where: Prisma.CompanyWhereInput = {
    archivedAt: null,
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { industry: { contains: search, mode: 'insensitive' } },
            { website: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const { skip, take } = buildPagination(page, limit);
  const { items, total } = await companiesRepository.list(where, skip, take, {
    [sortBy]: sortOrder,
  });
  return { items, meta: buildMeta(page, limit, total) };
}

export async function getCompany(actor: AuthUser, id: string) {
  const scope = ownerScope(actor);
  const company = await companiesRepository.findDetailById(id, scope, scope);
  if (!company) throw AppError.notFound('Company not found');
  return company;
}

export async function createCompany(actor: AuthUser, input: CreateCompanyInput) {
  return companiesRepository.create({
    name: input.name,
    website: input.website ?? null,
    industry: input.industry ?? null,
    createdById: actor.id,
  });
}

export async function updateCompany(actor: AuthUser, id: string, input: UpdateCompanyInput) {
  const existing = await companiesRepository.findActiveById(id);
  if (!existing) throw AppError.notFound('Company not found');
  assertCanAccess(actor, existing.createdById);
  return companiesRepository.update(id, input);
}

export async function archiveCompany(actor: AuthUser, id: string) {
  const existing = await companiesRepository.findActiveById(id);
  if (!existing) throw AppError.notFound('Company not found');
  assertCanAccess(actor, existing.createdById);
  return companiesRepository.archive(id, new Date());
}
