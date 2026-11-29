# CareerOS AI

**From Career Confusion to Career Readiness.**

CareerOS AI is an adaptive career intelligence and development platform built for students (UnsaidTalks Hackathon). It guides students from scattered coursework, projects, and interests toward structured, evidence-backed career readiness.

- **Live Production URL:** [https://careeros-ai-gold.vercel.app/](https://careeros-ai-gold.vercel.app/)
- **Preview Deployment URL:** [https://careeros-ai-git-release-preview-tech-vista.vercel.app/](https://careeros-ai-git-release-preview-tech-vista.vercel.app/)
- **Repository:** [https://github.com/ammuelsa17-ui/careeros-ai](https://github.com/ammuelsa17-ui/careeros-ai)

---

## Problem Statement & Solution

- **Problem:** Students often struggle with career confusion—having fragmented skills, academic coursework, and side projects without a clear way to measure readiness against real industry roles or prioritize what to learn next.
- **Solution:** CareerOS AI provides a unified career workspace that captures a student's academic baseline, skills, interests, weekly learning commitment, and target career direction, then progressively builds toward AI-powered skill gap analysis, adaptive roadmaps, and a Career Digital Twin.
- **Target Audience:** University students, bootcamp learners, and early-career builders preparing for technical and product roles.

---

## Implementation Status (Sequential Roadmap)

| Stage | Module | Status |
| :--- | :--- | :--- |
| 1 | Project initialization | Completed & Verified |
| 2 | Premium UI/UX (Emerald Intelligence theme, landing & dashboard shell) | Completed & Verified |
| 3 | Authentication, database & 3-step student onboarding | Completed & Verified (test-account flow; see public signup blocker below) |
| 4 | Intelligent Career Discovery (10-path framework, Gemini API, comparison & caching) | Completed & Verified |
| 5 | Intelligent Skill Assessment (10-path question bank, deterministic grading & history) | Completed & Verified |
| 6 | AI-Powered Skill Gap Analysis (deterministic priority engine, Gemini insights & caching) | Completed & Verified |
| 7 | Personalised Adaptive Learning Roadmap (workload validation, verified resources, versioning & RLS) | Completed & Verified |
| 8 | Practical Project Recommendations (gap-aligned projects, prerequisites, milestones, deliverables, RLS) | Implemented & Verified |
| 9 | Progress Tracking (deterministic roadmap milestone progress + signature-synced AI next steps, RLS) | Implemented & Verified |
| 10 | Career Digital Twin (verified-vs-target baseline, explainable what-if scenarios, signature-synced AI, RLS) | Implemented & Verified |
| 11 | Placement Readiness Center (role/company prep, recruitment stages, technical/behavioral Q&A, RLS) | Implemented & Verified |
| 12 | Final testing, documentation & submission | Completed & Verified |

---

## Architecture & Technologies

Detailed architecture, data flow, database schema, RLS policies, and SMTP evaluation are documented in [docs/architecture.md](docs/architecture.md). Stage 4's 10-path competency framework, 55/30/15 compatibility heuristic, and Gemini integration are documented in [docs/career-discovery.md](docs/career-discovery.md). Stage 5's curated question bank, deterministic grading, and competency thresholds are documented in [docs/skill-assessment.md](docs/skill-assessment.md). Stage 6's deterministic skill gap rules, unassessed skill separation, and cache invalidation are documented in [docs/skill-gap-analysis.md](docs/skill-gap-analysis.md). Stage 7's workload validation, verified resources, versioning, and task-vs-mastery separation are documented in [docs/adaptive-roadmap.md](docs/adaptive-roadmap.md).

- **Framework:** Next.js `16.4.6` (App Router, Turbopack, Server Components & Server Actions) with TypeScript (`strict: true`)
- **Styling & UI:** Tailwind CSS v4, shadcn/ui (`base-nova`), Lucide Icons (`lucide-react`), `Plus Jakarta Sans` typography, single Emerald Intelligence palette (`#123F3A`, `#267D68`, `#DDE9DF`, `#F3EFE5`, `#D5A14A`)
- **Validation:** Zod (`zod`) for client, server, and AI output validation
- **AI:** Google Gemini API (`gemini-3.5-flash-lite` primary, `gemini-3.8-flash` fallback) invoked server-side via `/api/career-discovery`
- **Database & Auth:** Supabase PostgreSQL + Supabase Auth (`@supabase/supabase-js`, `@supabase/ssr`) with Row Level Security (RLS)
- **Hosting:** Vercel (`https://careeros-ai-gold.vercel.app/`)

---

## Project Structure

```text
src/
├── app/
│   ├── dashboard/          # Protected Career Workspace (profile summary / empty state)
│   ├── login/              # Email/password sign-in route
│   ├── onboarding/         # Protected 3-step onboarding wizard
│   ├── signup/             # Email/password registration route
│   ├── globals.css         # Emerald Intelligence theme tokens
│   ├── layout.tsx          # Root layout with Plus Jakarta Sans
│   └── page.tsx            # Public landing page with Career Journey SVG visual
├── components/
│   ├── auth/               # Shared login/signup form
│   ├── landing/            # CareerJourneyVisual SVG/CSS component
│   ├── layout/             # Collapsible DashboardShell + mobile drawer
│   ├── onboarding/         # 3-step OnboardingWizard
│   └── ui/                 # Reusable Button, Input, Card, StatusBadge
├── lib/                    # Shared utilities (cn)
├── schemas/                # Zod schemas (auth.ts, profile.ts)
├── services/db/            # Supabase SSR/browser clients, auth & profile actions
├── types/                  # TypeScript interfaces (profile.ts)
└── proxy.ts                # Next.js 16 session refresh & route protection
docs/
└── architecture.md         # System architecture, RLS, and SMTP evaluation
supabase/
└── migrations/
    └── 001_student_profiles.sql
```

---

## Local Setup & Environment Variables

1. **Install dependencies:**

   ```bash
   npm install
   ```

2. **Create `.env.local` from `.env.example`:**

   ```bash
   cp .env.example .env.local
   ```

   Configure the following variables (never commit `.env.local` or secrets):

   ```env
   NEXT_PUBLIC_APP_NAME="CareerOS AI"
   NEXT_PUBLIC_APP_URL="http://localhost:3000"
   NEXT_PUBLIC_SUPABASE_URL="your-supabase-project-url"
   NEXT_PUBLIC_SUPABASE_ANON_KEY="your-supabase-publishable-or-anon-key"
   GEMINI_API_KEY="your-gemini-api-key"
   ```

3. **Apply the database migrations:**
   Run migrations `001` through `009` in order in your Supabase SQL Editor:
   - [001_student_profiles.sql](supabase/migrations/001_student_profiles.sql)
   - [002_career_discovery.sql](supabase/migrations/002_career_discovery.sql)
   - [003_skill_assessments.sql](supabase/migrations/003_skill_assessments.sql)
   - [004_skill_gap_analyses.sql](supabase/migrations/004_skill_gap_analyses.sql)
   - [005_learning_roadmaps.sql](supabase/migrations/005_learning_roadmaps.sql)
   - [006_project_recommendations.sql](supabase/migrations/006_project_recommendations.sql)
   - [007_progress_tracking.sql](supabase/migrations/007_progress_tracking.sql)
   - [008_digital_twin.sql](supabase/migrations/008_digital_twin.sql)
   - [009_interview_preparation.sql](supabase/migrations/009_interview_preparation.sql)

4. **Start the development server:**

   ```bash
   npm run dev
   ```

---

## Testing Procedures & Actual Results

### Automated Checks (Stage 4)
- `npm run lint` — Passed (exit code `0`)
- `npx tsc --noEmit` — Passed (exit code `0`)
- `npm run build` — Passed (exit code `0`)

### Career Discovery & Two-Profile Verification (Stage 4)
- **Compatibility Formula:** Custom deterministic `55/30/15` heuristic (Skills `55` + Interests `30` + Aspiration `15`); not a scientifically validated career assessment (see [docs/career-discovery.md](docs/career-discovery.md)).
- **API Protection:** Unauthenticated `GET /api/career-discovery` returned `401 Unauthorized`.
- **Two Distinct Student Profiles (Live Gemini API):**
  - *Profile A* (`TypeScript`, `React`, `SQL`, `Git`, target `Full-Stack Software Engineer`) -> `full-stack-engineer`, `frontend-engineer`, `backend-engineer`.
  - *Profile B* (`Python`, `Statistics`, `Pandas`, `Excel`, target `Undecided / Exploring`) -> `data-scientist`, `ai-ml-engineer`, `data-analyst`.
- **RLS Isolation:** Verified `User B` receives `0` rows when querying `User A`'s `public.career_discoveries` record.

### Skill Assessment Verification (Stage 5)
- **API Protection:** Unauthenticated `GET` and `POST` to `/api/assessments` both returned `401 Unauthorized`.
- **Deterministic Grading & Sanitization:**
  - `selectQuestionsForCareer()` verified to return `8` sanitized questions with `0` `correctOptionIndex` or `explanation` leaks.
  - All-correct `full-stack-engineer` attempt scored `100%` (`Proficient`); all-incorrect scored `0%`.
  - Difficulty-weighted mixed test (`ts-beg-1` weight `1.0` incorrect + `ts-adv-1` weight `2.0` correct) scored `67%` (`Developing`) for `TypeScript`.
  - Duplicate, invalid, and cross-career tampered `questionId`s are rejected by Zod and `gradeAssessmentAttempt()`.
- **Persistence & Reassessment:** Verified saving multiple assessment attempts (`full-stack-engineer` at `100%` and `data-scientist` at `50%`) and retrieving descending assessment history from `public.skill_assessments`.
- **RLS Isolation:** Verified `User B` receives `0` rows when attempting to read or delete `User A`'s `skill_assessments` records.

### Skill Gap Analysis Verification (Stage 6)
- **Assessment Completeness Guard:** `POST /api/assessments` rejects partial submissions so scores cannot be inflated by submitting only selected questions.
- **Deterministic Gap & Unassessed Separation:** Verified `Proficient`, `Developing`, `Missing`, and `Unassessed` classifications across two distinct profiles and confirmed assessment improvements update readiness (`65%` -> `85%`) while `Unassessed` skills are never treated as proven weaknesses.
- **API Protection, Gemini Insights & Cache Invalidation:** Unauthenticated `GET`/`POST /api/skill-gaps` returned `401`. Live Gemini (`gemini-3.5-flash-lite`) gap insights persisted to `public.skill_gap_analyses`, matched SHA-256 `input_signature` on cache hit, and invalidated on signature change.
- **RLS Isolation:** Verified `User B` receives `0` rows when querying `User A`'s `skill_gap_analyses` record.

### Adaptive Learning Roadmap Verification (Stage 7)
- **API Protection:** Unauthenticated `GET`, `POST`, and `PATCH` to `/api/roadmap` all returned `401 Unauthorized`.
- **Workload, Verified Resources & Version Diffing:** Verified milestone hours clamp to `weeklyLearningHours`, unrealistic timelines trigger explicit warnings, curated resource URLs resolve to official docs, and `computeRoadmapDiff()` tracks added/removed milestones and preserved completions.
- **Two-Profile Personalisation & Preserved Completions:** Live Gemini (`gemini-3.5-flash-lite`) generated `SQL`/`React` milestones for Profile A (`full-stack-engineer`) and `Python`/`Statistics` milestones for Profile B (`data-scientist`), preserving `m1-sql-basics` across `v1 -> v2`.
- **RLS Isolation:** Verified `User B` receives `0` rows when attempting to read or update `User A`'s `learning_roadmaps`.

### Database & RLS Isolation Verification
- Verified unauthenticated reads on `public.student_profiles` are denied (`permission denied for table student_profiles`).
- Verified authenticated `User A` can upsert and read their own `student_profiles` row.
- Verified authenticated `User B` receives `0` rows when attempting to read or update `User A`'s profile (enforced by `auth.uid() = user_id` RLS policies).

### Live Production Verification (`https://careeros-ai-gold.vercel.app/`)
- **Route Protection:** Visiting `/dashboard` unauthenticated redirects to `/login?next=%2Fdashboard`.
- **Test-Account Auth & Onboarding:** Signed in with an existing auto-confirmed Stage 3 test user (`stage3-user-a@example.com`), completed the 3-step onboarding form, and verified profile persistence on `/dashboard` across page reloads with `0` console errors and `0` HTTP `>= 400` errors.
- **Note:** Public self-signup email confirmation is currently blocked by the external Supabase Free plan rate limit (see below); test-account authentication is distinct from verified public self-signup.

### Stages 8–11 & End-to-End Release Verification (`release-preview` -> `main`)
- **Automated Checks:** `npm test` (`5/5` passed), `npm run lint` (`0` errors), `npx tsc --noEmit` (`0` errors), `npm run build` (Turbopack production build succeeded), and `git diff --check` (`0` issues).
- **Assessment Submission & Retaking:** Submitted full 8-question assessment (`POST /api/assessments` HTTP `201`, `89%`), verified persistence in `Assessment History` after reload, and verified `Retake Assessment` reset cleanly with `0` console errors.
- **Roadmap, Milestone Completion & Progress Sync:** Generated adaptive roadmap (`POST /api/roadmap` HTTP `200`, 4 milestones), marked 1 milestone completed, confirmed persistence across reload (`1/4`, `25%`), and verified `/dashboard/progress` reflected `1/4 milestones · 25%` and the completed milestone.
- **Projects, Digital Twin & Interview Prep:** Verified live `gemini-3.5-flash-lite` generation, Zod schema validation, Supabase RLS persistence, and reload persistence across `/dashboard/project-recommendations`, `/dashboard/digital-twin`, and `/dashboard/interview` with `0` console errors and `0` HTTP `>= 400` responses.

---

## Known Limitations & External Blockers

### Email Rate Limit Exceeded on Public Signup
- **Timestamp Observed:** `2026-11-29 13:24 IST`
- **Symptom:** Manual signup attempts on production displayed:
  - `"For security purposes, you can only request this after 9 seconds."`
  - `"Account created. Check your email to confirm your address."`
  - `"Email rate limit exceeded."`
- **Root Cause:** Supabase Free plan's default built-in email service is limited to **2 emails per hour** (plus a short per-request cooldown).
- **Steps to Reproduce:**
  1. Open `https://careeros-ai-gold.vercel.app/signup`.
  2. Submit new email/password registrations more than twice within an hour.
  3. Supabase Auth returns `Email rate limit exceeded`.
- **Mitigation & Next Step:** Email confirmation is intentionally kept enabled for public users to preserve security. To support unrestricted public signup and email confirmation in production, we propose configuring a **custom SMTP provider** (such as Resend or Brevo) in Supabase Auth settings in a follow-up step.

---

## AI Tools, APIs & Third-Party Services Disclosure

- **AI Development Assistants Used:** Google Antigravity and ChatGPT were used for architecture planning, code generation, and documentation drafting.
- **Runtime AI Models:** Google Gemini API (`gemini-3.5-flash-lite` primary, `gemini-3.8-flash` fallback) invoked server-side across Career Discovery, Skill Gap Analysis, Adaptive Roadmap, Project Recommendations, Progress Tracking, Digital Twin, and Interview Preparation, with structured JSON `responseSchema` and Zod validation.
- **APIs & Third-Party Services:**
  - **Supabase** (`tzupqbcwbjtmesmqbzty`) — PostgreSQL database, Row Level Security, and Email/Password Authentication.
  - **Vercel** (`careeros-ai-gold.vercel.app`) — Production hosting and Git-triggered CI/CD.
  - **Google Fonts** — `Plus Jakarta Sans` font delivery via `next/font/google`.

---

## Working Demonstration Video

- **Google Drive Demo Link:** *Pending recording — will be added after final Stage 12 verification.*
