import { ActivityType } from '@prisma/client';
import { z } from 'zod';
import { paginationSchema } from '../../utils/pagination';

export const activityTypeSchema = z.nativeEnum(ActivityType);

export const createActivitySchema = z
  .object({
    type: activityTypeSchema.default(ActivityType.NOTE),
    content: z.string().trim().min(1, 'Note content is required').max(5000),
    leadId: z.string().uuid('Invalid leadId').nullable().optional(),
    dealId: z.string().uuid('Invalid dealId').nullable().optional(),
  })
  .strict()
  .refine((d) => Boolean(d.leadId) || Boolean(d.dealId), {
    message: 'An activity must be linked to a lead or a deal',
    path: ['leadId'],
  });

export const listActivitiesQuerySchema = paginationSchema.extend({
  leadId: z.string().uuid('Invalid leadId').optional(),
  dealId: z.string().uuid('Invalid dealId').optional(),
  type: activityTypeSchema.optional(),
});

export type CreateActivityInput = z.infer<typeof createActivitySchema>;
export type ListActivitiesQuery = z.infer<typeof listActivitiesQuerySchema>;
