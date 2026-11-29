import { generateAdaptiveRoadmap } from '@/services/ai/gemini-roadmap';
import { validateRoadmapWorkload, computeRoadmapDiff } from '@/lib/roadmap-engine';
import { computeDeterministicSkillGaps } from '@/lib/skill-gap-engine';
import { resolveCareerForAssessment } from '@/services/db/career-discovery';
import { getCareerDiscoveryForUser, getStudentProfileForUser, getSkillAssessmentsForUser } from '@/services/db/profiles';
import { getAuthenticatedUser } from '@/services/db/auth-actions';

async function run() {
  console.log('--- Roadmap Integration Test Start ---');
  // Assume we have an existing authenticated user via env token (service uses supabase auth cookie, which we cannot simulate).
  // Instead we will mock the data flow using direct service functions where possible.

  // Mock profile A
  const profileA = {
    id: 'test-user-a',
    weeklyLearningHours: 5,
    targetTimeline: '3–6 months',
    skills: ['javascript', 'typescript'],
    education: 'Bachelor',
    academicYear: '3',
  } as any;

  // Mock career discovery
  const careerDiscoveryA = { selectedCareerId: null } as any;

  // Mock assessment
  const assessmentA = null; // no prior assessment

  // Mock career definition (simplified) – use first career from career-paths
  const careerDefs = await import('@/lib/career-paths');
  const career = (careerDefs.careerPaths[0]) as any;

  // Build deterministic gap summary manually
  const gapSummary = {
    careerId: career.id,
    careerTitle: career.title,
    demonstratedReadinessPct: 40,
    priorityGaps: [
      { skill: 'react', tier: 'core', classification: 'missing', demonstratedScore: 0 },
    ],
    unassessedSkills: [],
    unassessedCount: 0,
    items: [{ skill: 'react', tier: 'core' }],
  } as any;

  // Generate roadmap
  const { phases, modelUsed } = await generateAdaptiveRoadmap({
    profile: profileA,
    gapSummary,
    completedMilestoneKeys: [],
  });
  console.log('Generated phases count', phases.length);
  console.log('Model used', modelUsed);

  // Validate workload
  const { normalizedPhases, validation } = validateRoadmapWorkload({
    phases,
    weeklyLearningHours: profileA.weeklyLearningHours,
    targetTimeline: profileA.targetTimeline,
  });
  console.log('Workload validation', validation);

  // Simulate persisting roadmap version 1
  const persisted = {
    careerId: career.id,
    careerTitle: career.title,
    phases: normalizedPhases,
    workloadValidation: validation,
    coverageMetrics: { assessedSkillsCount: 1, totalRequiredSkillsCount: 1, assessmentCoveragePct: 100, demonstratedReadinessPct: 40 },
    versionDiff: null,
    inputSignature: 'sigA',
    completedMilestoneKeys: [],
  } as any;

  // Now create profile B with higher hours and new gap
  const profileB = { ...profileA, weeklyLearningHours: 8, targetTimeline: 'Within 3 months' } as any;
  const gapSummaryB = { ...gapSummary, priorityGaps: [{ skill: 'node.js', tier: 'core', classification: 'missing', demonstratedScore: 0 }] } as any;

  const { phases: phasesB } = await generateAdaptiveRoadmap({
    profile: profileB,
    gapSummary: gapSummaryB,
    completedMilestoneKeys: persisted.completedMilestoneKeys,
  });
  const { normalizedPhases: normB, validation: valB } = validateRoadmapWorkload({
    phases: phasesB,
    weeklyLearningHours: profileB.weeklyLearningHours,
    targetTimeline: profileB.targetTimeline,
  });

  const diff = computeRoadmapDiff({
    previousVersion: 1,
    previousData: persisted,
    nextPhases: normB,
    preservedCompletedKeys: [],
    changeReason: 'Profile hours increased & new skill gap',
  });
  console.log('Roadmap diff', diff);

  console.log('--- Test Completed ---');
}

run().catch((e) => {
  console.error('Error during test', e);
  process.exit(1);
});
