import { NextResponse } from "next/server";
import { GeminiDiscoveryError } from "@/services/ai/gemini-discovery";
import { generateInterview } from "@/services/ai/gemini-interview";
import { getStudentProfileForUser } from "@/services/db/profiles";
import { createClient } from "@/services/db/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { profile, error: profileError } = await getStudentProfileForUser(user.id);
  if (profileError) {
    return NextResponse.json({ error: profileError }, { status: 500 });
  }
  if (!profile) {
    return NextResponse.json(
      { error: "Student profile not found" },
      { status: 404 }
    );
  }

  try {
    const { interview, modelUsed } = await generateInterview({ profile });

    const { error: upsertError } = await supabase
      .from("interview_preparation")
      .upsert(
        {
          user_id: user.id,
          title: interview.title,
          questions: interview.questions,
          model_used: modelUsed,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );

    if (upsertError) {
      return NextResponse.json(
        { error: upsertError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ interview, modelUsed });
  } catch (err) {
    if (err instanceof GeminiDiscoveryError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { error: "Failed to generate interview preparation." },
      { status: 500 }
    );
  }
}
