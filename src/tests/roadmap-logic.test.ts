import assert from "node:assert/strict";
import { CAREER_PATHS } from "@/lib/career-paths";
import { computeConnectedInputSignature } from "@/lib/digital-twin-engine";
import { computeNextBestAction } from "@/lib/next-best-action";
import { calculateRoadmapProgress } from "@/lib/progress-engine";
import {
  computeCoverageMetrics,
  computeRoadmapDiff,
  validateRoadmapWorkload,
  type PersistedRoadmapData,
} from "@/lib/roadmap-engine";
import { getVerifiedResourcesForSkill, SKILL_PREREQUISITES } from "@/lib/roadmap-resources";
import { computeDeterministicSkillGaps } from "@/lib/skill-gap-engine";
import { computeSkillGrowth } from "@/lib/skill-growth";
import type { SkillAssessmentRecord } from "@/services/db/assessments";
import {
  selectLatestRoadmapForCareer,
  type LearningRoadmapRecord,
} from "@/services/db/roadmaps";
import type { StudentProfile } from "@/types/profile";

function runTest(name: string, fn: () => void) {
  fn();
  console.log(`✅ PASS: ${name}`);
}

// 1. Verified resources fallback
runTest("Verified resources fallback", () => {
  const resources = getVerifiedResourcesForSkill("unknown-skill");
  assert.equal(resources.length, 1);
  assert.ok(resources[0].title.includes("MDN"));
});

// 2. Workload validation clamps hours and realistic flag
runTest("Workload clamping and realistic timeline", () => {
  const samplePhases = [
    {
      phaseNumber: 1,
      phaseTitle: "Foundations",
      phaseGoal: "Learn basics",
      milestones: [
        {
          milestoneKey: "js-basics",
          weekNumber: 0,
          skill: "javascript",
          title: "JS Basics",
          topics: [],
          practicalExercise: "",
          assessmentCheckpoint: "",
          estimatedHours: 10,
          resources: [],
        },
        {
          milestoneKey: "react-intro",
          weekNumber: 0,
          skill: "react",
          title: "React Intro",
          topics: [],
          practicalExercise: "",
          assessmentCheckpoint: "",
          estimatedHours: 3,
          resources: [],
        },
      ],
    },
  ];
  const { normalizedPhases, validation } = validateRoadmapWorkload({
    phases: samplePhases,
    weeklyLearningHours: 5,
    targetTimeline: "Within 3 months",
  });
  assert.equal(normalizedPhases[0].milestones[0].estimatedHours, 5);
  assert.equal(normalizedPhases[0].milestones[1].estimatedHours, 3);
  assert.equal(validation.isTimelineRealistic, true);
});

// 3. Roadmap diff & milestone preservation within same career
runTest("Roadmap diff and milestone preservation", () => {
  const prevData: PersistedRoadmapData = {
    careerId: "full-stack-engineer",
    careerTitle: "Full-Stack Software Engineer",
    phases: [
      {
        phaseNumber: 1,
        phaseTitle: "Foundations",
        phaseGoal: "",
        milestones: [
          {
            milestoneKey: "js-basics",
            weekNumber: 1,
            skill: "javascript",
            title: "JS",
            topics: [],
            practicalExercise: "",
            assessmentCheckpoint: "",
            estimatedHours: 3,
            resources: [],
          },
        ],
      },
    ],
    workloadValidation: {
      weeklyLearningHours: 5,
      targetTimeline: "Within 3 months",
      targetWeeks: 12,
      totalEstimatedHours: 3,
      totalAvailableHours: 60,
      isTimelineRealistic: true,
      warningMessage: null,
    },
    coverageMetrics: {
      assessedSkillsCount: 1,
      totalRequiredSkillsCount: 1,
      assessmentCoveragePct: 100,
      demonstratedReadinessPct: 80,
    },
    versionDiff: null,
  };
  const nextPhases = [
    {
      phaseNumber: 1,
      phaseTitle: "Foundations",
      phaseGoal: "",
      milestones: [
        {
          milestoneKey: "js-basics",
          weekNumber: 1,
          skill: "javascript",
          title: "JS",
          topics: [],
          practicalExercise: "",
          assessmentCheckpoint: "",
          estimatedHours: 3,
          resources: [],
        },
        {
          milestoneKey: "react-intro",
          weekNumber: 2,
          skill: "react",
          title: "React",
          topics: [],
          practicalExercise: "",
          assessmentCheckpoint: "",
          estimatedHours: 4,
          resources: [],
        },
      ],
    },
  ];
  const diff = computeRoadmapDiff({
    previousVersion: 1,
    previousData: prevData,
    nextPhases,
    preservedCompletedKeys: ["js-basics"],
    changeReason: "Added React",
  });
  assert.ok(diff.addedMilestones.includes("React"));
  assert.equal(diff.preservedCompletedCount, 1);
  assert.ok(SKILL_PREREQUISITES["TypeScript"]?.includes("JavaScript"));
});

// 4. Career switching isolation & history restoration
runTest("Career switching selects career-specific roadmap without cross-career leakage", () => {
  const makeRecord = (
    version: number,
    careerId: string,
    completedKeys: string[]
  ): LearningRoadmapRecord => ({
    id: `rm-${version}`,
    userId: "user-1",
    version,
    careerId,
    inputSignature: `sig-${careerId}`,
    roadmapData: {
      careerId,
      careerTitle: careerId,
      phases: [
        {
          phaseNumber: 1,
          phaseTitle: "Phase 1",
          phaseGoal: "",
          milestones: [
            {
              milestoneKey: `${careerId}-m1`,
              weekNumber: 1,
              skill: "Core",
              title: "Milestone 1",
              topics: [],
              practicalExercise: "",
              assessmentCheckpoint: "",
              estimatedHours: 4,
              resources: [],
            },
          ],
        },
      ],
      workloadValidation: {
        weeklyLearningHours: 8,
        targetTimeline: "Within 3 months",
        targetWeeks: 12,
        totalEstimatedHours: 4,
        totalAvailableHours: 96,
        isTimelineRealistic: true,
        warningMessage: null,
      },
      coverageMetrics: {
        assessedSkillsCount: 1,
        totalRequiredSkillsCount: 1,
        assessmentCoveragePct: 100,
        demonstratedReadinessPct: 80,
      },
      versionDiff: null,
    },
    completedMilestoneKeys: completedKeys,
    modelUsed: "gemini-3.5-flash-lite",
    createdAt: "2026-11-29T10:00:00Z",
    updatedAt: "2026-11-29T10:00:00Z",
  });

  // Descending order as returned by getRoadmapHistoryForUser
  const history = [
    makeRecord(2, "data-scientist", []),
    makeRecord(1, "full-stack-engineer", ["full-stack-engineer-m1"]),
  ];

  const dsRoadmap = selectLatestRoadmapForCareer(history, "data-scientist");
  assert.equal(dsRoadmap?.careerId, "data-scientist");
  assert.equal(calculateRoadmapProgress(dsRoadmap).completedCount, 0);

  // Switching back to full-stack-engineer restores its completed milestone
  const fsRoadmap = selectLatestRoadmapForCareer(history, "full-stack-engineer");
  assert.equal(fsRoadmap?.careerId, "full-stack-engineer");
  assert.equal(calculateRoadmapProgress(fsRoadmap).completedCount, 1);

  // Unstarted career returns null (no leakage)
  assert.equal(selectLatestRoadmapForCareer(history, "devops-engineer"), null);
});

// 5. Stale cache invalidation signature
runTest("Connected input signature invalidates on career, assessment, or milestone changes", () => {
  const sigA = computeConnectedInputSignature({
    careerId: "full-stack-engineer",
    readinessPct: 42,
    completedCount: 0,
  });
  const sigB = computeConnectedInputSignature({
    careerId: "full-stack-engineer",
    readinessPct: 89,
    completedCount: 0,
  });
  const sigC = computeConnectedInputSignature({
    careerId: "data-scientist",
    readinessPct: 89,
    completedCount: 0,
  });
  const sigD = computeConnectedInputSignature({
    careerId: "full-stack-engineer",
    readinessPct: 89,
    completedCount: 1,
  });

  assert.notEqual(sigA, sigB);
  assert.notEqual(sigB, sigC);
  assert.notEqual(sigB, sigD);
});

// 6. Readiness consistency & skill growth calculations
runTest("Readiness consistency and same-career skill growth", () => {
  const career = CAREER_PATHS[0];
  const profile: StudentProfile = {
    userId: "u1",
    education: "B.Tech CS",
    academicYear: "3rd Year",
    skills: ["JavaScript"],
    interests: ["Web Development"],
    targetCareer: career.title,
    weeklyLearningHours: 8,
    targetTimeline: "Within 3 months",
    createdAt: "2026-11-29T00:00:00Z",
    updatedAt: "2026-11-29T00:00:00Z",
  };

  const makeAttempt = (
    id: string,
    careerId: string,
    score: number,
    jsScore: number
  ): SkillAssessmentRecord => ({
    id,
    userId: "u1",
    careerId,
    careerTitle: career.title,
    overallScore: score,
    competencyResults: [
      {
        skill: career.coreSkills[0],
        score: jsScore,
        level: jsScore >= 80 ? "Proficient" : "Developing",
        questionsAnswered: 2,
        correctCount: jsScore >= 80 ? 2 : 1,
        selfReported: true,
      },
    ],
    strengths: jsScore >= 80 ? [career.coreSkills[0]] : [],
    weaknesses: jsScore < 80 ? [career.coreSkills[0]] : [],
    questionIds: [],
    suggestedNextActions: [],
    answers: [],
    createdAt: "2026-11-29T10:00:00Z",
  });

  const latest = makeAttempt("a2", career.id, 89, 90);
  const previous = makeAttempt("a1", career.id, 42, 40);
  const otherCareer = makeAttempt("a3", "unrelated-career", 10, 10);

  const gapSummary = computeDeterministicSkillGaps({
    career,
    profile,
    latestAssessment: latest,
  });
  const coverage = computeCoverageMetrics(gapSummary);
  assert.equal(gapSummary.demonstratedReadinessPct, coverage.demonstratedReadinessPct);
  assert.equal(gapSummary.demonstratedReadinessPct, 90);
  assert.ok(gapSummary.unassessedCount > 0);

  const growth = computeSkillGrowth([otherCareer, latest, previous], career.id);
  assert.ok(growth !== null);
  assert.equal(growth.previousAttemptScore, 42);
  assert.equal(growth.currentAttemptScore, 89);
  assert.equal(growth.overallDelta, 47);
  assert.equal(growth.improvedCompetencies[0].delta, 50);

  const nba = computeNextBestAction({
    hasProfile: true,
    careerTitle: career.title,
    hasAssessment: true,
    demonstratedReadinessPct: gapSummary.demonstratedReadinessPct,
    coveragePct: coverage.assessmentCoveragePct,
    priorityGaps: gapSummary.priorityGaps,
    unassessedSkills: gapSummary.unassessedSkills,
    hasRoadmap: false,
    pendingMilestones: [],
    completedCount: 0,
    totalMilestones: 0,
  });
  assert.equal(nba.category, "Assessment");
});

console.log("--- All unit & regression assertions passed ---");
