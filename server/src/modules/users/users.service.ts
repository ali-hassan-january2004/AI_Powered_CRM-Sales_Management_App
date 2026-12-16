import { Prisma, Role } from '@prisma/client';
import { AuthUser } from '../../middleware/authenticate';
import { AppError } from '../../utils/AppError';
import { buildMeta, buildPagination } from '../../utils/pagination';
import { hashPassword } from '../../utils/password';
import { CreateUserInput, ListUsersQuery, UpdateUserInput } from './users.schemas';
import { usersRepository } from './users.repository';

export async function listUsers(query: ListUsersQuery) {
  const { page, limit, search, role, isActive } = query;

  const where: Prisma.UserWhereInput = {
    ...(role ? { role } : {}),
    ...(isActive !== undefined ? { isActive } : {}),
    ...(search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const { skip, take } = buildPagination(page, limit);
  const { items, total } = await usersRepository.list(where, skip, take);
  return { items, meta: buildMeta(page, limit, total) };
}

export async function getUser(id: string) {
  const user = await usersRepository.findPublicById(id);
  if (!user) throw AppError.notFound('User not found');
  return user;
}

export async function createUser(input: CreateUserInput) {
  if (await usersRepository.findByEmail(input.email)) {
    throw AppError.conflict('A user with this email already exists');
  }
  return usersRepository.create({
    name: input.name,
    email: input.email,
    passwordHash: await hashPassword(input.password),
    role: Role.SALES_REP,
  });
}

export async function updateUser(id: string, input: UpdateUserInput) {
  await getUser(id);

  if (input.email) {
    const existing = await usersRepository.findByEmail(input.email);
    if (existing && existing.id !== id) {
      throw AppError.conflict('A user with this email already exists');
    }
  }
  return usersRepository.update(id, input);
}

export async function setUserStatus(actor: AuthUser, id: string, isActive: boolean) {
  if (actor.id === id && !isActive) {
    throw AppError.badRequest('You cannot deactivate your own account');
  }
  await getUser(id);
  return usersRepository.update(id, { isActive });
}
