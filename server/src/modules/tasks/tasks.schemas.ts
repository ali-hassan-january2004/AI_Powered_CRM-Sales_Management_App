import { TaskStatus } from '@prisma/client';
import { z } from 'zod';
import { paginationSchema } from '../../utils/pagination';

const emptyToNull = (value: string | null | undefined) => {
  if (value === undefined) return undefined;
  return value === null || value === '' ? null : value;
};

const titleSchema = z.string().trim().min(2, 'Title must be at least 2 characters').max(150);
const descriptionSchema = z
  .string()
  .trim()
  .max(2000)
  .nullable()
  .optional()
  .transform(emptyToNull);

const dueDateSchema = z
  .string()
  .trim()
  .refine((v) => !Number.isNaN(Date.parse(v)), 'Enter a valid due date')
  .transform((v) => new Date(v));

export const taskStatusSchema = z.nativeEnum(TaskStatus);

export const createTaskSchema = z
  .object({
    title: titleSchema,
    description: descriptionSchema,
    dueDate: dueDateSchema,
    status: taskStatusSchema.default(TaskStatus.PENDING),
    assigneeId: z.string().uuid('Invalid assigneeId').optional(),
    leadId: z.string().uuid('Invalid leadId').nullable().optional(),
    contactId: z.string().uuid('Invalid contactId').nullable().optional(),
    dealId: z.string().uuid('Invalid dealId').nullable().optional(),
  })
  .strict()
  .refine((d) => Boolean(d.leadId) || Boolean(d.contactId) || Boolean(d.dealId), {
    message: 'A task must be linked to at least one lead, contact, or deal',
    path: ['leadId'],
  });

export const updateTaskSchema = z
  .object({
    title: titleSchema.optional(),
    description: descriptionSchema,
    dueDate: dueDateSchema.optional(),
    status: taskStatusSchema.optional(),
    assigneeId: z.string().uuid('Invalid assigneeId').optional(),
    leadId: z.string().uuid('Invalid leadId').nullable().optional(),
    contactId: z.string().uuid('Invalid contactId').nullable().optional(),
    dealId: z.string().uuid('Invalid dealId').nullable().optional(),
  })
  .strict()
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'Provide at least one field to update',
  });

export const updateTaskStatusSchema = z
  .object({
    status: taskStatusSchema,
  })
  .strict();

export const listTasksQuerySchema = paginationSchema.extend({
  search: z.string().trim().max(100).optional(),
  status: taskStatusSchema.optional(),
  view: z.enum(['all', 'overdue', 'upcoming', 'completed', 'cancelled']).default('all'),
  assigneeId: z.string().uuid('Invalid assigneeId').optional(),
  leadId: z.string().uuid('Invalid leadId').optional(),
  contactId: z.string().uuid('Invalid contactId').optional(),
  dealId: z.string().uuid('Invalid dealId').optional(),
  sortBy: z.enum(['dueDate', 'createdAt', 'status']).default('dueDate'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type UpdateTaskStatusInput = z.infer<typeof updateTaskStatusSchema>;
export type ListTasksQuery = z.infer<typeof listTasksQuerySchema>;
