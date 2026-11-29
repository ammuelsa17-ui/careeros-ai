"use strict";
var __assign = (this && this.__assign) || function () {
    __assign = Object.assign || function(t) {
        for (var s, i = 1, n = arguments.length; i < n; i++) {
            s = arguments[i];
            for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p))
                t[p] = s[p];
        }
        return t;
    };
    return __assign.apply(this, arguments);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.resolveTargetWeeks = resolveTargetWeeks;
exports.computeCoverageMetrics = computeCoverageMetrics;
exports.validateRoadmapWorkload = validateRoadmapWorkload;
exports.computeRoadmapDiff = computeRoadmapDiff;
var roadmap_resources_1 = require("./roadmap-resources");
var TIMELINE_TO_WEEKS = {
    "Within 3 months": 12,
    "3–6 months": 20,
    "6–12 months": 36,
    "1–2 years": 52,
    "Exploring flexibly": 16,
};
function resolveTargetWeeks(targetTimeline) {
    var _a;
    return (_a = TIMELINE_TO_WEEKS[targetTimeline]) !== null && _a !== void 0 ? _a : 16;
}
function computeCoverageMetrics(gapSummary) {
    var totalRequiredSkillsCount = gapSummary.items.length;
    var assessedSkillsCount = totalRequiredSkillsCount - gapSummary.unassessedCount;
    var assessmentCoveragePct = totalRequiredSkillsCount > 0
        ? Math.round((assessedSkillsCount / totalRequiredSkillsCount) * 100)
        : 0;
    return {
        assessedSkillsCount: assessedSkillsCount,
        totalRequiredSkillsCount: totalRequiredSkillsCount,
        assessmentCoveragePct: assessmentCoveragePct,
        demonstratedReadinessPct: gapSummary.demonstratedReadinessPct,
    };
}
function validateRoadmapWorkload(params) {
    var targetWeeks = resolveTargetWeeks(params.targetTimeline);
    var totalAvailableHours = params.weeklyLearningHours * targetWeeks;
    var totalEstimatedHours = 0;
    var weekCursor = 1;
    var normalizedPhases = params.phases.map(function (phase) { return (__assign(__assign({}, phase), { milestones: phase.milestones.map(function (m) {
            // Programmatically clamp each weekly milestone to the student's available weekly hours
            var clampedHours = Math.max(1, Math.min(m.estimatedHours, params.weeklyLearningHours));
            totalEstimatedHours += clampedHours;
            var assignedWeek = weekCursor++;
            return __assign(__assign({}, m), { weekNumber: assignedWeek, estimatedHours: clampedHours, resources: m.resources.length > 0
                    ? m.resources
                    : (0, roadmap_resources_1.getVerifiedResourcesForSkill)(m.skill) });
        }) })); });
    var totalMilestones = weekCursor - 1;
    var isTimelineRealistic = totalEstimatedHours <= totalAvailableHours && totalMilestones <= targetWeeks;
    var warningMessage = null;
    if (!isTimelineRealistic) {
        var recommendedWeeks = Math.ceil(totalEstimatedHours / Math.max(1, params.weeklyLearningHours));
        warningMessage = "Your current pace (".concat(params.weeklyLearningHours, " hrs/week over ").concat(targetWeeks, " weeks = ").concat(totalAvailableHours, " hrs) is tight for ").concat(totalMilestones, " milestones (").concat(totalEstimatedHours, " hrs). Consider extending your timeline to ~").concat(recommendedWeeks, " weeks or increasing weekly learning hours.");
    }
    return {
        normalizedPhases: normalizedPhases,
        validation: {
            weeklyLearningHours: params.weeklyLearningHours,
            targetTimeline: params.targetTimeline,
            targetWeeks: targetWeeks,
            totalEstimatedHours: totalEstimatedHours,
            totalAvailableHours: totalAvailableHours,
            isTimelineRealistic: isTimelineRealistic,
            warningMessage: warningMessage,
        },
    };
}
function computeRoadmapDiff(params) {
    var prevMilestones = params.previousData.phases.flatMap(function (p) { return p.milestones; });
    var nextMilestones = params.nextPhases.flatMap(function (p) { return p.milestones; });
    var prevKeys = new Set(prevMilestones.map(function (m) { return m.milestoneKey; }));
    var nextKeys = new Set(nextMilestones.map(function (m) { return m.milestoneKey; }));
    var addedMilestones = nextMilestones
        .filter(function (m) { return !prevKeys.has(m.milestoneKey); })
        .map(function (m) { return m.title; });
    var removedMilestones = prevMilestones
        .filter(function (m) { return !nextKeys.has(m.milestoneKey); })
        .map(function (m) { return m.title; });
    return {
        previousVersion: params.previousVersion,
        addedMilestones: addedMilestones,
        removedMilestones: removedMilestones,
        preservedCompletedCount: params.preservedCompletedKeys.length,
        changeReason: params.changeReason,
    };
}
