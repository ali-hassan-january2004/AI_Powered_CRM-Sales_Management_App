import { LeadSource, LeadStatus, Priority } from '@prisma/client';
import { z } from 'zod';
import { paginationSchema } from '../../utils/pagination';

const emptyToNull = (value: string | null | undefined) => {
  if (value === undefined) return undefined;
  return value === null || value === '' ? null : value;
};

const optionalNullableText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform(emptyToNull);

const optionalNullableUuid = (label: string) =>
  z.string().uuid(`Invalid ${label}`).nullable().optional();

const nameSchema = z.string().trim().min(2, 'Name must be at least 2 characters').max(100);
const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address').max(254);

export const leadStatusSchema = z.nativeEnum(LeadStatus);
export const leadSourceSchema = z.nativeEnum(LeadSource);
export const prioritySchema = z.nativeEnum(Priority);

export const createLeadSchema = z
  .object({
    name: nameSchema,
    email: emailSchema,
    phone: optionalNullableText(30),
    source: leadSourceSchema.default(LeadSource.OTHER),
    status: leadStatusSchema.default(LeadStatus.NEW),
    priority: prioritySchema.default(Priority.MEDIUM),
    notes: optionalNullableText(5000),
    companyId: optionalNullableUuid('companyId'),
    contactId: optionalNullableUuid('contactId'),
    ownerId: optionalNullableUuid('ownerId'),
  })
  .strict();

export const updateLeadSchema = z
  .object({
    name: nameSchema.optional(),
    email: emailSchema.optional(),
    phone: optionalNullableText(30),
    source: leadSourceSchema.optional(),
    status: leadStatusSchema.optional(),
    priority: prioritySchema.optional(),
    notes: optionalNullableText(5000),
    companyId: optionalNullableUuid('companyId'),
    contactId: optionalNullableUuid('contactId'),
    ownerId: optionalNullableUuid('ownerId'),
  })
  .strict()
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'Provide at least one field to update',
  });

export const listLeadsQuerySchema = paginationSchema.extend({
  search: z.string().trim().max(100).optional(),
  status: leadStatusSchema.optional(),
  source: leadSourceSchema.optional(),
  priority: prioritySchema.optional(),
  ownerId: z
    .union([z.literal('unassigned'), z.string().uuid('Invalid ownerId')])
    .optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'name', 'status', 'priority']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type CreateLeadInput = z.infer<typeof createLeadSchema>;
export type UpdateLeadInput = z.infer<typeof updateLeadSchema>;
export type ListLeadsQuery = z.infer<typeof listLeadsQuerySchema>;
