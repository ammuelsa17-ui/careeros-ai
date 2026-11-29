import { defineConfig, globalIgnores } from "eslint/config";
import next from "eslint-config-next";

export default defineConfig([
  ...next,
  {
    files: ["src/**/*.ts", "src/**/*.tsx"],
    // Add any project-specific ESLint overrides here if needed.
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "dist-tests/**",
    "scratch/**",
  ]),
]);
