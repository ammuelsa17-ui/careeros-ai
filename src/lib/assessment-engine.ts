import {
  ASSESSMENT_QUESTION_BANK,
  type AssessmentQuestion,
  type DifficultyLevel,
  type SanitizedAssessmentQuestion,
} from "./assessment-bank";
import type { CareerPathDefinition } from "./career-paths";

export type CompetencyLevel =
  | "Not Assessed"
  | "Foundational"
  | "Developing"
  | "Proficient";

export interface SkillCompetencyResult {
  skill: string;
  score: number | null;
  level: CompetencyLevel;
  questionsAnswered: number;
  correctCount: number;
  selfReported: boolean;
}

export interface GradedQuestionDetail {
  questionId: string;
  skill: string;
  difficulty: DifficultyLevel;
  questionType: AssessmentQuestion["questionType"];
  prompt: string;
  codeSnippet?: string;
  options: [string, string, string, string];
  selectedOptionIndex: number;
  correctOptionIndex: number;
  isCorrect: boolean;
  explanation: string;
}

export interface AssessmentGradingOutput {
  overallScore: number;
  competencyResults: SkillCompetencyResult[];
  strengths: string[];
  weaknesses: string[];
  suggestedNextActions: string[];
  gradedQuestions: GradedQuestionDetail[];
}

const DIFFICULTY_WEIGHT: Record<DifficultyLevel, number> = {
  beginner: 1,
  intermediate: 1.5,
  advanced: 2,
};

function normalizeSkill(skill: string): string {
  return skill.trim().toLowerCase();
}

export function sanitizeQuestion(
  q: AssessmentQuestion
): SanitizedAssessmentQuestion {
  return {
    id: q.id,
    skill: q.skill,
    difficulty: q.difficulty,
    questionType: q.questionType,
    prompt: q.prompt,
    codeSnippet: q.codeSnippet,
    options: q.options,
  };
}

/**
 * Selects up to `maxQuestions` (default 8) relevant questions for the career path,
 * prioritizing coreSkills and adapting difficulty based on self-reported skills.
 */
export function selectQuestionsForCareer(
  career: CareerPathDefinition,
  selfReportedSkills: string[],
  maxQuestions = 8
): SanitizedAssessmentQuestion[] {
  const reportedSet = new Set(selfReportedSkills.map(normalizeSkill));
  const targetSkills = [...career.coreSkills, ...career.secondarySkills];
  const targetSkillSet = new Set(targetSkills.map(normalizeSkill));

  const candidates = ASSESSMENT_QUESTION_BANK.filter((q) =>
    targetSkillSet.has(normalizeSkill(q.skill))
  );

  // Score each candidate for relevance & adaptive difficulty
  const scored = candidates.map((q) => {
    const isCore = career.coreSkills.some(
      (s) => normalizeSkill(s) === normalizeSkill(q.skill)
    );
    const isSelfReported = reportedSet.has(normalizeSkill(q.skill));

    let priority = isCore ? 10 : 4;
    if (isSelfReported) {
      if (q.difficulty === "intermediate") priority += 4;
      else if (q.difficulty === "advanced") priority += 3;
      else priority += 1;
    } else {
      if (q.difficulty === "beginner") priority += 4;
      else if (q.difficulty === "intermediate") priority += 3;
      else priority += 1;
    }

    return { question: q, priority };
  });

  scored.sort((a, b) => b.priority - a.priority);

  // Ensure broad coverage across skills first (1 per skill, then second pass)
  const selected: AssessmentQuestion[] = [];
  const selectedIds = new Set<string>();
  const coveredSkills = new Set<string>();

  for (const item of scored) {
    if (selected.length >= maxQuestions) break;
    const skillKey = normalizeSkill(item.question.skill);
    if (!coveredSkills.has(skillKey)) {
      selected.push(item.question);
      selectedIds.add(item.question.id);
      coveredSkills.add(skillKey);
    }
  }

  for (const item of scored) {
    if (selected.length >= maxQuestions) break;
    if (!selectedIds.has(item.question.id)) {
      selected.push(item.question);
      selectedIds.add(item.question.id);
    }
  }

  return selected.map(sanitizeQuestion);
}

/**
 * Deterministic competency thresholds (documented in docs/skill-assessment.md):
 * - Not Assessed: 0 questions answered
 * - Foundational: < 50% weighted accuracy
 * - Developing: 50% - 79% weighted accuracy
 * - Proficient: >= 80% weighted accuracy
 */
export function classifyCompetency(
  score: number | null
): CompetencyLevel {
  if (score === null) return "Not Assessed";
  if (score >= 80) return "Proficient";
  if (score >= 50) return "Developing";
  return "Foundational";
}

export function gradeAssessmentAttempt(params: {
  career: CareerPathDefinition;
  selfReportedSkills: string[];
  responses: Array<{ questionId: string; selectedOptionIndex: number }>;
}): AssessmentGradingOutput {
  const questionById = new Map(
    ASSESSMENT_QUESTION_BANK.map((q) => [q.id, q])
  );
  const reportedSet = new Set(params.selfReportedSkills.map(normalizeSkill));
  const allowedCareerSkills = new Set(
    [...params.career.coreSkills, ...params.career.secondarySkills].map(
      normalizeSkill
    )
  );
  const seenQuestionIds = new Set<string>();

  const gradedQuestions: GradedQuestionDetail[] = [];
  let totalWeight = 0;
  let earnedWeight = 0;

  const skillStats = new Map<
    string,
    { earned: number; total: number; correct: number; count: number }
  >();

  for (const resp of params.responses) {
    if (seenQuestionIds.has(resp.questionId)) {
      throw new Error(`Duplicate questionId: ${resp.questionId}`);
    }
    const q = questionById.get(resp.questionId);
    if (!q) {
      throw new Error(`Invalid questionId: ${resp.questionId}`);
    }
    if (!allowedCareerSkills.has(normalizeSkill(q.skill))) {
      throw new Error(
        `Question ${resp.questionId} (${q.skill}) does not belong to ${params.career.id}`
      );
    }
    seenQuestionIds.add(resp.questionId);

    const isCorrect = resp.selectedOptionIndex === q.correctOptionIndex;
    const weight = DIFFICULTY_WEIGHT[q.difficulty];

    totalWeight += weight;
    if (isCorrect) earnedWeight += weight;

    const current = skillStats.get(q.skill) ?? {
      earned: 0,
      total: 0,
      correct: 0,
      count: 0,
    };
    current.total += weight;
    current.count += 1;
    if (isCorrect) {
      current.earned += weight;
      current.correct += 1;
    }
    skillStats.set(q.skill, current);

    gradedQuestions.push({
      questionId: q.id,
      skill: q.skill,
      difficulty: q.difficulty,
      questionType: q.questionType,
      prompt: q.prompt,
      codeSnippet: q.codeSnippet,
      options: q.options,
      selectedOptionIndex: resp.selectedOptionIndex,
      correctOptionIndex: q.correctOptionIndex,
      isCorrect,
      explanation: q.explanation,
    });
  }

  const overallScore =
    totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 0;

  // Build competency results for all coreSkills of the career + any assessed secondary skills
  const allRelevantSkills = Array.from(
    new Set([
      ...params.career.coreSkills,
      ...Array.from(skillStats.keys()),
    ])
  );

  const competencyResults: SkillCompetencyResult[] = allRelevantSkills.map(
    (skill) => {
      const stats = skillStats.get(skill);
      const selfReported = reportedSet.has(normalizeSkill(skill));

      if (!stats || stats.count === 0) {
        return {
          skill,
          score: null,
          level: "Not Assessed",
          questionsAnswered: 0,
          correctCount: 0,
          selfReported,
        };
      }

      const score = Math.round((stats.earned / stats.total) * 100);
      return {
        skill,
        score,
        level: classifyCompetency(score),
        questionsAnswered: stats.count,
        correctCount: stats.correct,
        selfReported,
      };
    }
  );

  const strengths = competencyResults
    .filter((c) => c.level === "Proficient")
    .map((c) => c.skill);

  const weaknesses = competencyResults
    .filter((c) => c.level === "Foundational" || c.level === "Developing")
    .map((c) => c.skill);

  const notAssessed = competencyResults
    .filter((c) => c.level === "Not Assessed")
    .map((c) => c.skill);

  const suggestedNextActions: string[] = [];
  if (weaknesses.length > 0) {
    suggestedNextActions.push(
      `Prioritize targeted practice in ${weaknesses.slice(0, 3).join(", ")} where assessment accuracy was below 80%.`
    );
  }
  if (notAssessed.length > 0) {
    suggestedNextActions.push(
      `Build foundational familiarity with ${notAssessed.slice(0, 3).join(", ")} (not yet covered in this diagnostic).`
    );
  }
  if (strengths.length > 0) {
    suggestedNextActions.push(
      `Leverage your verified strengths in ${strengths.slice(0, 3).join(", ")} in portfolio projects for ${params.career.title}.`
    );
  }
  if (suggestedNextActions.length === 0) {
    suggestedNextActions.push(
      `Retake the assessment after reviewing core concepts for ${params.career.title}.`
    );
  }

  return {
    overallScore,
    competencyResults,
    strengths,
    weaknesses,
    suggestedNextActions,
    gradedQuestions,
  };
}
