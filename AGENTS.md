<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## CareerOS AI — Permanent Project Instructions

### Product Vision
- Build a functional, personalised AI-powered career development platform that guides students from career confusion to career readiness.
- Preserve the existing Emerald Intelligence theme (`#123F3A`, `#267D68`, `#DDE9DF`, `#F3EFE5`, `#D5A14A`), architecture, GitHub repository (`ammuelsa17-ui/careeros-ai`), Supabase project (`tzupqbcwbjtmesmqbzty`), and Vercel deployment (`https://careeros-ai-gold.vercel.app/`).

### Implementation Roadmap (Sequential)
1. Project initialization.
2. Premium UI/UX.
3. Authentication, database and student onboarding.
4. Career discovery.
5. Skill assessment.
6. AI-powered skill gap analysis.
7. Personalised adaptive learning roadmap.
8. Practical project recommendations.
9. Progress tracking.
10. Career Digital Twin.
11. Interview preparation.
12. Final testing, documentation and submission.

Implement sequentially according to user instructions and available hackathon time. Do not arbitrarily remove planned features or restrict the product to three modules. Complete and verify each stage before proceeding.

### Hackathon Evaluation Standards
- **Personalisation**: Recommendations based on actual student profiles, skills, interests and career goals.
- **AI effectiveness**: Meaningful AI integration, not a generic chatbot wrapper. Validate AI outputs and handle API failures gracefully.
- **Practical value**: Realistic learning tasks, resources, milestones and projects.
- **User experience**: Intuitive, responsive and accessible interfaces.
- **Adaptability**: Recommendations that evolve with assessment results and learning progress.
- **Innovation**: Career Digital Twin based on actual student data and explainable readiness calculations.

### Engineering & Documentation Standards
- Write clean, understandable and maintainable code; avoid unnecessary dependencies, duplicate code and overengineering.
- Never fabricate functionality, statistics, AI responses, demo video links or test results.
- Explain important technical decisions, algorithms and scoring formulas in `docs/` and link from `README.md`.
- Protect user data and credentials: maintain RLS, server-side validation, and never commit secrets.
- Disclose AI tools, runtime models, APIs and third-party services in `README.md`.
- Minimize unnecessary token consumption, browser agent calls and repeated work.

### Stage Completion Protocol
1. Understand requirements and implement only requested functionality.
2. Test success and failure scenarios; run `npm run lint`, `npx tsc --noEmit`, and `npm run build`.
3. Verify functionality, security, and production deployment.
4. Update `README.md` and `docs/`, then commit and push verified changes.
