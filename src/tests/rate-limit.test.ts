import assert from "node:assert/strict";
import { extractTrustedClientIp } from "@/lib/security/client-ip";
import {
  _resetInMemoryRateLimitStoreForTests,
  buildRateLimitHeaders,
  checkRateLimit,
  RATE_LIMIT_POLICIES,
  resolveRateLimitBucket,
} from "@/lib/security/rate-limit";

async function runTest(name: string, fn: () => void | Promise<void>) {
  _resetInMemoryRateLimitStoreForTests();
  await fn();
  console.log(`✅ PASS: ${name}`);
}

function makeHeaders(map: Record<string, string>) {
  const lower = new Map(
    Object.entries(map).map(([k, v]) => [k.toLowerCase(), v])
  );
  return {
    get(name: string) {
      return lower.get(name.toLowerCase()) ?? null;
    },
  };
}

async function main() {
  // 1. Route & HTTP method classification (including PATCH & AI GET routes)
  await runTest("Classifies PATCH, PUT, DELETE, POST, GET, HEAD, OPTIONS, auth, and AI routes", () => {
    assert.equal(resolveRateLimitBucket("/login", "POST"), "auth");
    assert.equal(resolveRateLimitBucket("/signup", "POST"), "auth");
    assert.equal(resolveRateLimitBucket("/api/auth/reset-password", "POST"), "auth");
    assert.equal(resolveRateLimitBucket("/forgot-password", "POST"), "auth");

    // Cache-only GET on AI endpoints maps to read; POST triggers Gemini AI (ai bucket)
    assert.equal(resolveRateLimitBucket("/api/interview", "GET"), "read");
    assert.equal(resolveRateLimitBucket("/api/interview", "POST"), "ai");
    assert.equal(resolveRateLimitBucket("/api/interview/evaluate", "POST"), "ai");
    assert.equal(resolveRateLimitBucket("/api/progress-tracking", "GET"), "read");
    assert.equal(resolveRateLimitBucket("/api/progress-tracking", "POST"), "ai");
    assert.equal(resolveRateLimitBucket("/api/project-recommendations", "GET"), "read");
    assert.equal(resolveRateLimitBucket("/api/project-recommendations", "POST"), "ai");
    assert.equal(resolveRateLimitBucket("/api/digital-twin", "GET"), "read");
    assert.equal(resolveRateLimitBucket("/api/digital-twin", "POST"), "ai");

    // Mixed endpoints: POST triggers Gemini AI, GET is read, PATCH is write
    assert.equal(resolveRateLimitBucket("/api/roadmap", "POST"), "ai");
    assert.equal(resolveRateLimitBucket("/api/roadmap", "GET"), "read");
    assert.equal(resolveRateLimitBucket("/api/roadmap", "PATCH"), "write");

    assert.equal(resolveRateLimitBucket("/api/career-discovery", "POST"), "ai");
    assert.equal(resolveRateLimitBucket("/api/career-discovery", "GET"), "read");
    assert.equal(resolveRateLimitBucket("/api/career-discovery", "PATCH"), "write");

    assert.equal(resolveRateLimitBucket("/api/assessments", "GET"), "read");
    assert.equal(resolveRateLimitBucket("/api/assessments", "HEAD"), "read");
    assert.equal(resolveRateLimitBucket("/api/assessments", "OPTIONS"), "read");
    assert.equal(resolveRateLimitBucket("/api/assessments", "POST"), "write");
    assert.equal(resolveRateLimitBucket("/api/assessments", "PUT"), "write");
    assert.equal(resolveRateLimitBucket("/api/assessments", "DELETE"), "write");
    assert.equal(resolveRateLimitBucket("/api/assessments", "PATCH"), "write");
  });

  // 2. Trusted IP extraction & spoofing resistance
  await runTest("Resists X-Forwarded-For spoofing and prefers trusted platform headers", () => {
    const vercelReq = makeHeaders({
      "x-forwarded-for": "1.2.3.4, 5.6.7.8",
      "x-vercel-forwarded-for": "203.0.113.42",
    });
    assert.equal(extractTrustedClientIp(vercelReq), "203.0.113.42");

    const cfReq = makeHeaders({
      "x-forwarded-for": "1.2.3.4",
      "cf-connecting-ip": "198.51.100.77",
    });
    assert.equal(extractTrustedClientIp(cfReq), "198.51.100.77");

    // Without platform headers, use rightmost valid IP in x-forwarded-for
    const xffReq = makeHeaders({
      "x-forwarded-for": "10.0.0.1, 198.51.100.99",
    });
    assert.equal(extractTrustedClientIp(xffReq), "198.51.100.99");

    // Malformed header falls back safely
    const badReq = makeHeaders({
      "x-forwarded-for": "not-an-ip; DROP TABLE",
    });
    assert.equal(extractTrustedClientIp(badReq), "127.0.0.1");
  });

  // 3. Concurrent requests & atomic counting
  await runTest("Enforces exact limit under concurrent request burst", async () => {
    const t0 = 1_700_000_000_000;
    const aiLimit = RATE_LIMIT_POLICIES.ai.limit; // 15
    const burst = Array.from({ length: aiLimit + 5 }, () =>
      checkRateLimit({
        clientIp: "203.0.113.10",
        userId: "user-concurrent",
        pathname: "/api/roadmap",
        method: "POST",
        now: t0,
      })
    );

    const results = await Promise.all(burst);
    const allowedCount = results.filter((r) => r.allowed).length;
    const blockedCount = results.filter((r) => !r.allowed).length;

    assert.equal(allowedCount, aiLimit);
    assert.equal(blockedCount, 5);
    const blocked = results.find((r) => !r.allowed);
    assert.ok(blocked && blocked.retryAfter > 0);
    assert.equal(blocked.remaining, 0);
  });

  // 4. Rate-limit window expiry
  await runTest("Resets rate-limit quota after window expires", async () => {
    const t0 = 1_700_000_000_000;
    const authLimit = RATE_LIMIT_POLICIES.auth.limit; // 10

    for (let i = 0; i < authLimit; i += 1) {
      const res = await checkRateLimit({
        clientIp: "203.0.113.20",
        pathname: "/login",
        method: "POST",
        now: t0,
      });
      assert.equal(res.allowed, true);
    }

    const blocked = await checkRateLimit({
      clientIp: "203.0.113.20",
      pathname: "/login",
      method: "POST",
      now: t0 + 1_000,
    });
    assert.equal(blocked.allowed, false);

    // Advance past 60s window
    const afterExpiry = await checkRateLimit({
      clientIp: "203.0.113.20",
      pathname: "/login",
      method: "POST",
      now: t0 + RATE_LIMIT_POLICIES.auth.windowMs + 1,
    });
    assert.equal(afterExpiry.allowed, true);
    assert.equal(afterExpiry.remaining, authLimit - 1);
  });

  // 5. Authenticated user isolation & IP-rotation resistance
  await runTest("Isolates authenticated users on shared IP and blocks IP rotation", async () => {
    const t0 = 1_700_000_000_000;
    const sharedIp = "198.51.100.50";
    const aiLimit = RATE_LIMIT_POLICIES.ai.limit; // 15

    // Exhaust user-a's AI quota
    for (let i = 0; i < aiLimit; i += 1) {
      const res = await checkRateLimit({
        clientIp: sharedIp,
        userId: "user-a",
        pathname: "/api/interview",
        method: "POST",
        now: t0,
      });
      assert.equal(res.allowed, true);
    }

    // user-a is now blocked on sharedIp
    const userABlocked = await checkRateLimit({
      clientIp: sharedIp,
      userId: "user-a",
      pathname: "/api/interview",
      method: "POST",
      now: t0,
    });
    assert.equal(userABlocked.allowed, false);

    // user-a rotating IP is STILL blocked by user-a's per-user limit
    const userARotatedIp = await checkRateLimit({
      clientIp: "198.51.100.99",
      userId: "user-a",
      pathname: "/api/interview",
      method: "POST",
      now: t0,
    });
    assert.equal(userARotatedIp.allowed, false);

    // user-b on the exact same sharedIp is NOT blocked
    const userBAllowed = await checkRateLimit({
      clientIp: sharedIp,
      userId: "user-b",
      pathname: "/api/interview",
      method: "POST",
      now: t0,
    });
    assert.equal(userBAllowed.allowed, true);
  });

  // 6. Memory bound protection
  await runTest("Caps in-memory fallback store at MAX_STORE_ENTRIES (10,000)", async () => {
    const t0 = 1_700_000_000_000;
    for (let i = 0; i < 10_050; i += 1) {
      await checkRateLimit({
        clientIp: `10.0.${Math.floor(i / 256)}.${i % 256}`,
        pathname: "/api/assessments",
        method: "GET",
        now: t0,
      });
    }

    const store = (
      globalThis as unknown as { __careerosRateLimitStore?: Map<string, unknown> }
    ).__careerosRateLimitStore;
    assert.ok(store);
    assert.ok(store.size <= 10_000, `Expected store size <= 10000, got ${store.size}`);
  });

  // 7. Upstash Redis atomic EVAL & safe fallback when Redis is unavailable
  await runTest("Uses Upstash REST EVAL when configured and falls back safely on failure", async () => {
    const origUrl = process.env.UPSTASH_REDIS_REST_URL;
    const origToken = process.env.UPSTASH_REDIS_REST_TOKEN;
    const origFetch = globalThis.fetch;

    try {
      process.env.UPSTASH_REDIS_REST_URL = "https://example-redis.upstash.io";
      process.env.UPSTASH_REDIS_REST_TOKEN = "secret-test-token";

      let capturedAuth = "";
      globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
        const headers = init?.headers as Record<string, string>;
        capturedAuth = headers?.Authorization ?? "";
        return new Response(JSON.stringify({ result: [16, 45_000] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as typeof fetch;

      const upstashBlocked = await checkRateLimit({
        clientIp: "203.0.113.30",
        pathname: "/api/digital-twin",
        method: "POST",
      });
      assert.equal(capturedAuth, "Bearer secret-test-token");
      assert.equal(upstashBlocked.backend, "upstash");
      assert.equal(upstashBlocked.allowed, false);
      assert.equal(upstashBlocked.retryAfter, 45);

      const headers = buildRateLimitHeaders(upstashBlocked);
      assert.equal(headers["Retry-After"], "45");
      assert.equal(headers["X-RateLimit-Remaining"], "0");
      assert.equal(headers["X-RateLimit-Policy"], "ai");

      // Simulate Redis outage -> safe fallback to memory-fallback
      globalThis.fetch = (async () => {
        throw new Error("ECONNREFUSED");
      }) as typeof fetch;

      const fallbackAiRes = await checkRateLimit({
        clientIp: "203.0.113.31",
        pathname: "/api/digital-twin",
        method: "POST",
      });
      assert.equal(fallbackAiRes.backend, "degraded-fallback");
      assert.equal(fallbackAiRes.degraded, true);
      assert.equal(fallbackAiRes.allowed, false);

      const fallbackCachedGetRes = await checkRateLimit({
        clientIp: "203.0.113.31",
        pathname: "/api/digital-twin",
        method: "GET",
      });
      assert.equal(fallbackCachedGetRes.backend, "degraded-fallback");
      assert.equal(fallbackCachedGetRes.degraded, true);
      assert.equal(fallbackCachedGetRes.allowed, true);
    } finally {
      globalThis.fetch = origFetch;
      if (origUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
      else process.env.UPSTASH_REDIS_REST_URL = origUrl;
      if (origToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
      else process.env.UPSTASH_REDIS_REST_TOKEN = origToken;
    }
  });

  console.log("--- All rate-limit security assertions passed ---");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
