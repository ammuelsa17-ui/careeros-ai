import { z } from 'zod';

export const DIGITAL_TWIN_SCHEMA = z.object({
  avatarUrl: z.string().url(),
  summary: z.string(),
  skills: z.array(z.string()),
  projects: z.array(z.string()),
  modelUsed: z.string()
});
