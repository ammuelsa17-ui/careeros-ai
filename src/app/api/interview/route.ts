import { NextResponse } from 'next/server';
import { createClient } from '@/services/db/supabase/server';
import { generateInterview } from '@/services/ai/gemini-interview';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const userId = searchParams.get('userId');
  if (!userId) {
    return NextResponse.json({ error: 'Missing userId' }, { status: 400 });
  }

  const supabase = await createClient();
  // Fetch user profile (ensure user exists)
  const { data: profile, error: profileError } = await supabase
    .from('student_profiles')
    .select('*')
    .eq('user_id', userId)
    .single();
  if (profileError || !profile) {
    return NextResponse.json({ error: 'User profile not found' }, { status: 404 });
  }

  // Generate interview preparation content via Gemini service
  const { interview, modelUsed } = await generateInterview({ profile });

  // Upsert into interview_preparation table
  const { error: upsertError } = await supabase
    .from('interview_preparation')
    .upsert({
      user_id: userId,
      title: interview.title,
      questions: interview.questions,
      model_used: modelUsed,
    })
    .select();

  if (upsertError) {
    return NextResponse.json({ error: upsertError.message }, { status: 500 });
  }

  return NextResponse.json({ interview });


}
