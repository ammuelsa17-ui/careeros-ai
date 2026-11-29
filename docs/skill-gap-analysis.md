# Stage 6: AI-Powered Skill Gap Analysis

## 1. Deterministic Gap Classification Rules

Implemented in [src/lib/skill-gap-engine.ts](../src/lib/skill-gap-engine.ts), `computeDeterministicSkillGaps()` compares the target career's `coreSkills` (required target `80%`, weight `2`) and `secondarySkills` (required target `65%`, weight `1`) against the student's latest `skill_assessments` record for that career:

- **Proficient** (`score >= 80%`): `priority = "none"`, `gapPoints = 0`.
- **Developing** (`50% <= score <= 79%`): `priority = "medium"` (core) or `"low"` (secondary).
- **Missing** (`score < 50%`): `priority = "high"` (core) or `"medium"` (secondary).
- **Unassessed** (`0` questions answered for that skill): `priority = "verify"`. **Unassessed skills are never treated as proven weaknesses** and are excluded from the `demonstratedReadinessPct` denominator.

### Demonstrated Readiness Formula
`demonstratedReadinessPct = round(sum(assessedScore * tierWeight) / sum(tierWeight))` across assessed skills only (`0` if no skills have been assessed).

## 2. Gemini AI Explanations, Caching & Invalidation

- **AI Service:** [src/services/ai/gemini-skill-gap.ts](../src/services/ai/gemini-skill-gap.ts) calls `gemini-3.5-flash-lite` (with automatic fallback to `gemini-3.8-flash` on `503`), returning Zod-validated (`src/schemas/skill-gap.ts`) `summary` and per-skill `{ skill, importance, improvementStrategy }`.
- **Cache Invalidation:** `computeGapInputSignature()` ([src/services/db/skill-gaps.ts](../src/services/db/skill-gaps.ts)) computes a SHA-256 hash over `careerId`, `profile.skills`, `weeklyLearningHours`, `targetTimeline`, and the latest matching assessment's `id`, `createdAt`, and `overallScore`. Any change in profile, selected career, or new assessment invalidates the cache (`isStale = true`).
- **Persistence & RLS:** `public.skill_gap_analyses` ([004_skill_gap_analyses.sql](../supabase/migrations/004_skill_gap_analyses.sql)) enforces `auth.uid() = user_id` for `SELECT`, `INSERT`, `UPDATE`, and `DELETE`, storing structured `analysis_data` for reuse in Stage 7 (Adaptive Roadmap) and Stage 10 (Career Digital Twin).
