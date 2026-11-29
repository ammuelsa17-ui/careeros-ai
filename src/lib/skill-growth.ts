import type { SkillAssessmentRecord } from "@/services/db/assessments";

export interface CompetencyGrowthItem {
  skill: string;
  previousScore: number | null;
  currentScore: number | null;
  delta: number | null;
}

export interface SkillGrowthSummary {
  careerTitle: string;
  previousAttemptScore: number;
  currentAttemptScore: number;
  overallDelta: number;
  improvedCompetencies: CompetencyGrowthItem[];
  remainingWeaknesses: CompetencyGrowthItem[];
}

export function computeSkillGrowth(
  assessments: SkillAssessmentRecord[],
  careerId: string
): SkillGrowthSummary | null {
  const matching = assessments.filter((a) => a.careerId === careerId);
  if (matching.length < 2) return null;

  const current = matching[0];
  const previous = matching[1];

  const prevBySkill = new Map(
    previous.competencyResults.map((c) => [c.skill, c.score])
  );

  const improvedCompetencies: CompetencyGrowthItem[] = [];
  const remainingWeaknesses: CompetencyGrowthItem[] = [];

  for (const curr of current.competencyResults) {
    if (curr.score === null) continue;
    const prevScore = prevBySkill.get(curr.skill) ?? null;
    const delta = prevScore !== null ? curr.score - prevScore : null;

    if (delta !== null && delta > 0) {
      improvedCompetencies.push({
        skill: curr.skill,
        previousScore: prevScore,
        currentScore: curr.score,
        delta,
      });
    }
    if (curr.score < 80) {
      remainingWeaknesses.push({
        skill: curr.skill,
        previousScore: prevScore,
        currentScore: curr.score,
        delta,
      });
    }
  }

  return {
    careerTitle: current.careerTitle,
    previousAttemptScore: previous.overallScore,
    currentAttemptScore: current.overallScore,
    overallDelta: current.overallScore - previous.overallScore,
    improvedCompetencies,
    remainingWeaknesses,
  };
}
