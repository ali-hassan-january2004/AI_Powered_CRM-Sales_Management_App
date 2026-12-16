import { DealStage } from '@prisma/client';
import { z } from 'zod';
import { paginationSchema } from '../../utils/pagination';

const dateInputSchema = z
  .union([z.literal(''), z.string().trim().refine((v) => !Number.isNaN(Date.parse(v)), 'Invalid date')])
  .nullable()
  .optional()
  .transform((value) => {
    if (value === undefined) return undefined;
    if (value === null || value === '') return null;
    return new Date(value);
  });

const valueSchema = z.coerce
  .number()
  .finite('Value must be a valid number')
  .min(0, 'Deal value cannot be negative')
  .max(9999999999.99, 'Deal value exceeds maximum limit');

const titleSchema = z.string().trim().min(2, 'Title must be at least 2 characters').max(150);

export const dealStageSchema = z.nativeEnum(DealStage);

export const createDealSchema = z
  .object({
    title: titleSchema,
    value: valueSchema.default(0),
    expectedCloseDate: dateInputSchema,
    stage: z
      .enum([
        DealStage.NEW_OPPORTUNITY,
        DealStage.IN_DISCUSSION,
        DealStage.PROPOSAL,
        DealStage.NEGOTIATION,
      ])
      .default(DealStage.NEW_OPPORTUNITY),
    leadId: z.string().uuid('Invalid leadId'),
    companyId: z.string().uuid('Invalid companyId').nullable().optional(),
    contactId: z.string().uuid('Invalid contactId').nullable().optional(),
    ownerId: z.string().uuid('Invalid ownerId').optional(),
  })
  .strict()
  .refine((data) => Boolean(data.companyId) || Boolean(data.contactId), {
    message: 'A deal must be linked to at least one company or contact',
    path: ['companyId'],
  });

export const updateDealSchema = z
  .object({
    title: titleSchema.optional(),
    value: valueSchema.optional(),
    expectedCloseDate: dateInputSchema,
    stage: dealStageSchema.optional(),
    companyId: z.string().uuid('Invalid companyId').nullable().optional(),
    contactId: z.string().uuid('Invalid contactId').nullable().optional(),
    ownerId: z.string().uuid('Invalid ownerId').optional(),
  })
  .strict()
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: 'Provide at least one field to update',
  });

export const changeDealStageSchema = z
  .object({
    stage: dealStageSchema,
  })
  .strict();

export const listDealsQuerySchema = paginationSchema.extend({
  search: z.string().trim().max(100).optional(),
  stage: dealStageSchema.optional(),
  ownerId: z.string().uuid('Invalid ownerId').optional(),
  leadId: z.string().uuid('Invalid leadId').optional(),
  companyId: z.string().uuid('Invalid companyId').optional(),
  sortBy: z
    .enum(['createdAt', 'updatedAt', 'title', 'value', 'expectedCloseDate', 'stage'])
    .default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type CreateDealInput = z.infer<typeof createDealSchema>;
export type UpdateDealInput = z.infer<typeof updateDealSchema>;
export type ChangeDealStageInput = z.infer<typeof changeDealStageSchema>;
export type ListDealsQuery = z.infer<typeof listDealsQuerySchema>;
