import { Prisma, TaskStatus } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import { AuthUser } from '../../middleware/authenticate';
import { AppError } from '../../utils/AppError';
import { assertCanAccess, assigneeScope, isAdmin } from '../../utils/ownership';
import { buildMeta, buildPagination } from '../../utils/pagination';
import { tasksRepository } from './tasks.repository';
import { CreateTaskInput, ListTasksQuery, UpdateTaskInput } from './tasks.schemas';

async function validateTaskRefs(
  actor: AuthUser,
  input: {
    assigneeId?: string;
    leadId?: string | null;
    contactId?: string | null;
    dealId?: string | null;
  },
) {
  if (input.assigneeId) {
    const user = await prisma.user.findUnique({
      where: { id: input.assigneeId },
      select: { id: true, isActive: true },
    });
    if (!user || !user.isActive) {
      throw AppError.badRequest('Assigned user does not exist or is inactive');
    }
  }

  if (input.leadId) {
    const lead = await prisma.lead.findFirst({
      where: { id: input.leadId, archivedAt: null },
      select: { id: true, ownerId: true },
    });
    if (!lead) throw AppError.badRequest('Selected lead does not exist');
    assertCanAccess(actor, lead.ownerId);
  }

  if (input.contactId) {
    const contact = await prisma.contact.findFirst({
      where: { id: input.contactId, archivedAt: null },
      select: { id: true },
    });
    if (!contact) throw AppError.badRequest('Selected contact does not exist');
  }

  if (input.dealId) {
    const deal = await prisma.deal.findFirst({
      where: { id: input.dealId, archivedAt: null },
      select: { id: true, ownerId: true },
    });
    if (!deal) throw AppError.badRequest('Selected deal does not exist');
    assertCanAccess(actor, deal.ownerId);
  }
}

function buildViewFilter(view: ListTasksQuery['view'], now: Date): Prisma.TaskWhereInput {
  switch (view) {
    case 'overdue':
      return { status: TaskStatus.PENDING, dueDate: { lt: now } };
    case 'upcoming':
      return { status: TaskStatus.PENDING, dueDate: { gte: now } };
    case 'completed':
      return { status: TaskStatus.COMPLETED };
    case 'cancelled':
      return { status: TaskStatus.CANCELLED };
    default:
      return {};
  }
}

function resolveCompletedAt(status: TaskStatus, existingCompletedAt?: Date | null): Date | null {
  if (status === TaskStatus.COMPLETED) {
    return existingCompletedAt ?? new Date();
  }
  return null;
}

export async function listTasks(actor: AuthUser, query: ListTasksQuery) {
  const { page, limit, search, status, view, assigneeId, leadId, contactId, dealId, sortBy, sortOrder } =
    query;
  const now = new Date();

  const where: Prisma.TaskWhereInput = {
    AND: [
      assigneeScope(actor),
      buildViewFilter(view, now),
      ...(status ? [{ status }] : []),
      ...(assigneeId ? [{ assigneeId }] : []),
      ...(leadId ? [{ leadId }] : []),
      ...(contactId ? [{ contactId }] : []),
      ...(dealId ? [{ dealId }] : []),
      ...(search
        ? [
            {
              OR: [
                { title: { contains: search, mode: 'insensitive' as const } },
                { description: { contains: search, mode: 'insensitive' as const } },
              ],
            },
          ]
        : []),
    ],
  };

  const { skip, take } = buildPagination(page, limit);
  const { items, total } = await tasksRepository.list(where, skip, take, { [sortBy]: sortOrder });
  return { items, meta: buildMeta(page, limit, total) };
}

export async function getTask(actor: AuthUser, id: string) {
  const task = await tasksRepository.findById(id);
  if (!task) throw AppError.notFound('Task not found');
  assertCanAccess(actor, task.assigneeId);
  return task;
}

export async function createTask(actor: AuthUser, input: CreateTaskInput) {
  if (!isAdmin(actor) && input.assigneeId !== undefined && input.assigneeId !== actor.id) {
    throw AppError.forbidden('Sales reps can only assign tasks to themselves');
  }

  const assigneeId = isAdmin(actor) ? (input.assigneeId ?? actor.id) : actor.id;
  await validateTaskRefs(actor, {
    assigneeId,
    leadId: input.leadId,
    contactId: input.contactId,
    dealId: input.dealId,
  });

  return tasksRepository.create({
    title: input.title,
    description: input.description ?? null,
    dueDate: input.dueDate,
    status: input.status,
    completedAt: resolveCompletedAt(input.status),
    assigneeId,
    leadId: input.leadId ?? null,
    contactId: input.contactId ?? null,
    dealId: input.dealId ?? null,
  });
}

export async function updateTask(actor: AuthUser, id: string, input: UpdateTaskInput) {
  const existing = await getTask(actor, id);

  if (input.assigneeId !== undefined && !isAdmin(actor) && input.assigneeId !== existing.assigneeId) {
    throw AppError.forbidden('Only admins can reassign tasks');
  }

  const nextLeadId = input.leadId !== undefined ? input.leadId : existing.leadId;
  const nextContactId = input.contactId !== undefined ? input.contactId : existing.contactId;
  const nextDealId = input.dealId !== undefined ? input.dealId : existing.dealId;
  if (!nextLeadId && !nextContactId && !nextDealId) {
    throw AppError.badRequest('A task must remain linked to at least one lead, contact, or deal');
  }

  await validateTaskRefs(actor, {
    assigneeId: input.assigneeId,
    leadId: input.leadId,
    contactId: input.contactId,
    dealId: input.dealId,
  });

  const completedAtUpdate =
    input.status !== undefined
      ? { completedAt: resolveCompletedAt(input.status, existing.completedAt) }
      : {};

  return tasksRepository.update(id, { ...input, ...completedAtUpdate });
}

export async function setTaskStatus(actor: AuthUser, id: string, status: TaskStatus) {
  const existing = await getTask(actor, id);
  return tasksRepository.update(id, {
    status,
    completedAt: resolveCompletedAt(status, existing.completedAt),
  });
}

export async function deleteTask(actor: AuthUser, id: string) {
  await getTask(actor, id);
  return tasksRepository.remove(id);
}
