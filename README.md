# CareerOS AI

**From Career Confusion to Career Readiness.**

AI-powered adaptive career intelligence and development platform for students, built for the UnsaidTalks hackathon.

## Tech Stack

- **Framework:** Next.js (App Router) with TypeScript (strict mode)
- **Styling & UI:** Tailwind CSS v4, shadcn/ui, Lucide Icons, `next-themes`
- **Validation:** Zod

## Project Structure

```text
src/
├── app/            # Next.js App Router pages and layouts
├── components/     # Reusable UI, layout, and provider components
│   ├── layout/
│   ├── providers/
│   └── ui/         # shadcn/ui components
├── lib/            # Shared utilities and helpers
├── schemas/        # Zod validation schemas
├── services/       # Domain and external service layers
│   ├── ai/
│   └── db/
└── types/          # Shared TypeScript definitions
```

## Local Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create your local environment file from `.env.example`:

   ```bash
   cp .env.example .env.local
   ```

3. Start the development server:

   ```bash
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Available Scripts

- `npm run dev` — Start the Next.js development server
- `npm run build` — Create an optimized production build
- `npm run start` — Start the production server
- `npm run lint` — Run ESLint checks
- `npx tsc --noEmit` — Run TypeScript type checking
