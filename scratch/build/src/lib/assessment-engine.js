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
exports.sanitizeQuestion = sanitizeQuestion;
exports.selectQuestionsForCareer = selectQuestionsForCareer;
exports.classifyCompetency = classifyCompetency;
exports.gradeAssessmentAttempt = gradeAssessmentAttempt;
var assessment_bank_1 = require("./assessment-bank");
var DIFFICULTY_WEIGHT = {
    beginner: 1,
    intermediate: 1.5,
    advanced: 2,
};
function normalizeSkill(skill) {
    return skill.trim().toLowerCase();
}
function sanitizeQuestion(q) {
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
function selectQuestionsForCareer(career, selfReportedSkills, maxQuestions) {
    if (maxQuestions === void 0) { maxQuestions = 8; }
    var reportedSet = new Set(selfReportedSkills.map(normalizeSkill));
    var targetSkills = __spreadArray(__spreadArray([], career.coreSkills, true), career.secondarySkills, true);
    var targetSkillSet = new Set(targetSkills.map(normalizeSkill));
    var candidates = assessment_bank_1.ASSESSMENT_QUESTION_BANK.filter(function (q) {
        return targetSkillSet.has(normalizeSkill(q.skill));
    });
    // Score each candidate for relevance & adaptive difficulty
    var scored = candidates.map(function (q) {
        var isCore = career.coreSkills.some(function (s) { return normalizeSkill(s) === normalizeSkill(q.skill); });
        var isSelfReported = reportedSet.has(normalizeSkill(q.skill));
        var priority = isCore ? 10 : 4;
        if (isSelfReported) {
            if (q.difficulty === "intermediate")
                priority += 4;
            else if (q.difficulty === "advanced")
                priority += 3;
            else
                priority += 1;
        }
        else {
            if (q.difficulty === "beginner")
                priority += 4;
            else if (q.difficulty === "intermediate")
                priority += 3;
            else
                priority += 1;
        }
        return { question: q, priority: priority };
    });
    scored.sort(function (a, b) { return b.priority - a.priority; });
    // Ensure broad coverage across skills first (1 per skill, then second pass)
    var selected = [];
    var selectedIds = new Set();
    var coveredSkills = new Set();
    for (var _i = 0, scored_1 = scored; _i < scored_1.length; _i++) {
        var item = scored_1[_i];
        if (selected.length >= maxQuestions)
            break;
        var skillKey = normalizeSkill(item.question.skill);
        if (!coveredSkills.has(skillKey)) {
            selected.push(item.question);
            selectedIds.add(item.question.id);
            coveredSkills.add(skillKey);
        }
    }
    for (var _a = 0, scored_2 = scored; _a < scored_2.length; _a++) {
        var item = scored_2[_a];
        if (selected.length >= maxQuestions)
            break;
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
function classifyCompetency(score) {
    if (score === null)
        return "Not Assessed";
    if (score >= 80)
        return "Proficient";
    if (score >= 50)
        return "Developing";
    return "Foundational";
}
function gradeAssessmentAttempt(params) {
    var _a;
    var questionById = new Map(assessment_bank_1.ASSESSMENT_QUESTION_BANK.map(function (q) { return [q.id, q]; }));
    var reportedSet = new Set(params.selfReportedSkills.map(normalizeSkill));
    var allowedCareerSkills = new Set(__spreadArray(__spreadArray([], params.career.coreSkills, true), params.career.secondarySkills, true).map(normalizeSkill));
    var seenQuestionIds = new Set();
    var gradedQuestions = [];
    var totalWeight = 0;
    var earnedWeight = 0;
    var skillStats = new Map();
    for (var _i = 0, _b = params.responses; _i < _b.length; _i++) {
        var resp = _b[_i];
        if (seenQuestionIds.has(resp.questionId)) {
            throw new Error("Duplicate questionId: ".concat(resp.questionId));
        }
        var q = questionById.get(resp.questionId);
        if (!q) {
            throw new Error("Invalid questionId: ".concat(resp.questionId));
        }
        if (!allowedCareerSkills.has(normalizeSkill(q.skill))) {
            throw new Error("Question ".concat(resp.questionId, " (").concat(q.skill, ") does not belong to ").concat(params.career.id));
        }
        seenQuestionIds.add(resp.questionId);
        var isCorrect = resp.selectedOptionIndex === q.correctOptionIndex;
        var weight = DIFFICULTY_WEIGHT[q.difficulty];
        totalWeight += weight;
        if (isCorrect)
            earnedWeight += weight;
        var current = (_a = skillStats.get(q.skill)) !== null && _a !== void 0 ? _a : {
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
            isCorrect: isCorrect,
            explanation: q.explanation,
        });
    }
    var overallScore = totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 0;
    // Build competency results for all coreSkills of the career + any assessed secondary skills
    var allRelevantSkills = Array.from(new Set(__spreadArray(__spreadArray([], params.career.coreSkills, true), Array.from(skillStats.keys()), true)));
    var competencyResults = allRelevantSkills.map(function (skill) {
        var stats = skillStats.get(skill);
        var selfReported = reportedSet.has(normalizeSkill(skill));
        if (!stats || stats.count === 0) {
            return {
                skill: skill,
                score: null,
                level: "Not Assessed",
                questionsAnswered: 0,
                correctCount: 0,
                selfReported: selfReported,
            };
        }
        var score = Math.round((stats.earned / stats.total) * 100);
        return {
            skill: skill,
            score: score,
            level: classifyCompetency(score),
            questionsAnswered: stats.count,
            correctCount: stats.correct,
            selfReported: selfReported,
        };
    });
    var strengths = competencyResults
        .filter(function (c) { return c.level === "Proficient"; })
        .map(function (c) { return c.skill; });
    var weaknesses = competencyResults
        .filter(function (c) { return c.level === "Foundational" || c.level === "Developing"; })
        .map(function (c) { return c.skill; });
    var notAssessed = competencyResults
        .filter(function (c) { return c.level === "Not Assessed"; })
        .map(function (c) { return c.skill; });
    var suggestedNextActions = [];
    if (weaknesses.length > 0) {
        suggestedNextActions.push("Prioritize targeted practice in ".concat(weaknesses.slice(0, 3).join(", "), " where assessment accuracy was below 80%."));
    }
    if (notAssessed.length > 0) {
        suggestedNextActions.push("Build foundational familiarity with ".concat(notAssessed.slice(0, 3).join(", "), " (not yet covered in this diagnostic)."));
    }
    if (strengths.length > 0) {
        suggestedNextActions.push("Leverage your verified strengths in ".concat(strengths.slice(0, 3).join(", "), " in portfolio projects for ").concat(params.career.title, "."));
    }
    if (suggestedNextActions.length === 0) {
        suggestedNextActions.push("Retake the assessment after reviewing core concepts for ".concat(params.career.title, "."));
    }
    return {
        overallScore: overallScore,
        competencyResults: competencyResults,
        strengths: strengths,
        weaknesses: weaknesses,
        suggestedNextActions: suggestedNextActions,
        gradedQuestions: gradedQuestions,
    };
}
