# CareerOS AI — Technical Architecture & Security

## 1. System Architecture & Data Flow

CareerOS AI is built on **Next.js 16 (App Router + Turbopack)** with **Supabase (PostgreSQL + Auth)** and deployed on **Vercel**.

```text
Browser / Client
  │
  ├─► Public Routes: /, /login, /signup
  │
  └─► Protected Routes: /dashboard, /onboarding
        │
        ▼
  src/proxy.ts (Next.js 16 Proxy)
    └─► Refreshes Supabase SSR session cookie via @supabase/ssr
        ├─► Unauthenticated → Redirect to /login?next=<path>
        └─► Authenticated   → Allow Server Component render
              │
              ▼
        Server Components & Server Actions
          ├─► src/services/db/profiles.ts (getAuthenticatedUser, getStudentProfileForUser)
          └─► src/services/db/profile-actions.ts (saveStudentProfileAction + Zod validation)
                │
                ▼
          Supabase PostgreSQL (public.student_profiles)
            └─► Row Level Security (auth.uid() = user_id)
```

## 2. Database Schema & Row Level Security

Defined in [supabase/migrations/001_student_profiles.sql](../supabase/migrations/001_student_profiles.sql):

- **Table**: `public.student_profiles`
  - `user_id` (`uuid`, primary key, references `auth.users(id) on delete cascade`)
  - `education` (`text`, not null)
  - `academic_year` (`text`, not null)
  - `skills` (`text[]`, not null, default `'{}'`)
  - `interests` (`text[]`, not null, default `'{}'`)
  - `target_career` (`text`, not null — supports `"Undecided / Exploring"`)
  - `weekly_learning_hours` (`integer`, not null, `CHECK (weekly_learning_hours BETWEEN 1 AND 80)`)
  - `target_timeline` (`text`, not null)
  - `created_at`, `updated_at` (`timestamptz`, auto-updated via trigger `trg_student_profiles_updated_at`)

- **Security & Isolation**:
  - `ALTER TABLE public.student_profiles ENABLE ROW LEVEL SECURITY;`
  - Explicit privileges granted only to `authenticated`: `GRANT SELECT, INSERT, UPDATE, DELETE ON public.student_profiles TO authenticated;`
  - Four RLS policies (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) enforce `auth.uid() = user_id`, preventing unauthenticated reads and cross-user access.

## 3. Authentication & Custom SMTP Evaluation

- **Current State**: Supabase Auth Email/Password provider is enabled with email confirmation active.
- **External Blocker**: Supabase Free plan's built-in email service is capped at **2 emails per hour** (with a short per-request cooldown such as 9 seconds), which triggers `"Email rate limit exceeded."` during repeated public signups.
- **Why We Do Not Disable Email Verification Permanently**: Keeping email confirmation active protects against spam signups and unverified account abuse in production.
- **Recommended Custom SMTP Options**:
  1. **Resend** (Free tier: 3,000 emails/month, 100/day; native SMTP & API support, fast domain verification).
  2. **Brevo (formerly Sendinblue)** (Free tier: 300 emails/day via SMTP relay, no custom domain strictly required for initial testing).
  3. **Postmark / Amazon SES** (Low-cost transactional delivery for scale).
  - Configuring a custom SMTP provider in **Supabase -> Project Settings -> Authentication -> SMTP Settings** removes the 2 emails/hour built-in cap while preserving full email verification.
