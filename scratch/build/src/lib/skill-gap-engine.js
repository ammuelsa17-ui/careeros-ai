"use strict";
var __spreadArray = (this && this.__spreadArray) || function (to, from, pack) {
    if (pack || arguments.length === 2) for (var i = 0, l = from.length, ar; i < l; i++) {
        if (ar || !(i in from)) {
            if (!ar) ar = Array.prototype.slice.call(from, 0, i);
            ar[i] = from[i];
        }
    }
    return to.concat(ar || Array.prototype.slice.call(from));
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.computeDeterministicSkillGaps = computeDeterministicSkillGaps;
function normalizeSkill(skill) {
    return skill.trim().toLowerCase();
}
var PRIORITY_RANK = {
    high: 0,
    medium: 1,
    low: 2,
    verify: 3,
    none: 4,
};
/**
 * Deterministic Skill Gap Calculation (documented in docs/skill-gap-analysis.md):
 * - Compares career coreSkills (required target: 80%, weight 2) and secondarySkills (required target: 65%, weight 1)
 *   against the latest assessment's competency_results.
 * - Proficient (>= 80%): classification = "Proficient", priority = "none", gapPoints = 0
 * - Developing (50–79%): classification = "Developing", priority = "medium" (core) / "low" (secondary)
 * - Foundational (< 50%): classification = "Missing", priority = "high" (core) / "medium" (secondary)
 * - Not Assessed (0 questions answered): classification = "Unassessed", priority = "verify"
 *   Unassessed skills are NEVER treated as proven weaknesses or counted as 0% failures.
 * - demonstratedReadinessPct: weighted readiness across ASSESSED skills only (0 if none assessed).
 */
function computeDeterministicSkillGaps(params) {
    var _a, _b, _c, _d, _e, _f;
    var reportedSet = new Set(params.profile.skills.map(normalizeSkill));
    var assessedBySkill = new Map(((_b = (_a = params.latestAssessment) === null || _a === void 0 ? void 0 : _a.competencyResults) !== null && _b !== void 0 ? _b : []).map(function (c) { return [
        normalizeSkill(c.skill),
        c,
    ]; }));
    var requiredSkills = __spreadArray(__spreadArray([], params.career.coreSkills.map(function (skill) { return ({
        skill: skill,
        tier: "core",
    }); }), true), params.career.secondarySkills.map(function (skill) { return ({
        skill: skill,
        tier: "secondary",
    }); }), true);
    var items = [];
    var assessedWeightTotal = 0;
    var assessedScoreWeighted = 0;
    for (var _i = 0, requiredSkills_1 = requiredSkills; _i < requiredSkills_1.length; _i++) {
        var req = requiredSkills_1[_i];
        var key = normalizeSkill(req.skill);
        var comp = assessedBySkill.get(key);
        var selfReported = reportedSet.has(key);
        var requiredTargetPct = req.tier === "core" ? 80 : 65;
        if (!comp || comp.level === "Not Assessed" || comp.score === null) {
            items.push({
                skill: req.skill,
                tier: req.tier,
                requiredTargetPct: requiredTargetPct,
                demonstratedScore: null,
                assessmentLevel: "Not Assessed",
                classification: "Unassessed",
                priority: "verify",
                selfReported: selfReported,
                gapPoints: 0,
            });
            continue;
        }
        var weight = req.tier === "core" ? 2 : 1;
        assessedWeightTotal += weight;
        assessedScoreWeighted += comp.score * weight;
        var classification = void 0;
        var priority = void 0;
        if (comp.level === "Proficient") {
            classification = "Proficient";
            priority = "none";
        }
        else if (comp.level === "Developing") {
            classification = "Developing";
            priority = req.tier === "core" ? "medium" : "low";
        }
        else {
            classification = "Missing";
            priority = req.tier === "core" ? "high" : "medium";
        }
        var gapPoints = Math.max(0, requiredTargetPct - comp.score);
        items.push({
            skill: req.skill,
            tier: req.tier,
            requiredTargetPct: requiredTargetPct,
            demonstratedScore: comp.score,
            assessmentLevel: comp.level,
            classification: classification,
            priority: priority,
            selfReported: selfReported,
            gapPoints: gapPoints,
        });
    }
    items.sort(function (a, b) {
        var pDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
        if (pDiff !== 0)
            return pDiff;
        if (a.tier !== b.tier)
            return a.tier === "core" ? -1 : 1;
        return b.gapPoints - a.gapPoints;
    });
    var demonstratedReadinessPct = assessedWeightTotal > 0
        ? Math.round(assessedScoreWeighted / assessedWeightTotal)
        : 0;
    return {
        careerId: params.career.id,
        careerTitle: params.career.title,
        assessmentId: (_d = (_c = params.latestAssessment) === null || _c === void 0 ? void 0 : _c.id) !== null && _d !== void 0 ? _d : null,
        assessmentScore: (_f = (_e = params.latestAssessment) === null || _e === void 0 ? void 0 : _e.overallScore) !== null && _f !== void 0 ? _f : null,
        demonstratedReadinessPct: demonstratedReadinessPct,
        proficientCount: items.filter(function (i) { return i.classification === "Proficient"; })
            .length,
        developingCount: items.filter(function (i) { return i.classification === "Developing"; })
            .length,
        missingCount: items.filter(function (i) { return i.classification === "Missing"; }).length,
        unassessedCount: items.filter(function (i) { return i.classification === "Unassessed"; })
            .length,
        items: items,
        priorityGaps: items.filter(function (i) { return i.classification === "Missing" || i.classification === "Developing"; }),
        unassessedSkills: items.filter(function (i) { return i.classification === "Unassessed"; }),
    };
}
