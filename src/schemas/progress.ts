import { z } from 'zod';

export const PROGRESS_SCHEMA = z.object({
  summary: z.string(),
  milestonesCompleted: z.array(z.string()),
  nextSteps: z.array(z.string()),
  modelUsed: z.string()
});
