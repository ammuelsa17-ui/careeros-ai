import { NextResponse } from "next/server";
import { z } from "zod";
import { computeConnectedInputSignature } from "@/lib/digital-twin-engine";
import {
  AiGuardError,
  executeGuardedAiGeneration,
} from "@/lib/security/ai-guard";
import { GeminiDiscoveryError } from "@/services/ai/gemini-discovery";
import { evaluateInterviewAnswer } from "@/services/ai/gemini-interview";
import { getUnifiedCareerReadinessForUser } from "@/services/db/readiness";
import { createClient } from "@/services/db/supabase/server";

const requestSchema = z.object({
  question: z.string().trim().min(5).max(1000),
  answer: z.string().trim().min(10).max(4000),
  targetRole: z.string().trim().optional(),
});

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please provide both a question and an answer (min 10 chars)." },
      { status: 400 }
    );
  }

  const readiness = await getUnifiedCareerReadinessForUser(user.id);
  const targetRole = parsed.data.targetRole || readiness.careerTitle || "Software Engineer";

  try {
    const evalSignature = computeConnectedInputSignature({
      targetRole,
      question: parsed.data.question,
      answer: parsed.data.answer,
    });

    const guarded = await executeGuardedAiGeneration({
      userId: user.id,
      feature: "interview-evaluate",
      inputSignature: evalSignature,
      forceRefresh: true,
      generate: async () =>
        evaluateInterviewAnswer({
          question: parsed.data.question,
          answer: parsed.data.answer,
          targetRole,
        }),
    });

    return NextResponse.json({
      evaluation: guarded.value.evaluation,
      modelUsed: guarded.value.modelUsed,
    });
  } catch (err) {
    if (err instanceof AiGuardError) {
      return NextResponse.json(
        { error: err.message, code: err.code, retryAfter: err.retryAfter },
        {
          status: err.status,
          headers: err.retryAfter
            ? { "Retry-After": String(err.retryAfter) }
            : undefined,
        }
      );
    }
    if (err instanceof GeminiDiscoveryError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { error: "Unable to evaluate answer right now." },
      { status: 500 }
    );
  }
}
