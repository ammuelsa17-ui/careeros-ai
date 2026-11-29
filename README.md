# CareerOS AI

**From Career Confusion to Career Readiness.**

CareerOS AI is an adaptive career intelligence and development platform built for students (**UnsaidTalks Hackathon**). It guides students from scattered coursework, projects, and interests toward structured, evidence-backed career readiness.

- **Live Application:** [https://careeros-ai-gold.vercel.app/](https://careeros-ai-gold.vercel.app/)
- **Working Demonstration Video:** [Watch the CareerOS AI Demo on Google Drive](https://drive.google.com/drive/project/1FXAZVsTuIJJabX7tC_E7i5MJClVV_lA?usp=sharing)
- **Public GitHub Repository:** [https://github.com/ammuelsa17-ui/careeros-ai](https://github.com/ammuelsa17-ui/careeros-ai)

---

## Problem Statement & Solution

- **Problem:** University students and early-career builders often face career confusion—holding fragmented skills, academic coursework, and side projects without a clear way to measure readiness against real industry roles, identify verified skill gaps, or prioritize what to learn next.
- **Solution:** CareerOS AI unifies onboarding, career discovery, deterministic skill assessments, skill gap analysis, adaptive weekly roadmaps, gap-aligned project recommendations, career growth analytics, an evidence-grounded Career Digital Twin, and an interactive Placement Readiness Center in one cohesive platform.
- **Target Audience:** University students, bootcamp learners, and early-career builders preparing for technical and product roles.

---

## Complete Implemented Features

| Stage | Module | Capabilities |
| :--- | :--- | :--- |
| 1–3 | **Auth, Database & Onboarding** | Email/password authentication, PostgreSQL + Row Level Security (RLS), and 3-step student baseline onboarding (`/onboarding`). |
| 4 | **Career Discovery** | 10-path technology competency framework, deterministic `55/30/15` compatibility scoring, side-by-side comparison, and Gemini rationale (`/dashboard/discovery`). |
| 5 | **Skill Assessment & Growth** | Curated 10-path question bank with server-side answer-key protection, deterministic difficulty-weighted grading, retaking, and **Measurable Skill Growth** (`+pts` deltas across same-career attempts) (`/dashboard/assessment`). |
| 6 | **Interactive Skill Gap Visualization** | Deterministic gap classification (`Proficient`, `Developing`, `Missing`, `Unassessed`), interactive filter tabs (`All`, `Priority Gaps`, `Assessed`, `Unassessed`), target benchmark bars, and cached Gemini insights (`/dashboard/gaps`). |
| 7 | **Adaptive Learning Roadmap** | Prerequisite-aware weekly milestones clamped to `weeklyLearningHours`, curated official documentation links, immutable versioning, career-isolated progress restoration, and milestone completion tracking (`/dashboard/roadmap`). |
| 8 | **Gap-Aligned Project Recommendations** | Portfolio projects tied directly to priority skill gaps, including prerequisites, implementation milestones, deliverables, and portfolio relevance (`/dashboard/project-recommendations`). |
| 9 | **Career Growth Analytics** | 5 summary KPIs, historical assessment score chart, competency improvement comparison (`+pts`), visual milestone execution tracker, **Weekly & Daily Action Plan** respecting study hours, and signature-synced **AI Progress Coach** (`/dashboard/progress`). |
| 10 | **Career Digital Twin** | Verified-vs-target readiness baseline clearly separated from explainable **What-If Improvement Scenarios** (`+pts` projections) and signature-synced AI persona summary (`/dashboard/digital-twin`). |
| 11 | **Placement Readiness Center** | Target role & optional company context, general recruitment-stage guidance, technical & behavioral questions, unassessed-area callouts, and **Interactive AI Interview Answer Evaluation** (advisory strengths, missing concepts, improvement suggestions, and illustrative model answer) (`/dashboard/interview`). |
| — | **Unified Readiness & Next Best Action** | **Unified Career Readiness Dashboard** (`/dashboard`), 4-step **Placement Journey**, and deterministic **Next Best Action** engine recommending the highest-priority immediate learning step from live student evidence. |

---

## Architecture & Technology Stack

Detailed technical documentation is available in:
- [docs/architecture.md](docs/architecture.md) — System architecture, RLS policies, and SMTP evaluation
- [docs/career-discovery.md](docs/career-discovery.md) — 10-path framework and `55/30/15` compatibility heuristic
- [docs/skill-assessment.md](docs/skill-assessment.md) — Question bank, answer-key protection, and deterministic grading
- [docs/skill-gap-analysis.md](docs/skill-gap-analysis.md) — Deterministic gap rules, unassessed separation, and cache signatures
- [docs/adaptive-roadmap.md](docs/adaptive-roadmap.md) — Workload validation, curated resources, and roadmap versioning

### Technology Stack
- **Framework:** Next.js `16.4.6` (App Router, Turbopack, Server Components, Route Handlers) with TypeScript (`strict: true`)
- **Styling & UI:** Tailwind CSS v4 (`@tailwindcss/turbopack`), shadcn/ui (`base-nova`), Lucide Icons (`lucide-react`), `Plus Jakarta Sans` typography, Emerald Intelligence palette (`#123F3A`, `#267D68`, `#DDE9DF`, `#F3EFE5`, `#D5A14A`)
- **Validation:** Zod (`zod`) for request, profile, and structured AI output validation
- **AI Runtime:** Google Gemini API (`gemini-3.5-flash-lite` primary, `gemini-3.8-flash` fallback) invoked exclusively server-side via [src/services/ai/gemini-client.ts](src/services/ai/gemini-client.ts) with OpenAPI `responseSchema`, Zod verification, and connected `inputSignature` cache invalidation
- **Database & Auth:** Supabase PostgreSQL + Supabase Auth (`@supabase/supabase-js`, `@supabase/ssr`) with strict per-user RLS (`auth.uid() = user_id`)
- **Hosting:** Vercel (`https://careeros-ai-gold.vercel.app/`)

### Project Structure

```text
src/
├── app/
│   ├── api/                        # Authenticated API routes (assessments, career-discovery, skill-gaps, roadmap, project-recommendations, progress-tracking, digital-twin, interview, interview/evaluate)
│   ├── dashboard/                  # Protected CareerOS AI workspace routes (overview, discovery, assessment, gaps, roadmap, project-recommendations, progress, digital-twin, interview)
│   ├── login/                      # Email/password sign-in
│   ├── onboarding/                 # 3-step student baseline wizard
│   ├── signup/                     # Email/password registration
│   ├── globals.css                 # Emerald Intelligence theme tokens
│   ├── layout.tsx                  # Root layout
│   └── page.tsx                    # Public landing page
├── components/                     # Feature views (assessment, discovery, gaps, roadmap, progress, digital-twin, interview, project-recommendations), DashboardShell, and UI primitives
├── lib/                            # Deterministic engines (career-compatibility, assessment-engine, skill-gap-engine, skill-growth, roadmap-engine, progress-engine, digital-twin-engine, next-best-action)
├── schemas/                        # Zod & Gemini JSON schemas
├── services/
│   ├── ai/                         # Server-side Gemini integrations (gemini-client, discovery, skill-gap, roadmap, project-recommendations, progress-tracking, digital-twin, interview)
│   └── db/                         # Supabase clients, auth helpers, readiness service, and table repositories
├── tests/
│   └── roadmap-logic.test.ts       # Strict node:assert/strict automated unit & regression tests
└── types/                          # TypeScript domain models
supabase/
└── migrations/                     # Sequential SQL migrations 001 through 009 with RLS
docs/                               # Architecture and algorithm documentation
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

3. **Apply database migrations (`001`–`009`) in order in your Supabase SQL Editor:**
   - [001_student_profiles.sql](supabase/migrations/001_student_profiles.sql)
   - [002_career_discovery.sql](supabase/migrations/002_career_discovery.sql)
   - [003_skill_assessments.sql](supabase/migrations/003_skill_assessments.sql)
   - [004_skill_gap_analyses.sql](supabase/migrations/004_skill_gap_analyses.sql)
   - [005_learning_roadmaps.sql](supabase/migrations/005_learning_roadmaps.sql)
   - [006_project_recommendations.sql](supabase/migrations/006_project_recommendations.sql)
   - [007_progress_tracking.sql](supabase/migrations/007_progress_tracking.sql)
   - [008_digital_twin.sql](supabase/migrations/008_digital_twin.sql)
   - [009_interview_preparation.sql](supabase/migrations/009_interview_preparation.sql)

4. **Run the development server:**

   ```bash
   npm run dev
   ```

---

## Testing & Verification Results

### Automated Checks
- `npm test` (`tsx src/tests/roadmap-logic.test.ts` using `node:assert/strict`) — **6/6 automated test groups passed** (verified resources fallback, workload clamping & timeline realism, roadmap diff & milestone preservation, career switching isolation & restoration, connected input signature invalidation, and readiness consistency & same-career skill growth).
- `npm run lint` (`eslint src/**/*.ts src/**/*.tsx`) — **Passed** (`0` errors).
- `npx tsc --noEmit` — **Passed** (`0` errors).
- `npm run build` (`next build` with Turbopack) — **Passed** (`25/25` routes, `0` errors).

### Live Verification Highlights (`https://careeros-ai-gold.vercel.app/`)
- **Route Protection & RLS:** Unauthenticated `/dashboard` and API routes enforce session authentication; Supabase RLS isolates all student records via `auth.uid() = user_id`.
- **End-to-End Student Journey:** Verified onboarding, Career Discovery, Assessment submission & retaking (`+47 percentage points` growth), interactive Skill Gap filters, career-isolated Roadmap generation & milestone persistence, Gap-Aligned Projects, Career Growth Analytics (`1/4` tasks, `~1.8h/day`), Digital Twin what-if projections (`+pts`), Placement Readiness Center with interactive Advisory AI Answer Evaluation, and sticky/scrollable desktop & mobile sidebar navigation with `0` console errors and `0` HTTP `>= 400` responses.

---

## Known Limitations & Safe Reviewer Access

### 1. Public Signup Email Rate Limit (Supabase Free Plan)
- **Limitation:** Supabase Free plan's built-in email service is limited to **2 confirmation emails per hour**, which can trigger `"Email rate limit exceeded"` during repeated public signups on `/signup`.
- **Safe Reviewer Access:** Email confirmation and Row Level Security remain strictly enabled. Reviewers evaluating the live site should sign in via `/login` using a pre-confirmed reviewer/test account provided privately in the hackathon submission portal (never stored in the repository), or run locally with their own Supabase project.

### 2. Advisory AI & Heuristic Disclaimers
- Compatibility scores use a deterministic `55/30/15` heuristic, Digital Twin what-if projections represent hypothetical score simulations, and AI interview answer evaluations are advisory practice feedback—not official hiring or placement guarantees.

---

## AI Tools, Models, APIs & Third-Party Services Disclosure

- **AI Development Assistants:** Google Antigravity and ChatGPT were used for architecture planning, code implementation, testing, and documentation.
- **Runtime AI Models:** Google Gemini API (`gemini-3.5-flash-lite` primary, `gemini-3.8-flash` fallback) invoked server-side for Career Discovery rationale, Skill Gap insights, Adaptive Roadmap generation, Project Recommendations, Progress Coach summaries, Digital Twin narratives, Placement Readiness guidance, and Interview Answer Evaluation.
- **Third-Party Services:**
  - **Supabase** — PostgreSQL database, Row Level Security, and Email/Password Authentication.
  - **Vercel** — Production and preview hosting (`https://careeros-ai-gold.vercel.app/`).
  - **Google Fonts** — `Plus Jakarta Sans` font delivery via `next/font/google`.
