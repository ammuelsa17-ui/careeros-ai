# Stage 5: Intelligent Skill Assessment

## 1. Curated Question Bank & Security

Defined in [src/lib/assessment-bank.ts](../src/lib/assessment-bank.ts), the question bank covers skills across all 10 technology career paths in [src/lib/career-paths.ts](../src/lib/career-paths.ts) with three difficulty tiers (`beginner`, `intermediate`, `advanced`) and three question formats (`conceptual`, `code-output`, `practical-scenario`).

- **Answer Key Protection:** `correctOptionIndex` and `explanation` reside strictly on the server. `GET /api/assessments` returns sanitized questions (`SanitizedAssessmentQuestion`) without answer keys or explanations. Answer keys and explanations are only returned after deterministic server-side grading via `POST /api/assessments`.
- **Submission Integrity:** Both `submitAssessmentSchema` ([src/schemas/assessment.ts](../src/schemas/assessment.ts)) and `gradeAssessmentAttempt()` reject duplicate `questionId`s, unknown `questionId`s, and out-of-career `questionId`s (`400 Bad Request`) so tampered payloads cannot inflate or manipulate scores.
- **Adaptive Question Selection:** `selectQuestionsForCareer()` ([src/lib/assessment-engine.ts](../src/lib/assessment-engine.ts)) selects up to 8 questions aligned to the student's target career (`coreSkills` prioritized over `secondarySkills`), starting at `intermediate`/`advanced` for self-reported skills and `beginner`/`intermediate` for unclaiming skills.

## 2. Deterministic Grading & Competency Classification

Answers are graded deterministically using verified answer keys (no AI scoring):

- **Difficulty Weights:** `beginner = 1.0`, `intermediate = 1.5`, `advanced = 2.0`.
- **Skill Score (`0–100`):** `round((earnedWeight / totalWeight) * 100)` across questions answered for that skill.
- **Competency Thresholds:**
  - `Not Assessed`: `0` questions answered for that skill
  - `Foundational`: `< 50%` weighted accuracy
  - `Developing`: `50% – 79%` weighted accuracy
  - `Proficient`: `>= 80%` weighted accuracy

> **Limitations:** This diagnostic is a short multiple-choice and code-output assessment. It verifies foundational recall and applied reasoning rather than full production coding, architecture design, or live debugging ability.

## 3. Self-Reported vs. Assessment-Supported Competencies

Every competency record in `competency_results` tracks both:
- `selfReported: boolean` (whether the student listed the skill in onboarding)
- `level` and `score` (verified by assessment performance)

This enables Stage 6 (Skill Gap Analysis), Stage 7 (Adaptive Roadmap), and Stage 10 (Career Digital Twin) to distinguish unverified claims from assessment-supported proficiency.

## 4. Persistence & Row Level Security

Defined in [supabase/migrations/003_skill_assessments.sql](../supabase/migrations/003_skill_assessments.sql):
- Table `public.skill_assessments` stores each attempt (`career_id`, `question_ids`, `answers`, `overall_score`, `competency_results`, `strengths`, `weaknesses`, `suggested_next_actions`, `created_at`).
- RLS policies enforce `auth.uid() = user_id` for `SELECT`, `INSERT`, and `DELETE`, supporting reassessment and full attempt history per user.
