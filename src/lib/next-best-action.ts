import type { RoadmapMilestoneProgressItem } from "@/lib/progress-engine";
import type { CompetencyGapItem } from "@/lib/skill-gap-engine";

export interface NextBestAction {
  title: string;
  reason: string;
  href: string;
  ctaLabel: string;
  category:
    | "Onboarding"
    | "Assessment"
    | "Skill Gap"
    | "Roadmap"
    | "Interview";
  urgency: "high" | "medium" | "ready";
}

export function computeNextBestAction(params: {
  hasProfile: boolean;
  careerTitle: string;
  hasAssessment: boolean;
  demonstratedReadinessPct: number;
  coveragePct: number;
  priorityGaps: CompetencyGapItem[];
  unassessedSkills: CompetencyGapItem[];
  hasRoadmap: boolean;
  pendingMilestones: RoadmapMilestoneProgressItem[];
  completedCount: number;
  totalMilestones: number;
  aiFocusHint?: string | null;
}): NextBestAction {
  if (!params.hasProfile) {
    return {
      title: "Complete your student onboarding profile",
      reason:
        "Record your education, current skills, interests, and weekly pace to unlock personalized readiness metrics.",
      href: "/onboarding",
      ctaLabel: "Begin Setup",
      category: "Onboarding",
      urgency: "high",
    };
  }

  if (!params.hasAssessment) {
    return {
      title: `Take your baseline ${params.careerTitle} assessment`,
      reason:
        "No verified assessment exists yet for your active target role. Complete the 8-question diagnostic to measure readiness.",
      href: "/dashboard/assessment",
      ctaLabel: "Start Assessment",
      category: "Assessment",
      urgency: "high",
    };
  }

  const nextMilestone = params.pendingMilestones[0] ?? null;
  if (params.hasRoadmap && nextMilestone) {
    const hintSuffix = params.aiFocusHint
      ? ` Insight: ${params.aiFocusHint}`
      : "";
    return {
      title: `Complete Week ${nextMilestone.weekNumber}: ${nextMilestone.title}`,
      reason: `Focus on ${nextMilestone.skill} (${nextMilestone.estimatedHours}h) to advance your roadmap (${params.completedCount}/${params.totalMilestones} milestones done).${hintSuffix}`,
      href: "/dashboard/roadmap",
      ctaLabel: "Continue Roadmap",
      category: "Roadmap",
      urgency: "medium",
    };
  }

  const topGap = params.priorityGaps[0] ?? null;
  if (!params.hasRoadmap && topGap) {
    return {
      title: `Generate an adaptive roadmap for ${topGap.skill}`,
      reason: `${topGap.skill} is a ${topGap.tier} ${topGap.classification.toLowerCase()} gap (${topGap.demonstratedScore ?? 0}% vs. ${topGap.requiredTargetPct}% target). Generate a weekly plan tailored to your hours.`,
      href: "/dashboard/roadmap",
      ctaLabel: "Generate Roadmap",
      category: "Roadmap",
      urgency: topGap.priority === "high" ? "high" : "medium",
    };
  }

  const unassessedCore = params.unassessedSkills.find((s) => s.tier === "core");
  if (params.coveragePct < 75 && unassessedCore) {
    return {
      title: `Verify unassessed core skill: ${unassessedCore.skill}`,
      reason: `Assessment coverage is ${params.coveragePct}% (${params.demonstratedReadinessPct}% assessed readiness). Retake or expand your diagnostic to verify ${unassessedCore.skill}.`,
      href: "/dashboard/assessment",
      ctaLabel: "Verify Skills",
      category: "Assessment",
      urgency: "medium",
    };
  }

  if (
    params.hasRoadmap &&
    params.totalMilestones > 0 &&
    params.completedCount >= params.totalMilestones
  ) {
    return {
      title: `Practice mock interview for ${params.careerTitle}`,
      reason: `You completed all ${params.totalMilestones} roadmap milestones with ${params.demonstratedReadinessPct}% assessed readiness. Test your readiness in a targeted mock interview.`,
      href: "/dashboard/interview",
      ctaLabel: "Start Interview Prep",
      category: "Interview",
      urgency: "ready",
    };
  }

  return {
    title: `Review ${params.careerTitle} skill gaps & next steps`,
    reason: `Assessed readiness is ${params.demonstratedReadinessPct}% with ${params.coveragePct}% assessment coverage. Review your competency breakdown or practice interview questions.`,
    href: "/dashboard/gaps",
    ctaLabel: "View Skill Gaps",
    category: "Skill Gap",
    urgency: "ready",
  };
}
