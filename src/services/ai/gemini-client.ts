import { z } from "zod";
import { GeminiDiscoveryError } from "@/services/ai/gemini-discovery";

export const PRIMARY_GEMINI_MODEL = "gemini-3.5-flash-lite";
export const FALLBACK_GEMINI_MODEL = "gemini-3.8-flash";

export async function callGeminiStructured<T extends z.ZodTypeAny>(params: {
  prompt: string;
  responseSchema: Record<string, unknown>;
  zodSchema: T;
  temperature?: number;
}): Promise<{ data: z.infer<T>; modelUsed: string }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new GeminiDiscoveryError(
      "GEMINI_API_KEY is not configured on the server.",
      503,
      "MISSING_API_KEY",
      false
    );
  }

  const modelsToTry = [PRIMARY_GEMINI_MODEL, FALLBACK_GEMINI_MODEL];
  let response: Response | null = null;
  let usedModel = PRIMARY_GEMINI_MODEL;

  for (const model of modelsToTry) {
    usedModel = model;
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

    try {
      response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: params.prompt }] }],
          generationConfig: {
            temperature: params.temperature ?? 0.3,
            responseMimeType: "application/json",
            responseSchema: params.responseSchema,
          },
        }),
        signal: AbortSignal.timeout(20000),
      });
    } catch (err) {
      if (model === FALLBACK_GEMINI_MODEL) {
        const isTimeout =
          err instanceof Error &&
          (err.name === "TimeoutError" || err.name === "AbortError");
        throw new GeminiDiscoveryError(
          isTimeout
            ? "Gemini API request timed out. Please retry."
            : "Unable to reach Gemini API. Please retry.",
          502,
          "AI_UNAVAILABLE",
          true
        );
      }
      continue;
    }

    if (response.status === 503 && model !== FALLBACK_GEMINI_MODEL) {
      continue;
    }
    break;
  }

  if (!response) {
    throw new GeminiDiscoveryError(
      "Unable to reach Gemini API. Please retry.",
      502,
      "AI_UNAVAILABLE",
      true
    );
  }

  if (response.status === 429) {
    throw new GeminiDiscoveryError(
      "Gemini API rate limit reached. Please wait a moment and retry.",
      429,
      "RATE_LIMITED",
      true
    );
  }

  if (!response.ok) {
    throw new GeminiDiscoveryError(
      `Gemini API returned status ${response.status}. Please retry.`,
      502,
      "AI_UNAVAILABLE",
      true
    );
  }

  const rawPayload = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
  };

  const text = rawPayload.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new GeminiDiscoveryError(
      "Gemini returned an empty response. Please retry.",
      502,
      "INVALID_AI_OUTPUT",
      true
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(text);
  } catch {
    throw new GeminiDiscoveryError(
      "Gemini returned malformed JSON. Please retry.",
      502,
      "INVALID_AI_OUTPUT",
      true
    );
  }

  const validated = params.zodSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new GeminiDiscoveryError(
      "Gemini output failed schema validation. Please retry.",
      502,
      "INVALID_AI_OUTPUT",
      true
    );
  }

  return { data: validated.data, modelUsed: usedModel };
}
