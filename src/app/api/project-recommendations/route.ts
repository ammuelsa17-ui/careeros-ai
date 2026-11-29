import { createClient } from '@/services/db/supabase/server';
import { generateProjectRecommendations } from '@/services/ai/gemini-project-recommendations';
import { getStudentProfileForUser } from '@/services/db/profiles';

export async function GET(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response('Unauthorized', { status: 401 });

  const { profile, error } = await getStudentProfileForUser(user.id);
  if (error || !profile) return new Response('Profile error', { status: 500 });

  const { data: interestsData, error: interestsErr } = await supabase
    .from('user_interests')
    .select('interest')
    .eq('user_id', user.id);
  if (interestsErr) return new Response('Interests error', { status: 500 });
  const interests = interestsData?.map((i:any)=>i.interest) ?? [];

  const { projects, modelUsed } = await generateProjectRecommendations({ profile, interests });

  // Persist recommendations (upsert)
  await supabase.from('project_recommendations').upsert({
    user_id: user.id,
    recommendations: projects,
    model_used: modelUsed,
    created_at: new Date().toISOString()
  }, { onConflict: 'user_id' });

  return new Response(JSON.stringify({ projects, modelUsed }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}
