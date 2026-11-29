import { createHash } from "node:crypto";
import type { UnifiedCareerReadiness } from "@/services/db/readiness";

export interface WhatIfScenario {
  id: string;
  label: string;
  assumption: string;
  currentReadinessPct: number;
  projectedReadinessPct: number;
  deltaPct: number;
}

export interface DigitalTwinSnapshot {
  careerTitle: string;
  verifiedReadinessPct: number;
  assessmentCoveragePct: number;
  roadmapCompletionPct: number;
  completedMilestonesCount: number;
  totalMilestonesCount: number;
  verifiedProficientSkills: string[];
  priorityGapSkills: string[];
  unassessedSkills: string[];
  whatIfScenarios: WhatIfScenario[];
}

export function computeConnectedInputSignature(parts: Record<string, unknown>): string {
  return createHash("sha256").update(JSON.stringify(parts)).digest("hex").slice(0, 16);
}

export function buildDigitalTwinSnapshot(
  readiness: UnifiedCareerReadiness
): DigitalTwinSnapshot {
  const gapSummary = readiness.gapSummary;
  const items = gapSummary?.items ?? [];
  const currentReadiness = gapSummary?.demonstratedReadinessPct ?? 0;

  const verifiedProficientSkills = items
    .filter((i) => i.classification === "Proficient")
    .map((i) => i.skill);
  const priorityGapSkills = (gapSummary?.priorityGaps ?? []).map((g) => g.skill);
  const unassessedSkills = (gapSummary?.unassessedSkills ?? []).map(
    (u) => u.skill
  );

  const whatIfScenarios: WhatIfScenario[] = [];

  // Scenario 1: Close top priority gap to its target score
  const topGap = gapSummary?.priorityGaps[0] ?? null;
  if (topGap && gapSummary) {
    let totalWeight = 0;
    let projectedWeighted = 0;
    for (const item of items) {
      if (item.demonstratedScore === null) continue;
      const w = item.tier === "core" ? 2 : 1;
      totalWeight += w;
      const score =
        item.skill === topGap.skill
          ? Math.max(item.demonstratedScore, item.requiredTargetPct)
          : item.demonstratedScore;
      projectedWeighted += score * w;
    }
    const projectedPct =
      totalWeight > 0 ? Math.round(projectedWeighted / totalWeight) : currentReadiness;
    whatIfScenarios.push({
      id: "close-top-gap",
      label: `Close ${topGap.skill} gap to ${topGap.requiredTargetPct}% target`,
      assumption: `Assumes ${topGap.skill} improves from ${topGap.demonstratedScore ?? 0}% to ${topGap.requiredTargetPct}% with other assessed skills unchanged.`,
      currentReadinessPct: currentReadiness,
      projectedReadinessPct: projectedPct,
      deltaPct: Math.max(0, projectedPct - currentReadiness),
    });
  }

  // Scenario 2: Close all priority gaps to target
  if ((gapSummary?.priorityGaps.length ?? 0) > 1 && gapSummary) {
    let totalWeight = 0;
    let projectedWeighted = 0;
    for (const item of items) {
      if (item.demonstratedScore === null) continue;
      const w = item.tier === "core" ? 2 : 1;
      totalWeight += w;
      const score = Math.max(item.demonstratedScore, item.requiredTargetPct);
      projectedWeighted += score * w;
    }
    const projectedPct =
      totalWeight > 0 ? Math.round(projectedWeighted / totalWeight) : currentReadiness;
    whatIfScenarios.push({
      id: "close-all-gaps",
      label: `Close all ${gapSummary.priorityGaps.length} priority skill gaps`,
      assumption:
        "Assumes every assessed Developing/Missing competency reaches its target benchmark (unassessed skills remain excluded until verified).",
      currentReadinessPct: currentReadiness,
      projectedReadinessPct: projectedPct,
      deltaPct: Math.max(0, projectedPct - currentReadiness),
    });
  }

  return {
    careerTitle: readiness.careerTitle,
    verifiedReadinessPct: currentReadiness,
    assessmentCoveragePct: readiness.coverageMetrics?.assessmentCoveragePct ?? 0,
    roadmapCompletionPct: readiness.roadmapProgress.completionPercentage,
    completedMilestonesCount: readiness.roadmapProgress.completedCount,
    totalMilestonesCount: readiness.roadmapProgress.totalMilestones,
    verifiedProficientSkills,
    priorityGapSkills,
    unassessedSkills,
    whatIfScenarios,
  };
}
