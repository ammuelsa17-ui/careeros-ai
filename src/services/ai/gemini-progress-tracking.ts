import { GeminiDiscoveryError } from '@/services/ai/gemini-discovery';
import { PROGRESS_SCHEMA } from '@/schemas/progress';
import type { StudentProfile } from '@/types/profile';

const PRIMARY_MODEL = 'gemini-1.5-flash-lite';
const FALLBACK_MODEL = 'gemini-1.5-flash';

function buildPrompt({ profile }: { profile: StudentProfile }): string {
  return [
    'You are an AI career coach. Generate a concise progress summary for the student based on their profile and previously completed roadmap milestones.',
    `Weekly learning hours: ${profile.weeklyLearningHours}`,
    `Target career: ${profile.targetCareer}`,
    `Completed skills: ${profile.skills.join(', ')}`,
    'Return a JSON object with fields: summary, milestonesCompleted (array of strings), nextSteps (array of strings), modelUsed (string).',
  ].join('\n');
}

export async function generateProgressTracking(params: { profile: StudentProfile }): Promise<{ progress: any; modelUsed: string }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new GeminiDiscoveryError('GEMINI_API_KEY missing', 503, 'MISSING_API_KEY', false);
  }

  const prompt = buildPrompt(params);
  const models = [PRIMARY_MODEL, FALLBACK_MODEL];
  let response: Response | null = null;
  let usedModel = PRIMARY_MODEL;

  for (const model of models) {
    usedModel = model;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    try {
      response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.4,
            responseMimeType: 'application/json',
            responseSchema: PROGRESS_SCHEMA,
          },
        }),
        signal: AbortSignal.timeout(20000),
      });
    } catch (err) {
      if (model === FALLBACK_MODEL) {
        const isTimeout = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
        throw new GeminiDiscoveryError(isTimeout ? 'Gemini API request timed out.' : 'Unable to reach Gemini API.', 502, 'AI_UNAVAILABLE', true);
      }
      continue;
    }
    if (response && response.status === 503 && model !== FALLBACK_MODEL) continue;
    break;
  }

  if (!response) {
    throw new GeminiDiscoveryError('Unable to reach Gemini API.', 502, 'AI_UNAVAILABLE', true);
  }
  if (!response.ok) {
    throw new GeminiDiscoveryError(`Gemini API error ${response.status}.`, response.status, 'AI_UNAVAILABLE', true);
  }

  const data = await response.json();
  return { progress: data, modelUsed: usedModel };
}
