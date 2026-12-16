import { z } from 'zod';
import { paginationSchema } from '../../utils/pagination';

const emptyToNull = (value: string | null | undefined) => {
  if (value === undefined) return undefined;
  return value === null || value === '' ? null : value;
};

const nameSchema = z.string().trim().min(2, 'Contact name must be at least 2 characters').max(100);
const emailSchema = z
  .union([
    z.literal(''),
    z.string().trim().toLowerCase().email('Enter a valid email address').max(254),
  ])
  .nullable()
  .optional()
  .transform(emptyToNull);

const phoneSchema = z
  .string()
  .trim()
  .max(30)
  .nullable()
  .optional()
  .transform(emptyToNull);

const companyIdSchema = z.string().uuid('Invalid companyId').nullable().optional();

export const createContactSchema = z
  .object({
    name: nameSchema,
    email: emailSchema,
    phone: phoneSchema,
    companyId: companyIdSchema,
  })
  .strict();

export const updateContactSchema = z
  .object({
    name: nameSchema.optional(),
    email: emailSchema,
    phone: phoneSchema,
    companyId: companyIdSchema,
  })
  .strict()
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'Provide at least one field to update',
  });

export const listContactsQuerySchema = paginationSchema.extend({
  search: z.string().trim().max(100).optional(),
  companyId: z.string().uuid('Invalid companyId').optional(),
  sortBy: z.enum(['name', 'createdAt', 'updatedAt']).default('name'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
});

export type CreateContactInput = z.infer<typeof createContactSchema>;
export type UpdateContactInput = z.infer<typeof updateContactSchema>;
export type ListContactsQuery = z.infer<typeof listContactsQuerySchema>;
