# CareerOS AI

**[Internship match](docs/internship-match.md)** compares a posting and résumé in the browser without sign-in. Developed with OpenAI Codex. No additional runtime AI or third-party service is used.

**From Career Confusion to Career Readiness.**

CareerOS AI is an adaptive career intelligence and development platform built for students (**UnsaidTalks AI-Powered Career Development Hackathon**). It guides students from scattered coursework, projects, and interests toward structured, evidence-backed career readiness.

- **Live Application:** [https://careeros-ai-gold.vercel.app/](https://careeros-ai-gold.vercel.app/)
- **Final Demonstration Video:** [Watch the CareerOS AI Demo Video on Google Drive](https://drive.google.com/file/d/1SbWX1zRK7M-pF-IQyuRXnU0dJyzXzosh/view?usp=drive_link)
- **Public GitHub Repository:** [https://github.com/ammuelsa17-ui/careeros-ai](https://github.com/ammuelsa17-ui/careeros-ai)

---

## Problem Statement & Proposed Solution

- **Problem:** University students and early-career builders frequently experience career confusion—holding fragmented skills, academic coursework, and side projects without an objective way to measure readiness against industry roles, pinpoint verified skill gaps, or prioritize weekly learning.
- **Proposed Solution:** CareerOS AI unifies student onboarding, deterministic career compatibility discovery, server-graded skill assessments, interactive skill gap analysis, prerequisite-aware adaptive roadmaps, gap-aligned portfolio projects, career growth analytics, an evidence-based Career Digital Twin, and an interactive Placement Readiness Center in one connected workspace.
- **Strict Evidence Separation:** CareerOS AI explicitly separates **assessed readiness** (weighted competency scores from verified diagnostic attempts), **roadmap completion** (completed weekly learning tasks), and **hypothetical projections** (what-if improvement scenarios in the Digital Twin).

---

## Complete Implemented Features

1. **Personalized Student Onboarding (`/onboarding`):** 3-step baseline capturing education, academic year, current skills, career interests, target career direction, and weekly learning hours.
2. **Intelligent Career Discovery (`/dashboard/discovery`):** 10-path technology competency framework using a deterministic `55/30/15` compatibility heuristic (Skills `55` + Interests `30` + Aspiration `15`), side-by-side comparison, and Gemini-generated rationale.
3. **Career-Specific Skill Assessment (`/dashboard/assessment`):** Curated 10-path question bank with server-side answer-key protection, deterministic difficulty-weighted grading, retaking, and **Measurable Skill Growth** (`+pts` deltas across same-career attempts).
4. **AI-Powered Skill Gap Analysis (`/dashboard/gaps`):** Deterministic classification (`Proficient`, `Developing`, `Missing`, `Unassessed`), interactive filter tabs (`All`, `Priority Gaps`, `Assessed`, `Unassessed`), target benchmark visualization, and signature-cached Gemini insights.
5. **Adaptive Learning Roadmap (`/dashboard/roadmap`):** Prerequisite-aware weekly milestones clamped to `weeklyLearningHours`, curated official documentation resources, immutable versioning, career-isolated progress restoration, and milestone completion tracking.
6. **Practical Project Recommendations (`/dashboard/project-recommendations`):** Portfolio project ideas aligned directly to priority skill gaps, with prerequisites, implementation milestones, deliverables, and portfolio relevance.
7. **Career Growth Analytics (`/dashboard/progress`):** 5 summary KPIs, historical assessment score chart, competency improvement comparison (`+pts`), visual milestone execution tracker (`Next Priority Task`, `Completed`, `Upcoming`), and a **Weekly & Daily Action Plan** respecting available study hours.
8. **AI Progress Coach (`/dashboard/progress`):** Signature-synced advisory progress summary and actionable next steps grounded in verified milestones and assessments.
9. **Career Digital Twin (`/dashboard/digital-twin`):** Verified-vs-target readiness baseline clearly separated from explainable **What-If Improvement Scenarios** (`+pts` projections) and signature-synced AI persona summary.
10. **Placement Readiness Center (`/dashboard/interview`):** Target role and optional company context, general recruitment-stage guidance, technical & behavioral interview questions, personalized preparation strategies, and unassessed-area callouts.
11. **Interactive AI Interview Evaluation (`/dashboard/interview` & `/api/interview/evaluate`):** Students submit answers to technical or behavioral questions and receive structured **advisory** AI feedback (strengths, missing concepts, improvement suggestions, and an illustrative model answer).
12. **Intelligent Next Best Action (`/dashboard`):** Unified Career Readiness Dashboard and 4-step Placement Journey (*Discover Your Potential → Evaluate Your Readiness → Build Your Strategy → Prepare for Opportunities*) powered by a deterministic engine that recommends the highest-priority immediate action from live student evidence.

---

## System Architecture & Data Flow

1. **Authenticated Session & Route Protection:** Next.js App Router + Supabase SSR (`@supabase/ssr`) enforces session checks on all `/dashboard/*` routes and `/api/*` endpoints.
2. **Deterministic Core + Connected Intelligence:**
   - Core scoring, gap classification, workload clamping, milestone progress, skill growth deltas, and Next Best Action ranking are computed deterministically on the server.
   - Connected `inputSignature` hashes (`SHA-256`) detect when a student's selected career, assessment results, or roadmap milestones change, refreshing cached AI guidance only when stale.
3. **Structured Server-Side AI:** All Gemini calls execute exclusively on the server via [src/services/ai/gemini-client.ts](src/services/ai/gemini-client.ts) (`gemini-3.5-flash-lite` primary, `gemini-3.8-flash` fallback) with OpenAPI `responseSchema` and Zod runtime validation.

Additional technical documentation:
- [docs/architecture.md](docs/architecture.md)
- [docs/career-discovery.md](docs/career-discovery.md)
- [docs/skill-assessment.md](docs/skill-assessment.md)
- [docs/skill-gap-analysis.md](docs/skill-gap-analysis.md)
- [docs/adaptive-roadmap.md](docs/adaptive-roadmap.md)

---

## Technology Stack

- **Framework:** Next.js `16.4.6` (App Router, Turbopack, Server Components, Route Handlers) with TypeScript (`strict: true`)
- **Styling & UI:** Tailwind CSS v4 (`@tailwindcss/turbopack`), shadcn/ui (`base-nova`), Lucide Icons (`lucide-react`), `Plus Jakarta Sans`, Emerald Intelligence palette (`#123F3A`, `#267D68`, `#DDE9DF`, `#F3EFE5`, `#D5A14A`)
- **Validation:** Zod (`zod`)
- **AI Runtime:** Google Gemini API (`gemini-3.5-flash-lite`, `gemini-3.8-flash`)
- **Database & Auth:** Supabase PostgreSQL + Supabase Auth (`@supabase/supabase-js`, `@supabase/ssr`)
- **Hosting & CI/CD:** Vercel (`https://careeros-ai-gold.vercel.app/`)

---

## Database Architecture & Security

- **Row Level Security (RLS):** Enabled across all user tables (`001`–`009`) with strict `auth.uid() = user_id` policies and `authenticated` role grants.
- **Answer-Key & Secret Protection:** Assessment answer keys (`correctOptionIndex`, `explanation`) and `GEMINI_API_KEY` remain strictly server-side; client bundles never receive secrets or ungraded answer keys.
- **Sequential Migrations (`supabase/migrations/`):**
  - [001_student_profiles.sql](supabase/migrations/001_student_profiles.sql) — `public.student_profiles`
  - [002_career_discovery.sql](supabase/migrations/002_career_discovery.sql) — `public.career_discoveries`
  - [003_skill_assessments.sql](supabase/migrations/003_skill_assessments.sql) — `public.skill_assessments`
  - [004_skill_gap_analyses.sql](supabase/migrations/004_skill_gap_analyses.sql) — `public.skill_gap_analyses`
  - [005_learning_roadmaps.sql](supabase/migrations/005_learning_roadmaps.sql) — `public.learning_roadmaps`
  - [006_project_recommendations.sql](supabase/migrations/006_project_recommendations.sql) — `public.project_recommendations`
  - [007_progress_tracking.sql](supabase/migrations/007_progress_tracking.sql) — `public.progress_tracking`
  - [008_digital_twin.sql](supabase/migrations/008_digital_twin.sql) — `public.digital_twin`
  - [009_interview_preparation.sql](supabase/migrations/009_interview_preparation.sql) — `public.interview_preparation`

---

## Project Structure

```text
src/
├── app/
│   ├── api/                        # Authenticated API routes (assessments, career-discovery, skill-gaps, roadmap, project-recommendations, progress-tracking, digital-twin, interview, interview/evaluate)
│   ├── dashboard/                  # Protected workspace routes (overview, discovery, assessment, gaps, roadmap, project-recommendations, progress, digital-twin, interview)
│   ├── login/                      # Email/password sign-in
│   ├── onboarding/                 # 3-step student baseline wizard
│   ├── signup/                     # Email/password registration
│   ├── globals.css                 # Emerald Intelligence theme tokens
│   ├── layout.tsx                  # Root layout
│   └── page.tsx                    # Public landing page
├── components/                     # Feature views, DashboardShell (sticky/scrollable sidebar + mobile drawer), and UI primitives
├── lib/                            # Deterministic engines (career-compatibility, assessment-engine, skill-gap-engine, skill-growth, roadmap-engine, progress-engine, digital-twin-engine, next-best-action)
├── schemas/                        # Zod & Gemini JSON schemas
├── services/
│   ├── ai/                         # Server-side Gemini services
│   └── db/                         # Supabase clients, auth helpers, readiness service, and repositories
├── tests/
│   └── roadmap-logic.test.ts       # Strict node:assert/strict automated unit & regression tests
└── types/                          # TypeScript domain models
supabase/migrations/                # SQL migrations 001–009 with RLS
docs/                               # Architecture and algorithm docs
```

---

## Security Architecture, AI Caching & Usage Quotas

- **Distributed Rate Limiting (`src/lib/security/rate-limit.ts`, `src/services/db/supabase/proxy.ts`):**
  - Enforces atomic Upstash Redis (`EVAL` Lua) sliding/fixed-window rate limits across all `/api/*` routes and auth Server Actions (`/login`, `/signup`).
  - Uses spoofing-resistant client IP extraction (`x-vercel-forwarded-for`, `cf-connecting-ip`, `fly-client-ip`, `x-real-ip`, and rightmost `x-forwarded-for` in `src/lib/security/client-ip.ts`) alongside verified Supabase `user.id` isolation.
  - Classifies endpoints into `auth` (10/min), `ai` (`POST` AI generation, 15/min), `write` (`POST`/`PUT`/`PATCH`/`DELETE`, 30/min), and `read` (`GET`/`HEAD`/`OPTIONS`, 60/min).
- **AI Caching, Deduplication & Quotas (`src/lib/security/ai-guard.ts`):**
  - All `GET` AI endpoints (`/api/career-discovery`, `/api/skill-gaps`, `/api/roadmap`, `/api/interview`, `/api/progress-tracking`, `/api/project-recommendations`, `/api/digital-twin`) serve cached Supabase records + `isStale` flags without invoking Gemini.
  - Cache hits never consume per-user or global AI quotas. Profile updates, career switches, assessment retakes, and roadmap milestone updates automatically invalidate stale `inputSignature` hashes.
  - Distributed request deduplication uses same-instance coalescing plus cross-instance Redis locks (`SET ... NX PX`) with unique ownership tokens, 10s heartbeat renewal, and atomic Lua release.
  - Configurable daily quotas (`AI_DAILY_QUOTA_PER_USER="25"`, `AI_DAILY_GLOBAL_BUDGET="500"`) protect Gemini free-tier limits.
  - **Fail-Closed Outage Protection:** When Upstash Redis is configured and becomes unavailable, uncached AI generation fails closed (`503 AI_SERVICE_UNAVAILABLE`) while cached `GET` reads and persisted dashboard views remain accessible (`AI_FAIL_CLOSED_ON_REDIS_OUTAGE="true"`).

---

## Local Installation & Environment Variables

1. **Install dependencies:**

   ```bash
   npm install
   ```

2. **Configure `.env.local` from `.env.example` (never commit secrets):**

   ```bash
   cp .env.example .env.local
   ```

   ```env
   NEXT_PUBLIC_APP_NAME="CareerOS AI"
   NEXT_PUBLIC_APP_URL="http://localhost:3000"
   NEXT_PUBLIC_SUPABASE_URL="your-supabase-project-url"
   NEXT_PUBLIC_SUPABASE_ANON_KEY="your-supabase-publishable-or-anon-key"
   GEMINI_API_KEY="your-gemini-api-key"
   UPSTASH_REDIS_REST_URL="your-upstash-redis-rest-url"
   UPSTASH_REDIS_REST_TOKEN="your-upstash-redis-rest-token"
   AI_DAILY_QUOTA_PER_USER="25"
   AI_DAILY_GLOBAL_BUDGET="500"
   AI_FAIL_CLOSED_ON_REDIS_OUTAGE="true"
   ```

3. **Apply Supabase migrations `001`–`009`** in order via the Supabase SQL Editor.

4. **Start the development server:**

   ```bash
   npm run dev
   ```

---

## Latest Testing & Verification Results

### Automated Checks
- `npm test` — **21/21 automated assertions passed** across 4 suites:
  - `src/tests/roadmap-logic.test.ts` (**6/6**): Verified resources fallback, workload clamping, roadmap diff & milestone preservation, career switching isolation, input signature invalidation, and readiness consistency.
  - `src/tests/rate-limit.test.ts` (**7/7**): Method/route classification (`PATCH`, `GET` cached reads vs `POST` AI), IP spoofing resistance, concurrent burst atomicity, window expiry, user isolation, 10,000-entry memory cap, and Upstash `EVAL` + outage fail-closed/read-fallback.
  - `src/tests/ai-guard.test.ts` (**5/5**): Cache-no-quota, concurrent request deduplication, per-user & global daily budgets, Redis lock ownership + heartbeat renewal + atomic Lua release, and fail-closed outage handling with cached read preservation.
  - `src/tests/workflow-verification.test.ts` (**3/3**): Cache invalidation on profile updates, career switching, assessment retakes, and milestone progress updates.
- `npm run lint` (`eslint src/**/*.ts src/**/*.tsx`) — **Passed** (`0` errors).
- `npx tsc --noEmit` — **Passed** (`0` errors).
- `npm run build` (`next build` with Turbopack) — **Passed** (`25/25` routes + `ƒ Proxy (Middleware)`, `0` errors).

### Live Verification Highlights (`https://careeros-ai-gold.vercel.app/`)
- Verified route protection, Supabase RLS isolation, career switching without cross-career milestone leakage, assessment submission/retaking (`+47 percentage points` growth), interactive skill gap filters, adaptive roadmap milestone persistence, gap-aligned project recommendations, Career Growth Analytics (`1/4` tasks, `~1.8h/day` plan), Digital Twin what-if projections (`+pts`), Placement Readiness Center with interactive Advisory AI Answer Evaluation, and sticky/scrollable desktop & mobile sidebar navigation with `0` console errors and `0` HTTP `>= 400` responses.

---

## AI Development Tools, Models & Third-Party Services Disclosure

- **AI Development Assistants:** Google Antigravity and ChatGPT were used for architecture planning, code implementation, testing, and documentation.
- **Runtime AI Models:** Google Gemini API (`gemini-3.5-flash-lite` primary, `gemini-3.8-flash` fallback) invoked server-side with structured JSON schemas and Zod validation.
- **Third-Party Services:**
  - **Supabase** — PostgreSQL database, Row Level Security, and Email/Password Authentication.
  - **Vercel** — Production and preview hosting (`https://careeros-ai-gold.vercel.app/`).
  - **Google Fonts** — `Plus Jakarta Sans` delivery via `next/font/google`.

---

## Known Limitations & Safe Reviewer Access

- **Public Signup Email Rate Limit:** Supabase Free plan's built-in email service is limited to **2 confirmation emails per hour**, which can trigger `"Email rate limit exceeded"` on repeated public signups.
- **Safe Reviewer Access:** Authentication and RLS remain strictly enabled. Reviewers evaluating the live site should sign in via `/login` using a pre-confirmed reviewer/test account provided privately in the hackathon submission portal (never stored in the repository), or run locally with their own Supabase project.
- **Advisory Boundaries:** Compatibility scores use a `55/30/15` heuristic, Digital Twin what-if scenarios are hypothetical projections, and AI interview evaluations are advisory self-practice feedback rather than official hiring scores.

---

## Innovation & Practical Student Impact

- **Evidence-Based Career Digital Twin:** Grounds career readiness in verified assessment scores and completed milestones while surfacing explainable what-if projections (`+pts`) without fabricating progress.
- **Connected Cross-Module Intelligence:** Automatically propagates career switches, retaken assessments, and completed roadmap milestones across Dashboard Readiness, Next Best Action, Skill Gaps, Projects, Progress Analytics, Digital Twin, and Placement Readiness.
- **Practical Daily Execution:** Translates abstract skill gaps into realistic weekly milestones, daily study-hour splits, portfolio projects, and interactive interview answer practice.
