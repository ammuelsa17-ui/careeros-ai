import type { CompetencyLevel } from "./assessment-engine";
import type { CareerPathDefinition } from "./career-paths";
import type { SkillAssessmentRecord } from "@/services/db/assessments";
import type { StudentProfile } from "@/types/profile";

export type GapClassification =
  | "Proficient"
  | "Developing"
  | "Missing"
  | "Unassessed";

export type GapPriority = "none" | "low" | "medium" | "high" | "verify";

export interface CompetencyGapItem {
  skill: string;
  tier: "core" | "secondary";
  requiredTargetPct: number;
  demonstratedScore: number | null;
  assessmentLevel: CompetencyLevel;
  classification: GapClassification;
  priority: GapPriority;
  selfReported: boolean;
  gapPoints: number;
}

export interface DeterministicSkillGapSummary {
  careerId: string;
  careerTitle: string;
  assessmentId: string | null;
  assessmentScore: number | null;
  demonstratedReadinessPct: number;
  proficientCount: number;
  developingCount: number;
  missingCount: number;
  unassessedCount: number;
  items: CompetencyGapItem[];
  priorityGaps: CompetencyGapItem[];
  unassessedSkills: CompetencyGapItem[];
}

function normalizeSkill(skill: string): string {
  return skill.trim().toLowerCase();
}

const PRIORITY_RANK: Record<GapPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
  verify: 3,
  none: 4,
};

/**
 * Deterministic Skill Gap Calculation (documented in docs/skill-gap-analysis.md):
 * - Compares career coreSkills (required target: 80%, weight 2) and secondarySkills (required target: 65%, weight 1)
 *   against the latest assessment's competency_results.
 * - Proficient (>= 80%): classification = "Proficient", priority = "none", gapPoints = 0
 * - Developing (50–79%): classification = "Developing", priority = "medium" (core) / "low" (secondary)
 * - Foundational (< 50%): classification = "Missing", priority = "high" (core) / "medium" (secondary)
 * - Not Assessed (0 questions answered): classification = "Unassessed", priority = "verify"
 *   Unassessed skills are NEVER treated as proven weaknesses or counted as 0% failures.
 * - demonstratedReadinessPct: weighted readiness across ASSESSED skills only (0 if none assessed).
 */
export function computeDeterministicSkillGaps(params: {
  career: CareerPathDefinition;
  profile: StudentProfile;
  latestAssessment: SkillAssessmentRecord | null;
}): DeterministicSkillGapSummary {
  const reportedSet = new Set(params.profile.skills.map(normalizeSkill));
  const assessedBySkill = new Map(
    (params.latestAssessment?.competencyResults ?? []).map((c) => [
      normalizeSkill(c.skill),
      c,
    ])
  );

  const requiredSkills: Array<{ skill: string; tier: "core" | "secondary" }> = [
    ...params.career.coreSkills.map((skill) => ({
      skill,
      tier: "core" as const,
    })),
    ...params.career.secondarySkills.map((skill) => ({
      skill,
      tier: "secondary" as const,
    })),
  ];

  const items: CompetencyGapItem[] = [];
  let assessedWeightTotal = 0;
  let assessedScoreWeighted = 0;

  for (const req of requiredSkills) {
    const key = normalizeSkill(req.skill);
    const comp = assessedBySkill.get(key);
    const selfReported = reportedSet.has(key);
    const requiredTargetPct = req.tier === "core" ? 80 : 65;

    if (!comp || comp.level === "Not Assessed" || comp.score === null) {
      items.push({
        skill: req.skill,
        tier: req.tier,
        requiredTargetPct,
        demonstratedScore: null,
        assessmentLevel: "Not Assessed",
        classification: "Unassessed",
        priority: "verify",
        selfReported,
        gapPoints: 0,
      });
      continue;
    }

    const weight = req.tier === "core" ? 2 : 1;
    assessedWeightTotal += weight;
    assessedScoreWeighted += comp.score * weight;

    let classification: GapClassification;
    let priority: GapPriority;

    if (comp.level === "Proficient") {
      classification = "Proficient";
      priority = "none";
    } else if (comp.level === "Developing") {
      classification = "Developing";
      priority = req.tier === "core" ? "medium" : "low";
    } else {
      classification = "Missing";
      priority = req.tier === "core" ? "high" : "medium";
    }

    const gapPoints = Math.max(0, requiredTargetPct - comp.score);

    items.push({
      skill: req.skill,
      tier: req.tier,
      requiredTargetPct,
      demonstratedScore: comp.score,
      assessmentLevel: comp.level,
      classification,
      priority,
      selfReported,
      gapPoints,
    });
  }

  items.sort((a, b) => {
    const pDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    if (pDiff !== 0) return pDiff;
    if (a.tier !== b.tier) return a.tier === "core" ? -1 : 1;
    return b.gapPoints - a.gapPoints;
  });

  const demonstratedReadinessPct =
    assessedWeightTotal > 0
      ? Math.round(assessedScoreWeighted / assessedWeightTotal)
      : 0;

  return {
    careerId: params.career.id,
    careerTitle: params.career.title,
    assessmentId: params.latestAssessment?.id ?? null,
    assessmentScore: params.latestAssessment?.overallScore ?? null,
    demonstratedReadinessPct,
    proficientCount: items.filter((i) => i.classification === "Proficient")
      .length,
    developingCount: items.filter((i) => i.classification === "Developing")
      .length,
    missingCount: items.filter((i) => i.classification === "Missing").length,
    unassessedCount: items.filter((i) => i.classification === "Unassessed")
      .length,
    items,
    priorityGaps: items.filter(
      (i) => i.classification === "Missing" || i.classification === "Developing"
    ),
    unassessedSkills: items.filter((i) => i.classification === "Unassessed"),
  };
}
