# Stage 7: Personalised Adaptive Learning Roadmap

## 1. Programmatic Workload & Timeline Validation

Implemented in [src/lib/roadmap-engine.ts](../src/lib/roadmap-engine.ts), `validateRoadmapWorkload()`:
- Maps `targetTimeline` to target weeks (`Within 3 months = 12`, `3–6 months = 20`, `6–12 months = 36`, `1–2 years = 52`, `Exploring flexibly = 16`).
- Clamps every weekly milestone's `estimatedHours` to `[1, weeklyLearningHours]` so no week exceeds the student's declared availability.
- Checks `totalEstimatedHours <= weeklyLearningHours * targetWeeks` and `totalMilestones <= targetWeeks`. When tight or unrealistic, it surfaces an explicit `warningMessage` recommending a realistic week count or weekly hour increase.

## 2. Curated, Verified Learning Resources & Prerequisites

- **No Fabricated URLs:** [src/lib/roadmap-resources.ts](../src/lib/roadmap-resources.ts) maps skills to verified official documentation and learning platforms (MDN, React, Next.js, TypeScript, PostgreSQL, Python.org, Scikit-learn, PyTorch, Docker, OWASP, W3C WAI, Figma, etc.). Gemini never generates arbitrary URLs.
- **Prerequisite Ordering:** `SKILL_PREREQUISITES` is provided to Gemini so foundational skills (e.g., `JavaScript` -> `TypeScript` -> `React` -> `Next.js`) are sequenced before dependent topics.

## 3. Versioning, Completion Preservation & Mastery Separation

- **Versioned Persistence:** `public.learning_roadmaps` ([005_learning_roadmaps.sql](../supabase/migrations/005_learning_roadmaps.sql)) stores immutable versions (`version = 1, 2, ...`) with `completed_milestone_keys` and strict per-user RLS (`auth.uid() = user_id`).
- **Preserved Progress & Diffing:** Regenerating or adapting a roadmap preserves `completed_milestone_keys` and computes `versionDiff` (`addedMilestones`, `removedMilestones`, `preservedCompletedCount`, `changeReason`) via `computeRoadmapDiff()`.
- **Task Progress vs. Skill Mastery:** The UI explicitly separates **Milestone Task Progress** (checked items) from **Verified Skill Readiness** and **Assessment Coverage** (`assessedSkillsCount / totalRequiredSkillsCount`).
