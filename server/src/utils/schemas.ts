import { z } from 'zod';

/** Rejects malformed ids with a 400 before they reach the database. */
export const idParamSchema = z.object({ id: z.string().uuid('Invalid id') });
