import { UNDECIDED_CAREER_VALUE } from "@/schemas/profile";
import type { StudentProfile } from "@/types/profile";
import { CAREER_PATHS, type CareerPathDefinition } from "./career-paths";

export interface CompatibilityBreakdown {
  skillScore: number;
  interestScore: number;
  aspirationScore: number;
  totalScore: number;
  matchedCoreSkills: string[];
  matchedSecondarySkills: string[];
  missingCoreSkills: string[];
  matchedInterests: string[];
  isAspirationMatch: boolean;
}

export interface EvaluatedCareerPath {
  career: CareerPathDefinition;
  compatibility: CompatibilityBreakdown;
}

const SKILL_ALIASES: Record<string, string[]> = {
  js: ["javascript"],
  ts: ["typescript"],
  ml: ["machine learning"],
  ai: ["artificial intelligence", "machine learning"],
  postgres: ["postgresql", "sql"],
  postgresql: ["sql"],
  nextjs: ["next.js"],
  "next js": ["next.js"],
  reactjs: ["react"],
  nodejs: ["node.js"],
  "node js": ["node.js"],
  tailwind: ["tailwind css"],
  ux: ["ux design"],
  ui: ["ui engineering", "ux design"],
  pm: ["product management", "product strategy"],
  devops: ["cloud & devops", "ci/cd"],
};

function normalizeToken(value: string): string {
  return value.trim().toLowerCase();
}

function expandSkillTokens(skills: string[]): Set<string> {
  const tokens = new Set<string>();
  for (const raw of skills) {
    const normalized = normalizeToken(raw);
    if (!normalized) continue;
    tokens.add(normalized);
    const aliases = SKILL_ALIASES[normalized];
    if (aliases) {
      for (const alias of aliases) {
        tokens.add(alias);
      }
    }
  }
  return tokens;
}

function matchesToken(candidate: string, studentTokens: Set<string>): boolean {
  const normCandidate = normalizeToken(candidate);
  if (studentTokens.has(normCandidate)) return true;

  for (const token of studentTokens) {
    if (
      token.length >= 3 &&
      (normCandidate.includes(token) || token.includes(normCandidate))
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Deterministic, explainable compatibility scoring (0–100):
 * - Skill Overlap (0–55 pts): core skills weighted 2x, secondary skills weighted 1x.
 * - Interest Alignment (0–30 pts): overlap with career interest tags (up to 3 matches for full 30 pts).
 * - Aspiration Fit (0–15 pts): 15 pts for direct/partial target match, 8 pts neutral baseline if Undecided.
 */
export function evaluateCareerCompatibility(
  profile: Pick<StudentProfile, "skills" | "interests" | "targetCareer">,
  career: CareerPathDefinition
): CompatibilityBreakdown {
  const studentSkillTokens = expandSkillTokens(profile.skills);
  const studentInterestTokens = new Set(
    profile.interests.map(normalizeToken).filter(Boolean)
  );

  const matchedCoreSkills = career.coreSkills.filter((skill) =>
    matchesToken(skill, studentSkillTokens)
  );
  const matchedSecondarySkills = career.secondarySkills.filter((skill) =>
    matchesToken(skill, studentSkillTokens)
  );
  const missingCoreSkills = career.coreSkills.filter(
    (skill) => !matchesToken(skill, studentSkillTokens)
  );

  const maxSkillWeight =
    career.coreSkills.length * 2 + career.secondarySkills.length;
  const earnedSkillWeight =
    matchedCoreSkills.length * 2 + matchedSecondarySkills.length;
  const skillScore =
    maxSkillWeight > 0
      ? Math.round((earnedSkillWeight / maxSkillWeight) * 55)
      : 0;

  const matchedInterests = career.interestTags.filter((tag) =>
    matchesToken(tag, studentInterestTokens)
  );
  const interestDenominator = Math.min(3, career.interestTags.length);
  const interestScore =
    interestDenominator > 0
      ? Math.round(
          (Math.min(matchedInterests.length, interestDenominator) /
            interestDenominator) *
            30
        )
      : 0;

  const normalizedAspiration = normalizeToken(profile.targetCareer);
  const isUndecided =
    !normalizedAspiration ||
    normalizedAspiration === normalizeToken(UNDECIDED_CAREER_VALUE) ||
    normalizedAspiration.includes("undecided");

  let aspirationScore = 0;
  let isAspirationMatch = false;

  if (isUndecided) {
    aspirationScore = 8;
  } else {
    const titleNorm = normalizeToken(career.title);
    const categoryNorm = normalizeToken(career.category);
    const titleWords = titleNorm.split(/[\s/&]+/).filter((w) => w.length >= 3);
    const matchesTitle =
      titleNorm.includes(normalizedAspiration) ||
      normalizedAspiration.includes(titleNorm) ||
      categoryNorm.includes(normalizedAspiration) ||
      titleWords.some((word) => normalizedAspiration.includes(word));

    if (matchesTitle) {
      aspirationScore = 15;
      isAspirationMatch = true;
    }
  }

  const totalScore = Math.min(
    100,
    skillScore + interestScore + aspirationScore
  );

  return {
    skillScore,
    interestScore,
    aspirationScore,
    totalScore,
    matchedCoreSkills,
    matchedSecondarySkills,
    missingCoreSkills,
    matchedInterests,
    isAspirationMatch,
  };
}

export function rankAllCareerPaths(
  profile: Pick<StudentProfile, "skills" | "interests" | "targetCareer">
): EvaluatedCareerPath[] {
  return CAREER_PATHS.map((career) => ({
    career,
    compatibility: evaluateCareerCompatibility(profile, career),
  })).sort((a, b) => {
    if (b.compatibility.totalScore !== a.compatibility.totalScore) {
      return b.compatibility.totalScore - a.compatibility.totalScore;
    }
    return b.compatibility.matchedCoreSkills.length - a.compatibility.matchedCoreSkills.length;
  });
}
