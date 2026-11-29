import { createClient } from '@/services/db/supabase/server';
import { generateProgressTracking } from '@/services/ai/gemini-progress-tracking';
import { getStudentProfileForUser } from '@/services/db/profiles';

export async function GET(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response('Unauthorized', { status: 401 });

  const { profile, error } = await getStudentProfileForUser(user.id);
  if (error || !profile) return new Response('Profile error', { status: 500 });

  const { progress, modelUsed } = await generateProgressTracking({ profile });

  // Upsert progress record
  await supabase.from('progress_tracking').upsert({
    user_id: user.id,
    progress: progress,
    model_used: modelUsed,
    created_at: new Date().toISOString()
  }, { onConflict: 'user_id' });

  return new Response(JSON.stringify({ progress, modelUsed }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  });
}
