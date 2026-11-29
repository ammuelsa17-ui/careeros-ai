"use strict";
var _a, _b;
Object.defineProperty(exports, "__esModule", { value: true });
// Integration test for Stage 7 core logic (no external API calls)
var roadmap_resources_1 = require("../src/lib/roadmap-resources");
var roadmap_engine_1 = require("../src/lib/roadmap-engine");
function logResult(name, ok) {
    console.log("".concat(name, ": ").concat(ok ? '✅ PASS' : '❌ FAIL'));
}
// 1. Verified resources fallback
var resources = (0, roadmap_resources_1.getVerifiedResourcesForSkill)('unknown-skill');
logResult('Verified resources fallback', resources.length === 1 && resources[0].title.includes('MDN'));
// 2. Workload validation clamps hours and realistic flag
var samplePhases = [
    {
        phaseNumber: 1,
        phaseTitle: 'Foundations',
        phaseGoal: 'Learn basics',
        milestones: [
            { milestoneKey: 'js-basics', weekNumber: 0, skill: 'javascript', title: 'JS Basics', topics: [], practicalExercise: '', assessmentCheckpoint: '', estimatedHours: 10, resources: [] },
            { milestoneKey: 'react-intro', weekNumber: 0, skill: 'react', title: 'React Intro', topics: [], practicalExercise: '', assessmentCheckpoint: '', estimatedHours: 3, resources: [] },
        ],
    },
];
var _c = (0, roadmap_engine_1.validateRoadmapWorkload)({
    phases: samplePhases,
    weeklyLearningHours: 5,
    targetTimeline: 'Within 3 months',
}), normalizedPhases = _c.normalizedPhases, validation = _c.validation;
var clampCheck = normalizedPhases[0].milestones[0].estimatedHours === 5 && normalizedPhases[0].milestones[1].estimatedHours === 3 && validation.isTimelineRealistic;
logResult('Workload clamping and realistic', clampCheck);
// 3. Roadmap diff detection
var prevData = {
    careerId: 'c1',
    careerTitle: 'Web Dev',
    phases: [
        { phaseNumber: 1, phaseTitle: 'Foundations', phaseGoal: '', milestones: [{ milestoneKey: 'js-basics', weekNumber: 1, skill: 'javascript', title: 'JS', topics: [], practicalExercise: '', assessmentCheckpoint: '', estimatedHours: 3, resources: [] }] },
    ],
    workloadValidation: {},
    coverageMetrics: {},
    versionDiff: null,
    inputSignature: 'sig1',
    completedMilestoneKeys: ['js-basics'],
};
var nextPhases = [
    { phaseNumber: 1, phaseTitle: 'Foundations', phaseGoal: '', milestones: [{ milestoneKey: 'js-basics', weekNumber: 1, skill: 'javascript', title: 'JS', topics: [], practicalExercise: '', assessmentCheckpoint: '', estimatedHours: 3, resources: [] }, { milestoneKey: 'react-intro', weekNumber: 2, skill: 'react', title: 'React', topics: [], practicalExercise: '', assessmentCheckpoint: '', estimatedHours: 4, resources: [] }] },
];
var diff = (0, roadmap_engine_1.computeRoadmapDiff)({ previousVersion: 1, previousData: prevData, nextPhases: nextPhases, preservedCompletedKeys: ['js-basics'], changeReason: 'Added React' });
logResult('Roadmap diff added', diff.addedMilestones.includes('React'));
logResult('Roadmap diff preserved count', diff.preservedCompletedCount === 1);
// 4. Prerequisite mapping existence
logResult('Prerequisite mapping for TypeScript', (_b = (_a = roadmap_resources_1.SKILL_PREREQUISITES['TypeScript']) === null || _a === void 0 ? void 0 : _a.includes('JavaScript')) !== null && _b !== void 0 ? _b : false);
console.log('--- Integration test completed ---');
