// Integration test for Stage 7 core logic (no external API calls)
import { getVerifiedResourcesForSkill, SKILL_PREREQUISITES } from '../src/lib/roadmap-resources';
import { validateRoadmapWorkload, computeRoadmapDiff } from '../src/lib/roadmap-engine';

function logResult(name:string, ok:boolean){
  console.log(`${name}: ${ok ? '✅ PASS' : '❌ FAIL'}`);
}

// 1. Verified resources fallback
const resources = getVerifiedResourcesForSkill('unknown-skill');
logResult('Verified resources fallback', resources.length===1 && resources[0].title.includes('MDN'));

// 2. Workload validation clamps hours and realistic flag
const samplePhases = [
  {
    phaseNumber:1,
    phaseTitle:'Foundations',
    phaseGoal:'Learn basics',
    milestones:[
      { milestoneKey:'js-basics', weekNumber:0, skill:'javascript', title:'JS Basics', topics:[], practicalExercise:'', assessmentCheckpoint:'', estimatedHours:10, resources:[] },
      { milestoneKey:'react-intro', weekNumber:0, skill:'react', title:'React Intro', topics:[], practicalExercise:'', assessmentCheckpoint:'', estimatedHours:3, resources:[] },
    ],
  },
];
const { normalizedPhases, validation } = validateRoadmapWorkload({
  phases: samplePhases,
  weeklyLearningHours:5,
  targetTimeline:'Within 3 months',
});
const clampCheck = normalizedPhases[0].milestones[0].estimatedHours===5 && normalizedPhases[0].milestones[1].estimatedHours===3 && validation.isTimelineRealistic;
logResult('Workload clamping and realistic', clampCheck);

// 3. Roadmap diff detection
const prevData = {
  careerId:'c1',
  careerTitle:'Web Dev',
  phases:[
    { phaseNumber:1, phaseTitle:'Foundations', phaseGoal:'', milestones:[{ milestoneKey:'js-basics', weekNumber:1, skill:'javascript', title:'JS', topics:[], practicalExercise:'', assessmentCheckpoint:'', estimatedHours:3, resources:[] }] },
  ],
  workloadValidation:{},
  coverageMetrics:{},
  versionDiff:null,
  inputSignature:'sig1',
  completedMilestoneKeys:['js-basics'],
} as any;
const nextPhases = [
  { phaseNumber:1, phaseTitle:'Foundations', phaseGoal:'', milestones:[{ milestoneKey:'js-basics', weekNumber:1, skill:'javascript', title:'JS', topics:[], practicalExercise:'', assessmentCheckpoint:'', estimatedHours:3, resources:[] },{ milestoneKey:'react-intro', weekNumber:2, skill:'react', title:'React', topics:[], practicalExercise:'', assessmentCheckpoint:'', estimatedHours:4, resources:[] }] },
];
const diff = computeRoadmapDiff({ previousVersion:1, previousData: prevData, nextPhases, preservedCompletedKeys:['js-basics'], changeReason:'Added React' });
logResult('Roadmap diff added', diff.addedMilestones.includes('React'));
logResult('Roadmap diff preserved count', diff.preservedCompletedCount===1);

// 4. Prerequisite mapping existence
logResult('Prerequisite mapping for TypeScript', SKILL_PREREQUISITES['TypeScript']?.includes('JavaScript') ?? false);

console.log('--- Integration test completed ---');
