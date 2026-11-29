import type { DeterministicSkillGapSummary } from "./skill-gap-engine";
import { getVerifiedResourcesForSkill, type CuratedResource } from "./roadmap-resources";

export interface RoadmapMilestone {
  milestoneKey: string;
  weekNumber: number;
  skill: string;
  title: string;
  topics: string[];
  practicalExercise: string;
  assessmentCheckpoint: string;
  estimatedHours: number;
  resources: CuratedResource[];
}

export interface RoadmapPhase {
  phaseNumber: number;
  phaseTitle: string;
  phaseGoal: string;
  milestones: RoadmapMilestone[];
}

export interface WorkloadValidation {
  weeklyLearningHours: number;
  targetTimeline: string;
  targetWeeks: number;
  totalEstimatedHours: number;
  totalAvailableHours: number;
  isTimelineRealistic: boolean;
  warningMessage: string | null;
}

export interface CoverageMetrics {
  assessedSkillsCount: number;
  totalRequiredSkillsCount: number;
  assessmentCoveragePct: number;
  demonstratedReadinessPct: number;
}

export interface RoadmapVersionDiff {
  previousVersion: number;
  addedMilestones: string[];
  removedMilestones: string[];
  preservedCompletedCount: number;
  changeReason: string;
}

export interface PersistedRoadmapData {
  careerId: string;
  careerTitle: string;
  phases: RoadmapPhase[];
  workloadValidation: WorkloadValidation;
  coverageMetrics: CoverageMetrics;
  versionDiff: RoadmapVersionDiff | null;
}

const TIMELINE_TO_WEEKS: Record<string, number> = {
  "Within 3 months": 12,
  "3–6 months": 20,
  "6–12 months": 36,
  "1–2 years": 52,
  "Exploring flexibly": 16,
};

export function resolveTargetWeeks(targetTimeline: string): number {
  return TIMELINE_TO_WEEKS[targetTimeline] ?? 16;
}

export function computeCoverageMetrics(
  gapSummary: DeterministicSkillGapSummary
): CoverageMetrics {
  const totalRequiredSkillsCount = gapSummary.items.length;
  const assessedSkillsCount =
    totalRequiredSkillsCount - gapSummary.unassessedCount;
  const assessmentCoveragePct =
    totalRequiredSkillsCount > 0
      ? Math.round((assessedSkillsCount / totalRequiredSkillsCount) * 100)
      : 0;

  return {
    assessedSkillsCount,
    totalRequiredSkillsCount,
    assessmentCoveragePct,
    demonstratedReadinessPct: gapSummary.demonstratedReadinessPct,
  };
}

export function validateRoadmapWorkload(params: {
  phases: RoadmapPhase[];
  weeklyLearningHours: number;
  targetTimeline: string;
}): { normalizedPhases: RoadmapPhase[]; validation: WorkloadValidation } {
  const targetWeeks = resolveTargetWeeks(params.targetTimeline);
  const totalAvailableHours = params.weeklyLearningHours * targetWeeks;

  let totalEstimatedHours = 0;
  let weekCursor = 1;

  const normalizedPhases = params.phases.map((phase) => ({
    ...phase,
    milestones: phase.milestones.map((m) => {
      // Programmatically clamp each weekly milestone to the student's available weekly hours
      const clampedHours = Math.max(
        1,
        Math.min(m.estimatedHours, params.weeklyLearningHours)
      );
      totalEstimatedHours += clampedHours;
      const assignedWeek = weekCursor++;
      return {
        ...m,
        weekNumber: assignedWeek,
        estimatedHours: clampedHours,
        resources:
          m.resources.length > 0
            ? m.resources
            : getVerifiedResourcesForSkill(m.skill),
      };
    }),
  }));

  const totalMilestones = weekCursor - 1;
  const isTimelineRealistic =
    totalEstimatedHours <= totalAvailableHours && totalMilestones <= targetWeeks;

  let warningMessage: string | null = null;
  if (!isTimelineRealistic) {
    const recommendedWeeks = Math.ceil(
      totalEstimatedHours / Math.max(1, params.weeklyLearningHours)
    );
    warningMessage = `Your current pace (${params.weeklyLearningHours} hrs/week over ${targetWeeks} weeks = ${totalAvailableHours} hrs) is tight for ${totalMilestones} milestones (${totalEstimatedHours} hrs). Consider extending your timeline to ~${recommendedWeeks} weeks or increasing weekly learning hours.`;
  }

  return {
    normalizedPhases,
    validation: {
      weeklyLearningHours: params.weeklyLearningHours,
      targetTimeline: params.targetTimeline,
      targetWeeks,
      totalEstimatedHours,
      totalAvailableHours,
      isTimelineRealistic,
      warningMessage,
    },
  };
}

export function computeRoadmapDiff(params: {
  previousVersion: number;
  previousData: PersistedRoadmapData;
  nextPhases: RoadmapPhase[];
  preservedCompletedKeys: string[];
  changeReason: string;
}): RoadmapVersionDiff {
  const prevMilestones = params.previousData.phases.flatMap((p) => p.milestones);
  const nextMilestones = params.nextPhases.flatMap((p) => p.milestones);

  const prevKeys = new Set(prevMilestones.map((m) => m.milestoneKey));
  const nextKeys = new Set(nextMilestones.map((m) => m.milestoneKey));

  const addedMilestones = nextMilestones
    .filter((m) => !prevKeys.has(m.milestoneKey))
    .map((m) => m.title);
  const removedMilestones = prevMilestones
    .filter((m) => !nextKeys.has(m.milestoneKey))
    .map((m) => m.title);

  return {
    previousVersion: params.previousVersion,
    addedMilestones,
    removedMilestones,
    preservedCompletedCount: params.preservedCompletedKeys.length,
    changeReason: params.changeReason,
  };
}
