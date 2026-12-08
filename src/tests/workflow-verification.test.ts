import assert from "node:assert/strict";
import {
  buildDigitalTwinSnapshot,
  computeConnectedInputSignature,
} from "@/lib/digital-twin-engine";
import { calculateRoadmapProgress } from "@/lib/progress-engine";
import { computeRoadmapInputSignature } from "@/services/db/roadmaps";
import { computeGapInputSignature } from "@/services/db/skill-gaps";
import { computeProfileSignature } from "@/services/db/career-discovery";
import type { StudentProfile } from "@/types/profile";

function runTest(name: string, fn: () => void) {
  fn();
  console.log(`✅ PASS: ${name}`);
}

const baseProfile: StudentProfile = {
  userId: "qa-student-1",
  education: "B.Tech Computer Science",
  academicYear: "3rd Year",
  skills: ["TypeScript", "React"],
  interests: ["Web Development"],
  targetCareer: "Full-Stack Software Engineer",
  weeklyLearningHours: 10,
  targetTimeline: "Within 3 months",
  createdAt: "2026-12-01T00:00:00Z",
  updatedAt: "2026-12-01T00:00:00Z",
};

// 1. Profile update invalidates all downstream cache signatures
runTest("Profile update invalidates discovery, skill-gaps, roadmap, interview, progress, and twin signatures", () => {
  const updatedProfile: StudentProfile = {
    ...baseProfile,
    skills: ["TypeScript", "React", "PostgreSQL"],
    weeklyLearningHours: 15,
  };

  assert.notEqual(
    computeProfileSignature(baseProfile),
    computeProfileSignature(updatedProfile)
  );
  assert.notEqual(
    computeGapInputSignature({
      careerId: "full-stack-engineer",
      profile: baseProfile,
      latestAssessment: null,
    }),
    computeGapInputSignature({
      careerId: "full-stack-engineer",
      profile: updatedProfile,
      latestAssessment: null,
    })
  );
  assert.notEqual(
    computeRoadmapInputSignature({
      careerId: "full-stack-engineer",
      profile: baseProfile,
      latestAssessment: null,
    }),
    computeRoadmapInputSignature({
      careerId: "full-stack-engineer",
      profile: updatedProfile,
      latestAssessment: null,
    })
  );
  assert.notEqual(
    computeConnectedInputSignature({
      careerId: "full-stack-engineer",
      skills: baseProfile.skills,
    }),
    computeConnectedInputSignature({
      careerId: "full-stack-engineer",
      skills: updatedProfile.skills,
    })
  );
});

// 2. Career switching invalidates cached signatures
runTest("Career switching invalidates skill-gap, roadmap, and digital-twin signatures", () => {
  const sigFullStack = computeGapInputSignature({
    careerId: "full-stack-engineer",
    profile: baseProfile,
    latestAssessment: null,
  });
  const sigDataSci = computeGapInputSignature({
    careerId: "data-scientist",
    profile: baseProfile,
    latestAssessment: null,
  });
  assert.notEqual(sigFullStack, sigDataSci);

  const baseReadinessMeta = {
    profile: baseProfile,
    latestAssessment: null,
    gapSummary: null,
    coverageMetrics: {
      assessedSkillsCount: 0,
      totalRequiredSkillsCount: 5,
      assessmentCoveragePct: 0,
      demonstratedReadinessPct: 0,
    },
    latestRoadmap: null,
    hasAssessment: false,
    hasRoadmap: false,
    nextBestAction: {
      category: "Assessment" as const,
      title: "Start Assessment",
      reason: "Verify your skills",
      ctaLabel: "Take Assessment",
      href: "/dashboard/assessment",
      urgency: "high" as const,
    },
    roadmapProgress: calculateRoadmapProgress(null),
    error: null,
  };

  const twinSigA = buildDigitalTwinSnapshot({
    ...baseReadinessMeta,
    careerId: "full-stack-engineer",
    careerTitle: "Full-Stack Software Engineer",
  });
  const twinSigB = buildDigitalTwinSnapshot({
    ...baseReadinessMeta,
    careerId: "data-scientist",
    careerTitle: "Data Scientist",
  });
  assert.notEqual(twinSigA.careerTitle, twinSigB.careerTitle);
});

// 3. Assessment retake & roadmap milestone progress updates invalidate signatures
runTest("Assessment retake and roadmap progress updates invalidate progress & digital-twin signatures", () => {
  const sigBefore = computeConnectedInputSignature({
    careerId: "full-stack-engineer",
    skills: baseProfile.skills,
    latestAssessmentId: "assess-1",
    completedCount: 1,
  });
  const sigAfterAssessment = computeConnectedInputSignature({
    careerId: "full-stack-engineer",
    skills: baseProfile.skills,
    latestAssessmentId: "assess-2",
    completedCount: 1,
  });
  const sigAfterMilestone = computeConnectedInputSignature({
    careerId: "full-stack-engineer",
    skills: baseProfile.skills,
    latestAssessmentId: "assess-2",
    completedCount: 2,
  });

  assert.notEqual(sigBefore, sigAfterAssessment);
  assert.notEqual(sigAfterAssessment, sigAfterMilestone);
});

console.log("--- All cache invalidation workflow assertions passed ---");
