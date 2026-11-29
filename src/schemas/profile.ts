import { z } from "zod";

export const EDUCATION_OPTIONS = [
  "High School",
  "Associate Degree",
  "Bachelor's Degree",
  "Master's Degree",
  "PhD / Doctoral",
  "Bootcamp / Self-Taught",
] as const;

export const ACADEMIC_YEAR_OPTIONS = [
  "1st Year / Freshman",
  "2nd Year / Sophomore",
  "3rd Year / Junior",
  "4th Year / Senior",
  "Graduate Student",
  "Recent Graduate",
] as const;

export const TARGET_TIMELINE_OPTIONS = [
  "Within 3 months",
  "3–6 months",
  "6–12 months",
  "1–2 years",
  "Exploring flexibly",
] as const;

export const UNDECIDED_CAREER_VALUE = "Undecided / Exploring";

export const onboardingStep1Schema = z.object({
  education: z.string().trim().min(1, "Please select your education level."),
  academicYear: z.string().trim().min(1, "Please select your academic year."),
});

export const onboardingStep2Schema = z.object({
  skills: z
    .array(z.string().trim().min(1))
    .min(1, "Add at least one current skill.")
    .max(20, "Keep skills to 20 or fewer."),
  interests: z
    .array(z.string().trim().min(1))
    .min(1, "Add at least one career interest.")
    .max(20, "Keep interests to 20 or fewer."),
});

export const onboardingStep3Schema = z.object({
  targetCareer: z
    .string()
    .trim()
    .min(1, "Please enter a target career or choose Undecided."),
  weeklyLearningHours: z.coerce
    .number()
    .int("Weekly hours must be a whole number.")
    .min(1, "Commit at least 1 hour per week.")
    .max(80, "Weekly hours cannot exceed 80."),
  targetTimeline: z
    .string()
    .trim()
    .min(1, "Please select your target timeline."),
});

export const studentProfileSchema = onboardingStep1Schema
  .merge(onboardingStep2Schema)
  .merge(onboardingStep3Schema);

export type StudentProfileInput = z.infer<typeof studentProfileSchema>;
