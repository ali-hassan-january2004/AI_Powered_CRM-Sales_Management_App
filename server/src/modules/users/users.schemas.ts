import { z } from 'zod';
import { paginationSchema } from '../../utils/pagination';

const nameSchema = z.string().trim().min(2, 'Name must be at least 2 characters').max(100);
const emailSchema = z.string().trim().toLowerCase().email('Enter a valid email address').max(254);
const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a number');

export const createUserSchema = z
  .object({ name: nameSchema, email: emailSchema, password: passwordSchema })
  .strict();

export const updateUserSchema = z
  .object({ name: nameSchema.optional(), email: emailSchema.optional() })
  .strict()
  .refine((data) => data.name !== undefined || data.email !== undefined, {
    message: 'Provide at least one field to update',
  });

export const updateStatusSchema = z.object({ isActive: z.boolean() }).strict();

export const listUsersQuerySchema = paginationSchema.extend({
  search: z.string().trim().max(100).optional(),
  role: z.enum(['ADMIN', 'SALES_REP']).optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;
export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
