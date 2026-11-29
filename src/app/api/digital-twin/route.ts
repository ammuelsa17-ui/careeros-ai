import { NextResponse } from "next/server";
import { GeminiDiscoveryError } from "@/services/ai/gemini-discovery";
import { generateDigitalTwin } from "@/services/ai/gemini-digital-twin";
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
    const { twin, modelUsed } = await generateDigitalTwin({ profile });

    const { error: upsertError } = await supabase
      .from("digital_twin")
      .upsert(
        {
          user_id: user.id,
          twin,
          model_used: modelUsed,
          created_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );

    if (upsertError) {
      return NextResponse.json(
        { error: upsertError.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ twin, modelUsed });
  } catch (err) {
    if (err instanceof GeminiDiscoveryError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.status }
      );
    }
    return NextResponse.json(
      { error: "Failed to generate digital twin." },
      { status: 500 }
    );
  }
}
