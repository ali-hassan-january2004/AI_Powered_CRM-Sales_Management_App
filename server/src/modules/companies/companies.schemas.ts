import { z } from 'zod';
import { paginationSchema } from '../../utils/pagination';

const emptyToNull = (value: string | null | undefined) => {
  if (value === undefined) return undefined;
  return value === null || value === '' ? null : value;
};

const nameSchema = z.string().trim().min(2, 'Company name must be at least 2 characters').max(120);
const websiteSchema = z
  .union([
    z.literal(''),
    z.string().trim().url('Enter a valid URL (e.g. https://example.com)').max(255),
  ])
  .nullable()
  .optional()
  .transform(emptyToNull);

const industrySchema = z
  .string()
  .trim()
  .max(100)
  .nullable()
  .optional()
  .transform(emptyToNull);

export const createCompanySchema = z
  .object({
    name: nameSchema,
    website: websiteSchema,
    industry: industrySchema,
  })
  .strict();

export const updateCompanySchema = z
  .object({
    name: nameSchema.optional(),
    website: websiteSchema,
    industry: industrySchema,
  })
  .strict()
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'Provide at least one field to update',
  });

export const listCompaniesQuerySchema = paginationSchema.extend({
  search: z.string().trim().max(100).optional(),
  sortBy: z.enum(['name', 'createdAt', 'updatedAt']).default('name'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
});

export type CreateCompanyInput = z.infer<typeof createCompanySchema>;
export type UpdateCompanyInput = z.infer<typeof updateCompanySchema>;
export type ListCompaniesQuery = z.infer<typeof listCompaniesQuerySchema>;
