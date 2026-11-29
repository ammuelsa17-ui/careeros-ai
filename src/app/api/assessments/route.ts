import { NextResponse } from "next/server";
import {
  gradeAssessmentAttempt,
  selectQuestionsForCareer,
} from "@/lib/assessment-engine";
import { getCareerPathById } from "@/lib/career-paths";
import { submitAssessmentSchema } from "@/schemas/assessment";
import {
  getSkillAssessmentsForUser,
  resolveCareerForAssessment,
  saveSkillAssessmentForUser,
} from "@/services/db/assessments";
import { getCareerDiscoveryForUser } from "@/services/db/career-discovery";
import {
  getAuthenticatedUser,
  getStudentProfileForUser,
} from "@/services/db/profiles";

export async function GET(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const requestedCareerId = searchParams.get("careerId");

  const [
    { profile, error: profileError },
    { discovery },
    { assessments, error: historyError },
  ] = await Promise.all([
    getStudentProfileForUser(user.id),
    getCareerDiscoveryForUser(user.id),
    getSkillAssessmentsForUser(user.id),
  ]);

  if (profileError || historyError) {
    return NextResponse.json(
      { error: profileError ?? historyError ?? "Failed to load assessment." },
      { status: 500 }
    );
  }

  if (!profile) {
    return NextResponse.json(
      { error: "Complete student profile onboarding first." },
      { status: 400 }
    );
  }

  const career = resolveCareerForAssessment({
    requestedCareerId,
    selectedCareerId: discovery?.selectedCareerId ?? null,
    profile,
  });

  // Sanitized questions only: answer keys and explanations are never included before submission
  const questions = selectQuestionsForCareer(career, profile.skills, 8);

  return NextResponse.json({
    career,
    questions,
    history: assessments,
  });
}

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = submitAssessmentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid assessment payload." },
      { status: 400 }
    );
  }

  const { profile, error: profileError } = await getStudentProfileForUser(
    user.id
  );
  if (profileError) {
    return NextResponse.json({ error: profileError }, { status: 500 });
  }
  if (!profile) {
    return NextResponse.json(
      { error: "Complete student profile onboarding first." },
      { status: 400 }
    );
  }

  const career = getCareerPathById(parsed.data.careerId);
  if (!career) {
    return NextResponse.json({ error: "Unknown career path." }, { status: 400 });
  }

  const expectedQuestions = selectQuestionsForCareer(career, profile.skills, 8);
  const expectedIds = new Set(expectedQuestions.map((q) => q.id));
  const submittedIds = new Set(parsed.data.responses.map((r) => r.questionId));

  if (
    submittedIds.size !== expectedIds.size ||
    !Array.from(expectedIds).every((id) => submittedIds.has(id))
  ) {
    return NextResponse.json(
      {
        error: `All ${expectedIds.size} assigned assessment questions must be answered before submission.`,
      },
      { status: 400 }
    );
  }

  let graded;
  try {
    graded = gradeAssessmentAttempt({
      career,
      selfReportedSkills: profile.skills,
      responses: parsed.data.responses,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Invalid assessment submission.",
      },
      { status: 400 }
    );
  }

  const { assessment, error: saveError } = await saveSkillAssessmentForUser({
    userId: user.id,
    careerId: career.id,
    careerTitle: career.title,
    questionIds: graded.gradedQuestions.map((q) => q.questionId),
    answers: graded.gradedQuestions,
    overallScore: graded.overallScore,
    competencyResults: graded.competencyResults,
    strengths: graded.strengths,
    weaknesses: graded.weaknesses,
    suggestedNextActions: graded.suggestedNextActions,
  });

  if (saveError || !assessment) {
    return NextResponse.json(
      { error: saveError ?? "Failed to save assessment results." },
      { status: 500 }
    );
  }

  return NextResponse.json({ assessment }, { status: 201 });
}
