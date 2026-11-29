import { createClient } from '@/services/db/supabase/server';
import { generateDigitalTwin } from '@/services/ai/gemini-digital-twin';
import { getStudentProfileForUser } from '@/services/db/profiles';

export async function GET(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response('Unauthorized', { status: 401 });

  const { profile, error } = await getStudentProfileForUser(user.id);
  if (error || !profile) return new Response('Profile error', { status: 500 });

  const { twin, modelUsed } = await generateDigitalTwin({ profile });

  await supabase.from('digital_twin').upsert({
    user_id: user.id,
    twin: twin,
    model_used: modelUsed,
    created_at: new Date().toISOString()
  }, { onConflict: 'user_id' });

  return new Response(JSON.stringify({ twin, modelUsed }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' }
  });
}
