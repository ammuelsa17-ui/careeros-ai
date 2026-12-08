import { NextResponse } from "next/server";
import { rankAllCareerPaths } from "@/lib/career-compatibility";
import {
  AiGuardError,
  executeGuardedAiGeneration,
} from "@/lib/security/ai-guard";
import { selectCareerSchema } from "@/schemas/career-discovery";
import {
  GeminiDiscoveryError,
  generateCareerDiscoveryRecommendations,
} from "@/services/ai/gemini-discovery";
import {
  computeProfileSignature,
  getCareerDiscoveryForUser,
  saveCareerDiscoveryForUser,
  selectCareerForUser,
} from "@/services/db/career-discovery";
import {
  getAuthenticatedUser,
  getStudentProfileForUser,
} from "@/services/db/profiles";

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [{ profile, error: profileError }, { discovery, error: discoveryError }] =
    await Promise.all([
      getStudentProfileForUser(user.id),
      getCareerDiscoveryForUser(user.id),
    ]);

  if (profileError || discoveryError) {
    return NextResponse.json(
      { error: profileError ?? discoveryError ?? "Failed to load data." },
      { status: 500 }
    );
  }

  if (!profile) {
    return NextResponse.json(
      { error: "Complete student profile onboarding first.", discovery: null },
      { status: 400 }
    );
  }

  const currentSignature = computeProfileSignature(profile);
  const isStale = discovery
    ? discovery.profileSignature !== currentSignature
    : true;

  return NextResponse.json({
    discovery,
    isStale,
    allPaths: rankAllCareerPaths(profile),
  });
}

export async function POST(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let forceRefresh = false;
  try {
    const body = (await request.json()) as { forceRefresh?: boolean };
    forceRefresh = Boolean(body?.forceRefresh);
  } catch {
    forceRefresh = false;
  }

  const { profile, error: profileError } = await getStudentProfileForUser(
    user.id
  );
  if (profileError) {
    return NextResponse.json({ error: profileError }, { status: 500 });
  }
  if (!profile) {
    return NextResponse.json(
      { error: "Please complete your student profile onboarding first." },
      { status: 400 }
    );
  }

  const currentSignature = computeProfileSignature(profile);
  const { discovery: existing } = await getCareerDiscoveryForUser(user.id);

  if (
    existing &&
    existing.profileSignature === currentSignature &&
    existing.recommendations.length === 3 &&
    !forceRefresh
  ) {
    return NextResponse.json({
      discovery: existing,
      cached: true,
      isStale: false,
      allPaths: rankAllCareerPaths(profile),
    });
  }

  const rankedPaths = rankAllCareerPaths(profile);
  const topThree = rankedPaths.slice(0, 3);

  try {
    const guarded = await executeGuardedAiGeneration({
      userId: user.id,
      feature: "career-discovery",
      inputSignature: currentSignature,
      forceRefresh,
      readCached: async () => {
        const { discovery: latest } = await getCareerDiscoveryForUser(user.id);
        if (
          latest &&
          latest.profileSignature === currentSignature &&
          latest.recommendations.length === 3
        ) {
          return latest;
        }
        return null;
      },
      generate: async () => {
        const { recommendations, modelUsed } =
          await generateCareerDiscoveryRecommendations(profile, topThree);

        const { discovery, error: saveError } =
          await saveCareerDiscoveryForUser({
            userId: user.id,
            profileSignature: currentSignature,
            recommendations,
            modelUsed,
            selectedCareerId: existing?.selectedCareerId ?? null,
          });

        if (saveError || !discovery) {
          throw new Error(saveError ?? "Failed to save career recommendations.");
        }
        return discovery;
      },
    });

    return NextResponse.json({
      discovery: guarded.value,
      cached: guarded.cached,
      isStale: false,
      allPaths: rankedPaths,
    });
  } catch (err) {
    if (err instanceof AiGuardError) {
      return NextResponse.json(
        {
          error: err.message,
          code: err.code,
          retryAfter: err.retryAfter,
          retryable: true,
        },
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
        {
          error: err.message,
          code: err.code,
          retryable: err.retryable,
        },
        { status: err.status }
      );
    }

    return NextResponse.json(
      {
        error: "Unexpected error generating career recommendations.",
        retryable: true,
      },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const parsed = selectCareerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid career ID." },
      { status: 400 }
    );
  }

  const result = await selectCareerForUser(user.id, parsed.data.careerId);
  if (result.error) {
    return NextResponse.json({ error: result.error }, { status: 500 });
  }

  return NextResponse.json({
    selectedCareerId: result.selectedCareerId,
    selectedCareerTitle: result.selectedCareerTitle,
  });
}
