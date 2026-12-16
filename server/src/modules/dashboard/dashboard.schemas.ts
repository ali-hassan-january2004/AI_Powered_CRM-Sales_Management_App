import { z } from 'zod';

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function parseDateBoundary(raw: string, boundary: 'start' | 'end'): Date {
  if (DATE_ONLY_REGEX.test(raw)) {
    return new Date(`${raw}${boundary === 'start' ? 'T00:00:00.000Z' : 'T23:59:59.999Z'}`);
  }
  return new Date(raw);
}

function isValidDateValue(raw: string): boolean {
  if (!DATE_ONLY_REGEX.test(raw)) {
    return !Number.isNaN(Date.parse(raw));
  }

  const date = new Date(`${raw}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === raw;
}

const dateParamSchema = z
  .string()
  .trim()
  .refine(isValidDateValue, 'Enter a valid date')
  .optional();

export const dashboardQuerySchema = z
  .object({
    from: dateParamSchema,
    to: dateParamSchema,
  })
  .strict()
  .transform((data) => ({
    fromRaw: data.from ?? null,
    toRaw: data.to ?? null,
    from: data.from ? parseDateBoundary(data.from, 'start') : undefined,
    to: data.to ? parseDateBoundary(data.to, 'end') : undefined,
  }))
  .refine((data) => !(data.from && data.to && data.from > data.to), {
    message: '"from" date must be before or equal to "to" date',
    path: ['from'],
  });

export type DashboardQuery = z.infer<typeof dashboardQuerySchema>;
