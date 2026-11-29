import { z } from 'zod';

export const INTERVIEW_SCHEMA = z.object({
  title: z.string(),
  questions: z.array(z.string()),
  modelUsed: z.string()
});
