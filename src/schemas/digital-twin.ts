import { z } from "zod";

export const DIGITAL_TWIN_GEMINI_SCHEMA = {
  type: "OBJECT",
  properties: {
    summary: { type: "STRING" },
    skills: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
    projects: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
  },
  required: ["summary", "skills", "projects"],
} as const;

export const digitalTwinAiResponseSchema = z.object({
  summary: z.string().trim().min(1),
  skills: z.array(z.string().trim().min(1)),
  projects: z.array(z.string().trim().min(1)),
});

export interface DigitalTwinData {
  summary: string;
  skills: string[];
  projects: string[];
  inputSignature?: string;
}
