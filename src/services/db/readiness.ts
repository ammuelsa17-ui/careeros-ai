import {
  computeNextBestAction,
  type NextBestAction,
} from "@/lib/next-best-action";
import {
  calculateRoadmapProgress,
  type DeterministicRoadmapProgress,
} from "@/lib/progress-engine";
import {
  computeCoverageMetrics,
  type CoverageMetrics,
} from "@/lib/roadmap-engine";
import {
  computeDeterministicSkillGaps,
  type DeterministicSkillGapSummary,
} from "@/lib/skill-gap-engine";
import {
  getSkillAssessmentsForUser,
  resolveCareerForAssessment,
} from "@/services/db/assessments";
import { getCareerDiscoveryForUser } from "@/services/db/career-discovery";
import { getStudentProfileForUser } from "@/services/db/profiles";
import {
  getRoadmapHistoryForUser,
  selectLatestRoadmapForCareer,
} from "@/services/db/roadmaps";
import {
  computeGapInputSignature,
  getSkillGapAnalysisForUser,
} from "@/services/db/skill-gaps";
import type { StudentProfile } from "@/types/profile";

export interface UnifiedCareerReadiness {
  profile: StudentProfile | null;
  careerTitle: string;
  careerId: string | null;
  hasAssessment: boolean;
  hasRoadmap: boolean;
  gapSummary: DeterministicSkillGapSummary | null;
  coverageMetrics: CoverageMetrics | null;
  roadmapProgress: DeterministicRoadmapProgress;
  nextBestAction: NextBestAction;
  error: string | null;
}

export async function getUnifiedCareerReadinessForUser(
  userId: string
): Promise<UnifiedCareerReadiness> {
  const [
    { profile, error: profileError },
    { discovery },
    { assessments, error: assessError },
    { analysis },
    { roadmaps, error: roadmapError },
  ] = await Promise.all([
    getStudentProfileForUser(userId),
    getCareerDiscoveryForUser(userId),
    getSkillAssessmentsForUser(userId),
    getSkillGapAnalysisForUser(userId),
    getRoadmapHistoryForUser(userId),
  ]);

  const combinedError = profileError ?? assessError ?? roadmapError ?? null;

  if (!profile) {
    const emptyProgress = calculateRoadmapProgress(null);
    return {
      profile: null,
      careerTitle: "Not configured",
      careerId: null,
      hasAssessment: false,
      hasRoadmap: false,
      gapSummary: null,
      coverageMetrics: null,
      roadmapProgress: emptyProgress,
      nextBestAction: computeNextBestAction({
        hasProfile: false,
        careerTitle: "Target Role",
        hasAssessment: false,
        demonstratedReadinessPct: 0,
        coveragePct: 0,
        priorityGaps: [],
        unassessedSkills: [],
        hasRoadmap: false,
        pendingMilestones: [],
        completedCount: 0,
        totalMilestones: 0,
      }),
      error: combinedError,
    };
  }

  const career = resolveCareerForAssessment({
    selectedCareerId: discovery?.selectedCareerId ?? null,
    profile,
  });
  const latestRoadmap = selectLatestRoadmapForCareer(roadmaps, career.id);
  const roadmapProgress = calculateRoadmapProgress(latestRoadmap);
  const latestAssessment =
    assessments.find((a) => a.careerId === career.id) ?? null;
  const gapSummary = computeDeterministicSkillGaps({
    career,
    profile,
    latestAssessment,
  });
  const coverageMetrics = computeCoverageMetrics(gapSummary);

  const expectedGapSig = computeGapInputSignature({
    careerId: career.id,
    profile,
    latestAssessment,
  });
  const isAnalysisFresh =
    Boolean(analysis) &&
    analysis?.careerId === career.id &&
    analysis?.inputSignature === expectedGapSig;
  const aiFocusHint = isAnalysisFresh
    ? analysis?.analysisData?.summary ?? null
    : null;

  const nextBestAction = computeNextBestAction({
    hasProfile: true,
    careerTitle: career.title,
    hasAssessment: Boolean(latestAssessment),
    demonstratedReadinessPct: gapSummary.demonstratedReadinessPct,
    coveragePct: coverageMetrics.assessmentCoveragePct,
    priorityGaps: gapSummary.priorityGaps,
    unassessedSkills: gapSummary.unassessedSkills,
    hasRoadmap: Boolean(latestRoadmap),
    pendingMilestones: roadmapProgress.pendingMilestones,
    completedCount: roadmapProgress.completedCount,
    totalMilestones: roadmapProgress.totalMilestones,
    aiFocusHint,
  });

  return {
    profile,
    careerTitle: career.title,
    careerId: career.id,
    hasAssessment: Boolean(latestAssessment),
    hasRoadmap: Boolean(latestRoadmap),
    gapSummary,
    coverageMetrics,
    roadmapProgress,
    nextBestAction,
    error: combinedError,
  };
}
