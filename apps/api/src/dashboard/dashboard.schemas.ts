import { z } from 'zod';

const timeZone = z
  .string()
  .max(100)
  .refine((value) => {
    try {
      new Intl.DateTimeFormat('en', { timeZone: value });
      return true;
    } catch {
      return false;
    }
  }, 'Invalid time zone')
  .optional();

export const summarySchema = z
  .strictObject({
    from: z.iso.datetime({ offset: true }),
    to: z.iso.datetime({ offset: true }),
    timeZone,
  })
  .refine((query) => Date.parse(query.from) < Date.parse(query.to), {
    message: 'from must be earlier than to',
    path: ['to'],
  });

export type SummaryQuery = z.infer<typeof summarySchema>;

export const monthlyEarningsSchema = z.strictObject({
  timeZone,
  year: z.coerce.number().int().min(1).max(9999).optional(),
});
export type MonthlyEarningsQuery = z.infer<typeof monthlyEarningsSchema>;
