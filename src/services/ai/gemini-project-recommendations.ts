import { GeminiDiscoveryError } from '@/services/ai/gemini-discovery';
import { PROJECT_RECOMMENDATIONS_SCHEMA } from '@/schemas/project-recommendations';
import type { StudentProfile } from '@/types/profile';

const PRIMARY_MODEL = 'gemini-1.5-flash-lite';
const FALLBACK_MODEL = 'gemini-1.5-flash';

function buildPrompt({ profile, interests }: { profile: StudentProfile; interests: string[] }): string {
  return [
    'You are an expert career advisor. Generate a personalised list of project recommendations for a student.',
    'Provide 3-5 project ideas that align with the student\'s education, interests, and weekly learning capacity.',
    `Student weekly learning hours: ${profile.weeklyLearningHours}`,
    `Education: ${profile.education}`,
    `Interests: ${interests.join(', ')}`,
    'Return a JSON array of objects with fields: projectTitle, description, estimatedHours, relevanceScore (0-100).',
  ].join('\n');
}

export async function generateProjectRecommendations(params: {
  profile: StudentProfile;
  interests: string[];
}): Promise<{ projects: any[]; modelUsed: string }> {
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
            responseSchema: PROJECT_RECOMMENDATIONS_SCHEMA,
          },
        }),
        signal: AbortSignal.timeout(20000),
      });
    } catch (err) {
      if (model === FALLBACK_MODEL) {
        const isTimeout = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
        throw new GeminiDiscoveryError(
          isTimeout ? 'Gemini API request timed out.' : 'Unable to reach Gemini API.',
          502,
          'AI_UNAVAILABLE',
          true
        );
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
  return { projects: data.projects ?? [], modelUsed: usedModel };
}
