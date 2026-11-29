export type DifficultyLevel = "beginner" | "intermediate" | "advanced";

export type QuestionType =
  | "conceptual"
  | "code-output"
  | "practical-scenario";

export interface AssessmentQuestion {
  id: string;
  skill: string;
  difficulty: DifficultyLevel;
  questionType: QuestionType;
  prompt: string;
  codeSnippet?: string;
  options: [string, string, string, string];
  correctOptionIndex: 0 | 1 | 2 | 3;
  explanation: string;
}

export type SanitizedAssessmentQuestion = Omit<
  AssessmentQuestion,
  "correctOptionIndex" | "explanation"
>;

export const ASSESSMENT_QUESTION_BANK: AssessmentQuestion[] = [
  // TypeScript
  {
    id: "ts-beg-1",
    skill: "TypeScript",
    difficulty: "beginner",
    questionType: "conceptual",
    prompt:
      "Which TypeScript type safely represents a value whose exact shape is not yet known and forces type narrowing before property access?",
    options: ["any", "unknown", "never", "object"],
    correctOptionIndex: 1,
    explanation:
      "`unknown` is type-safe because TypeScript requires narrowing (e.g., `typeof` or type guards) before calling methods or accessing properties, unlike `any`.",
  },
  {
    id: "ts-int-1",
    skill: "TypeScript",
    difficulty: "intermediate",
    questionType: "code-output",
    prompt: "What is the inferred type of `result` in the snippet below?",
    codeSnippet: `type User = { id: string; role: "student" | "mentor" };
function getRole(u: Pick<User, "role">) {
  return u.role;
}
const result = getRole({ role: "student" });`,
    options: [
      "string",
      '"student" | "mentor"',
      '{ role: "student" }',
      "undefined",
    ],
    correctOptionIndex: 1,
    explanation:
      "`Pick<User, \"role\">` extracts `{ role: \"student\" | \"mentor\" }`, so `getRole` returns `\"student\" | \"mentor\"`.",
  },
  {
    id: "ts-adv-1",
    skill: "TypeScript",
    difficulty: "advanced",
    questionType: "practical-scenario",
    prompt:
      "You are validating external JSON from an AI API at runtime. Why is TypeScript's `as MyType` assertion insufficient on its own?",
    options: [
      "Type assertions only work in `.tsx` files",
      "Type assertions are erased at compile time and perform zero runtime validation",
      "Type assertions automatically throw a `TypeError` on mismatch",
      "Type assertions convert JSON strings into objects",
    ],
    correctOptionIndex: 1,
    explanation:
      "TypeScript types are erased during compilation; runtime schema validation (such as Zod `.safeParse()`) is required to verify untrusted external payloads.",
  },

  // JavaScript
  {
    id: "js-beg-1",
    skill: "JavaScript",
    difficulty: "beginner",
    questionType: "code-output",
    prompt: "What does the following JavaScript code log?",
    codeSnippet: `const nums = [1, 2, 3];
const doubled = nums.map((n) => n * 2);
console.log(nums.length, doubled[2]);`,
    options: ["3 6", "6 6", "3 3", "3 undefined"],
    correctOptionIndex: 0,
    explanation:
      "`Array.prototype.map` returns a new array without mutating `nums`, so `nums.length` remains `3` and `doubled[2]` is `6`.",
  },
  {
    id: "js-int-1",
    skill: "JavaScript",
    difficulty: "intermediate",
    questionType: "code-output",
    prompt: "In what order are the letters logged?",
    codeSnippet: `console.log("A");
setTimeout(() => console.log("B"), 0);
Promise.resolve().then(() => console.log("C"));
console.log("D");`,
    options: ["A, B, C, D", "A, D, C, B", "A, D, B, C", "A, C, D, B"],
    correctOptionIndex: 1,
    explanation:
      "Synchronous logs (`A`, `D`) run first, followed by the microtask queue (`Promise.then` -> `C`), and finally the macrotask queue (`setTimeout` -> `B`).",
  },

  // React & Next.js
  {
    id: "react-int-1",
    skill: "React",
    difficulty: "intermediate",
    questionType: "practical-scenario",
    prompt:
      "When rendering a list of items that can be reordered or deleted in React, why should you avoid using the array index as `key`?",
    options: [
      "React throws a syntax error when `key` is a number",
      "Index keys cause React to mismatch component state and DOM nodes when order changes",
      "Index keys disable CSS Flexbox layouts",
      "Index keys prevent `onClick` handlers from firing",
    ],
    correctOptionIndex: 1,
    explanation:
      "Stable unique IDs allow React's reconciliation to track each item accurately across insertions, deletions, and reorders.",
  },
  {
    id: "react-adv-1",
    skill: "React",
    difficulty: "advanced",
    questionType: "code-output",
    prompt:
      "What happens when `incrementTwice` is clicked once in this React component?",
    codeSnippet: `const [count, setCount] = useState(0);
function incrementTwice() {
  setCount(count + 1);
  setCount(count + 1);
}`,
    options: [
      "`count` becomes 2 immediately",
      "`count` becomes 1 because both calls read the same closure value `0`",
      "React throws an infinite loop error",
      "`count` becomes 3",
    ],
    correctOptionIndex: 1,
    explanation:
      "Both `setCount(count + 1)` calls capture `count = 0` from the current render. Functional updates `setCount((c) => c + 1)` are needed to increment twice.",
  },
  {
    id: "next-int-1",
    skill: "Next.js",
    difficulty: "intermediate",
    questionType: "conceptual",
    prompt:
      "In the Next.js App Router, why should secret API keys like `GEMINI_API_KEY` only be accessed in Server Components, Server Actions, or Route Handlers?",
    options: [
      "Client Components cannot import `process`",
      "Code in Client Components is bundled and sent to the browser, exposing any `NEXT_PUBLIC_` or bundled secrets",
      "Route Handlers automatically encrypt environment variables in localStorage",
      "Server Components run inside the browser's Service Worker",
    ],
    correctOptionIndex: 1,
    explanation:
      "Only server-executed code (Server Components, Server Actions, Route Handlers) keeps non-public environment variables off the client bundle.",
  },

  // SQL & PostgreSQL
  {
    id: "sql-beg-1",
    skill: "SQL",
    difficulty: "beginner",
    questionType: "conceptual",
    prompt:
      "Which SQL clause filters grouped aggregate results (such as `COUNT(*) > 3`) after `GROUP BY`?",
    options: ["WHERE", "HAVING", "ORDER BY", "DISTINCT"],
    correctOptionIndex: 1,
    explanation:
      "`WHERE` filters rows before grouping, whereas `HAVING` filters groups after `GROUP BY` and aggregate calculation.",
  },
  {
    id: "sql-int-1",
    skill: "SQL",
    difficulty: "intermediate",
    questionType: "code-output",
    prompt:
      "Given `users(id)` with 3 rows and `profiles(user_id)` with 1 matching row, how many rows does `SELECT u.id FROM users u LEFT JOIN profiles p ON u.id = p.user_id;` return?",
    options: ["1", "2", "3", "4"],
    correctOptionIndex: 2,
    explanation:
      "A `LEFT JOIN` preserves all rows from the left table (`users`), returning `NULL` for unmatched columns from `profiles`.",
  },
  {
    id: "pg-adv-1",
    skill: "PostgreSQL",
    difficulty: "advanced",
    questionType: "practical-scenario",
    prompt:
      "In Supabase PostgreSQL, you enable Row Level Security (RLS) on `student_profiles` without adding any policies. What happens when an authenticated user queries the table?",
    options: [
      "All rows are returned to authenticated users by default",
      "Zero rows are returned / access is denied by default until explicit policies allow it",
      "Only the first row is returned",
      "RLS only applies to `DELETE` statements",
    ],
    correctOptionIndex: 1,
    explanation:
      "When RLS is enabled on a PostgreSQL table, it defaults to deny-all until explicit `CREATE POLICY` rules permit matching rows.",
  },

  // Git & Node.js
  {
    id: "git-beg-1",
    skill: "Git",
    difficulty: "beginner",
    questionType: "practical-scenario",
    prompt:
      "You accidentally created `.env.local` with API keys. What is the safest way to ensure Git never commits it?",
    options: [
      "Rename it to `env.txt` before pushing",
      "Add `.env*` (with `!.env.example` if desired) to `.gitignore` and verify with `git status` before staging",
      "Run `git commit --no-verify`",
      "Store the keys in `package.json` instead",
    ],
    correctOptionIndex: 1,
    explanation:
      "Ignoring `.env*` in `.gitignore` and checking `git status` / `git ls-files` prevents secrets from entering Git history.",
  },
  {
    id: "node-int-1",
    skill: "Node.js",
    difficulty: "intermediate",
    questionType: "conceptual",
    prompt:
      "What is the primary purpose of `AbortSignal.timeout(ms)` when calling an external API from Node.js `fetch`?",
    options: [
      "It retries failed requests automatically",
      "It aborts a hanging request after `ms` milliseconds so the server does not stall indefinitely",
      "It caches the response in memory",
      "It compresses the request body",
    ],
    correctOptionIndex: 1,
    explanation:
      "Setting an abort timeout bounds external API latency and prevents hanging serverless functions.",
  },
  {
    id: "api-beg-1",
    skill: "REST APIs",
    difficulty: "beginner",
    questionType: "conceptual",
    prompt:
      "Which HTTP status code is most appropriate when an unauthenticated user requests a protected API endpoint?",
    options: ["200 OK", "401 Unauthorized", "404 Not Found", "500 Internal Server Error"],
    correctOptionIndex: 1,
    explanation:
      "`401 Unauthorized` indicates missing or invalid authentication credentials.",
  },

  // HTML, CSS, Accessibility & Figma / UX Design
  {
    id: "html-beg-1",
    skill: "HTML",
    difficulty: "beginner",
    questionType: "conceptual",
    prompt:
      "Why is using a `<button>` element preferred over a clickable `<div>` for interactive actions?",
    options: [
      "`<div>` elements cannot have CSS classes",
      "`<button>` provides built-in keyboard focus, Enter/Space activation, and screen-reader semantics",
      "`<button>` automatically submits forms without JavaScript",
      "`<div>` elements cannot be styled with Tailwind",
    ],
    correctOptionIndex: 1,
    explanation:
      "Native `<button>` elements include keyboard accessibility and ARIA role semantics out of the box.",
  },
  {
    id: "css-int-1",
    skill: "CSS",
    difficulty: "intermediate",
    questionType: "practical-scenario",
    prompt:
      "In CSS Grid, which track definition creates 3 equal-width columns that shrink cleanly without overflowing their container?",
    options: [
      "grid-template-columns: 33% 33% 33%;",
      "grid-template-columns: repeat(3, minmax(0, 1fr));",
      "grid-template-columns: auto auto auto;",
      "grid-template-columns: 100px 100px 100px;",
    ],
    correctOptionIndex: 1,
    explanation:
      "`minmax(0, 1fr)` allows grid tracks to shrink below their intrinsic content width, preventing horizontal overflow.",
  },
  {
    id: "a11y-int-1",
    skill: "Accessibility",
    difficulty: "intermediate",
    questionType: "practical-scenario",
    prompt:
      "When a sidebar collapses to icon-only buttons and links, what is required so screen-reader users still understand each destination?",
    options: [
      "Increase the icon size to 32px",
      "Provide an accessible name via `aria-label` or `sr-only` text",
      "Add a `data-testid` attribute",
      "Use a `<span>` instead of a `<Link>`",
    ],
    correctOptionIndex: 1,
    explanation:
      "Icon-only links and buttons need explicit `aria-label` or visually hidden `sr-only` text for assistive technologies.",
  },
  {
    id: "figma-beg-1",
    skill: "Figma",
    difficulty: "beginner",
    questionType: "conceptual",
    prompt:
      "In Figma, what is the main benefit of using Auto Layout on a card or button component?",
    options: [
      "It exports the design directly to PostgreSQL",
      "It automatically adjusts spacing and alignment as text or child elements resize",
      "It converts raster images into SVGs",
      "It disables responsive breakpoints",
    ],
    correctOptionIndex: 1,
    explanation:
      "Auto Layout behaves like Flexbox, keeping padding, gaps, and alignment consistent when content changes.",
  },
  {
    id: "ux-int-1",
    skill: "UX Design",
    difficulty: "intermediate",
    questionType: "practical-scenario",
    prompt:
      "A student lands on a new dashboard before completing onboarding. What is the clearest UX pattern?",
    options: [
      "Show fabricated placeholder metrics so the page looks busy",
      "Display an honest empty state explaining what is missing and a primary CTA to start onboarding",
      "Hide the navigation bar completely",
      "Log the user out automatically",
    ],
    correctOptionIndex: 1,
    explanation:
      "Honest empty states build trust and guide users directly to the next meaningful action without misleading data.",
  },

  // Python, ML, PyTorch, Pandas, Statistics, Data Analysis, Visualization, Excel
  {
    id: "py-beg-1",
    skill: "Python",
    difficulty: "beginner",
    questionType: "code-output",
    prompt: "What is the output of the following Python code?",
    codeSnippet: `scores = [70, 85, 90]
high = [s for s in scores if s >= 85]
print(len(high), high[0])`,
    options: ["3 70", "2 85", "2 90", "1 85"],
    correctOptionIndex: 1,
    explanation:
      "The list comprehension keeps `[85, 90]`, which has length `2` and first element `85`.",
  },
  {
    id: "py-int-1",
    skill: "Python",
    difficulty: "intermediate",
    questionType: "code-output",
    prompt: "What does `counts.get('sql', 0)` return if `counts = {'python': 3}`?",
    options: ["KeyError", "None", "0", "'sql'"],
    correctOptionIndex: 2,
    explanation:
      "`dict.get(key, default)` safely returns the fallback `0` instead of raising a `KeyError`.",
  },
  {
    id: "ml-int-1",
    skill: "Machine Learning",
    difficulty: "intermediate",
    questionType: "practical-scenario",
    prompt:
      "Your model achieves 99% accuracy on training data but only 62% on validation data. What is the most likely issue?",
    options: [
      "Underfitting",
      "Overfitting",
      "Data normalization was applied too early",
      "Too many test samples",
    ],
    correctOptionIndex: 1,
    explanation:
      "A large gap between high training accuracy and low validation accuracy is the classic signature of overfitting.",
  },
  {
    id: "pytorch-adv-1",
    skill: "PyTorch",
    difficulty: "advanced",
    questionType: "code-output",
    prompt:
      "Why do we call `optimizer.zero_grad()` before `loss.backward()` in a PyTorch training loop?",
    options: [
      "To reset model weights to zero every epoch",
      "Because PyTorch accumulates gradients by default across backward passes",
      "To move tensors from CPU to GPU",
      "To freeze batch normalization layers",
    ],
    correctOptionIndex: 1,
    explanation:
      "PyTorch sums gradients into `.grad` buffers by default; zeroing them prevents gradients from previous batches from accumulating.",
  },
  {
    id: "stats-beg-1",
    skill: "Statistics",
    difficulty: "beginner",
    questionType: "conceptual",
    prompt:
      "Which measure of central tendency is least affected by extreme outlier salaries in a dataset?",
    options: ["Mean", "Median", "Range", "Variance"],
    correctOptionIndex: 1,
    explanation:
      "The median depends on rank order rather than magnitude, making it robust to extreme outliers.",
  },
  {
    id: "pandas-int-1",
    skill: "Pandas",
    difficulty: "intermediate",
    questionType: "code-output",
    prompt:
      "In Pandas, which method removes rows where the `'email'` column is missing (`NaN`)?",
    options: [
      "df.fillna('email')",
      "df.dropna(subset=['email'])",
      "df.drop_duplicates('email')",
      "df.isna('email')",
    ],
    correctOptionIndex: 1,
    explanation:
      "`df.dropna(subset=['email'])` drops only rows with missing values in the `'email'` column.",
  },
  {
    id: "viz-beg-1",
    skill: "Data Visualization",
    difficulty: "beginner",
    questionType: "practical-scenario",
    prompt:
      "Which chart type is best for comparing monthly signups over 12 consecutive months?",
    options: ["Pie chart", "Line chart", "Scatter plot with no axes", "Radar chart"],
    correctOptionIndex: 1,
    explanation:
      "Line charts clearly show trends and continuity across ordered time intervals.",
  },
  {
    id: "excel-beg-1",
    skill: "Excel",
    difficulty: "beginner",
    questionType: "conceptual",
    prompt:
      "Which Excel function looks up a value in one column and returns a corresponding value from another column with cleaner defaults than `VLOOKUP`?",
    options: ["CONCAT", "XLOOKUP", "SUMIF", "COUNTBLANK"],
    correctOptionIndex: 1,
    explanation:
      "`XLOOKUP` supports left-or-right lookups and exact match by default.",
  },
  {
    id: "da-int-1",
    skill: "Data Analysis",
    difficulty: "intermediate",
    questionType: "practical-scenario",
    prompt:
      "Daily active users increased by 20% after a homepage redesign, but conversion rate dropped by 15%. What should an analyst check first?",
    options: [
      "Delete the old analytics table",
      "Segment traffic sources and funnel steps to see if low-intent traffic or a broken CTA caused the drop",
      "Ignore conversion rate because DAU grew",
      "Change the chart color palette",
    ],
    correctOptionIndex: 1,
    explanation:
      "Funnel and traffic-source segmentation separates acquisition mix shifts from usability regressions.",
  },

  // Cloud, DevOps, Linux, Docker, CI/CD, AWS, Networking
  {
    id: "linux-beg-1",
    skill: "Linux",
    difficulty: "beginner",
    questionType: "conceptual",
    prompt:
      "Which Linux command searches recursively for a text pattern inside files in a directory?",
    options: ["chmod", "grep -rn", "mkdir -p", "df -h"],
    correctOptionIndex: 1,
    explanation:
      "`grep -rn` searches recursively (`-r`) and prints matching line numbers (`-n`).",
  },
  {
    id: "docker-int-1",
    skill: "Docker",
    difficulty: "intermediate",
    questionType: "practical-scenario",
    prompt:
      "In a `Dockerfile` for a Node.js app, why should `COPY package*.json ./` and `npm ci` come before `COPY . .`?",
    options: [
      "Docker fails if `package.json` is copied last",
      "To leverage Docker layer caching so dependencies are not reinstalled when only application source files change",
      "To reduce the Node.js version",
      "To automatically push the image to Docker Hub",
    ],
    correctOptionIndex: 1,
    explanation:
      "Ordering rarely-changed dependency manifests before frequently-changed source code maximizes build cache hits.",
  },
  {
    id: "cicd-int-1",
    skill: "CI/CD",
    difficulty: "intermediate",
    questionType: "practical-scenario",
    prompt:
      "What is the primary goal of running lint, typecheck, and build checks in a CI pipeline before merging to `main`?",
    options: [
      "To increase hosting costs",
      "To catch regressions, type errors, and broken builds automatically before production deployment",
      "To bypass code review",
      "To store user passwords in Git",
    ],
    correctOptionIndex: 1,
    explanation:
      "Automated CI gates prevent broken code from reaching the production branch.",
  },
  {
    id: "aws-int-1",
    skill: "AWS",
    difficulty: "intermediate",
    questionType: "conceptual",
    prompt:
      "Which AWS principle states that an IAM role should only be granted the minimum permissions required to perform its task?",
    options: [
      "High Availability",
      "Principle of Least Privilege",
      "Vertical Scaling",
      "Eventual Consistency",
    ],
    correctOptionIndex: 1,
    explanation:
      "Least privilege limits blast radius if credentials or a service are compromised.",
  },
  {
    id: "net-beg-1",
    skill: "Networking",
    difficulty: "beginner",
    questionType: "conceptual",
    prompt:
      "Which protocol resolves a human-readable domain name like `careeros-ai-gold.vercel.app` to an IP address?",
    options: ["SSH", "DNS", "SMTP", "ICMP"],
    correctOptionIndex: 1,
    explanation:
      "DNS (Domain Name System) translates domain names into IP addresses.",
  },

  // Cybersecurity
  {
    id: "sec-beg-1",
    skill: "Security Fundamentals",
    difficulty: "beginner",
    questionType: "conceptual",
    prompt:
      "Why should passwords never be stored in plaintext in a database?",
    options: [
      "Plaintext passwords take too much disk space",
      "If the database is leaked, attackers immediately gain every user's password; salted cryptographic hashing protects them",
      "PostgreSQL cannot index plaintext strings",
      "Browsers reject plaintext responses",
    ],
    correctOptionIndex: 1,
    explanation:
      "Salted slow hashing (e.g., bcrypt/Argon2) ensures leaked password hashes cannot be trivially reversed.",
  },
  {
    id: "threat-int-1",
    skill: "Threat Analysis",
    difficulty: "intermediate",
    questionType: "practical-scenario",
    prompt:
      "A student dashboard lets users submit a `next` query parameter for post-login redirects. What vulnerability arises if you redirect to any arbitrary external URL in `next`?",
    options: [
      "SQL Injection",
      "Open Redirect",
      "Buffer Overflow",
      "DNS Poisoning",
    ],
    correctOptionIndex: 1,
    explanation:
      "Unvalidated redirect targets enable Open Redirect phishing attacks; `next` should be restricted to relative paths starting with `/` (and not `//`).",
  },

  // Product Management & Communication
  {
    id: "pm-beg-1",
    skill: "Product Strategy",
    difficulty: "beginner",
    questionType: "conceptual",
    prompt:
      "When prioritizing features for a hackathon MVP, what does the RICE framework evaluate?",
    options: [
      "Revenue, Infrastructure, Code, Errors",
      "Reach, Impact, Confidence, Effort",
      "Risk, Iteration, Cost, Execution",
      "Roadmap, Inputs, Customers, Engineering",
    ],
    correctOptionIndex: 1,
    explanation:
      "RICE scores initiatives by Reach, Impact, and Confidence divided by Effort.",
  },
  {
    id: "ur-int-1",
    skill: "User Research",
    difficulty: "intermediate",
    questionType: "practical-scenario",
    prompt:
      "During user interviews, which question yields the most reliable insight into student career confusion?",
    options: [
      '"Would you pay $20/month for an AI career app?"',
      '"Tell me about the last time you tried to decide what skill or project to work on next—what did you do?"',
      '"Do you agree our theme looks great?"',
      '"Should we add 50 more charts?"',
    ],
    correctOptionIndex: 1,
    explanation:
      "Asking about specific past behavior avoids hypothetical bias and reveals real friction points.",
  },
  {
    id: "road-int-1",
    skill: "Roadmapping",
    difficulty: "intermediate",
    questionType: "conceptual",
    prompt:
      "Why is an outcome-based roadmap preferred over a pure feature-date checklist?",
    options: [
      "It removes the need for engineering estimates",
      "It aligns teams around measurable user/business problems rather than shipping arbitrary outputs",
      "It prevents user feedback",
      "It eliminates QA testing",
    ],
    correctOptionIndex: 1,
    explanation:
      "Outcome-based roadmaps focus on solving user problems and validating impact.",
  },
  {
    id: "comm-beg-1",
    skill: "Communication",
    difficulty: "beginner",
    questionType: "practical-scenario",
    prompt:
      "When presenting a technical project to non-technical stakeholders, what should you lead with?",
    options: [
      "Every dependency version in `package-lock.json`",
      "The user problem solved, measurable impact, and a concise summary of trade-offs",
      "Raw database migration logs",
      "Compiler warnings",
    ],
    correctOptionIndex: 1,
    explanation:
      "Leading with problem, impact, and key trade-offs keeps communication clear and decision-oriented.",
  },
];
