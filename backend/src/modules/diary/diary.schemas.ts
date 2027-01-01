import { z } from 'zod';
import { isValidDateString, isNotFuture } from '../../shared/utils/datetime.js';

const eatenAt = z.coerce.date().refine(isNotFuture, 'eatenAt cannot be in the future');

export const createDiaryEntrySchema = z.object({
  mealId: z.string().uuid('A valid mealId is required'),
  eatenAt: eatenAt.optional(),
});

/**
 * Update: `mealId` re-points the entry (re-snapshotting the meal); `eatenAt`
 * moves it. At least one is required. Matches the frontend's PUT /diary/:id
 * which always sends mealId and optionally eatenAt.
 */
export const updateDiaryEntrySchema = z
  .object({
    mealId: z.string().uuid().optional(),
    eatenAt: eatenAt.optional(),
  })
  .refine((v) => v.mealId !== undefined || v.eatenAt !== undefined, 'Nothing to update');

export const diaryDateQuerySchema = z.object({
  date: z
    .string()
    .refine(isValidDateString, 'date must be YYYY-MM-DD')
    .optional(),
});

export const diaryHistoryQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(50),
});

export type CreateDiaryEntryInput = z.infer<typeof createDiaryEntrySchema>;
export type UpdateDiaryEntryInput = z.infer<typeof updateDiaryEntrySchema>;
