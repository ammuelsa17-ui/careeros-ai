import assert from "node:assert/strict";
import {
  _resetAiGuardForTests,
  AiGuardError,
  checkAndConsumeDailyAiQuota,
  checkAndConsumeGlobalAiBudget,
  executeGuardedAiGeneration,
  releaseDistributedLock,
  renewDistributedLock,
} from "@/lib/security/ai-guard";
import {
  _resetInMemoryRateLimitStoreForTests,
  checkRateLimit,
} from "@/lib/security/rate-limit";

async function runTest(name: string, fn: () => void | Promise<void>) {
  _resetAiGuardForTests();
  _resetInMemoryRateLimitStoreForTests();
  await fn();
  console.log(`✅ PASS: ${name}`);
}

async function main() {
  const origUrl = process.env.UPSTASH_REDIS_REST_URL;
  const origToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  const origQuota = process.env.AI_DAILY_QUOTA_PER_USER;
  const origBudget = process.env.AI_DAILY_GLOBAL_BUDGET;
  const origFailClosed = process.env.AI_FAIL_CLOSED_ON_REDIS_OUTAGE;

  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  delete process.env.AI_FAIL_CLOSED_ON_REDIS_OUTAGE;
  process.env.AI_DAILY_QUOTA_PER_USER = "3";
  process.env.AI_DAILY_GLOBAL_BUDGET = "100";

  try {
    // 1. Cached responses do NOT consume per-user or global AI quotas
    await runTest("Cached responses bypass Gemini generation and do not consume quotas", async () => {
      let generateCalls = 0;
      const res = await executeGuardedAiGeneration({
        userId: "student-1",
        feature: "digital-twin",
        inputSignature: "sig-1",
        readCached: async () => ({ summary: "cached-twin" }),
        generate: async () => {
          generateCalls += 1;
          return { summary: "fresh-twin" };
        },
      });

      assert.equal(res.cached, true);
      assert.equal(res.quotaConsumed, false);
      assert.equal(generateCalls, 0);

      const q1 = await checkAndConsumeDailyAiQuota("student-1");
      assert.equal(q1.used, 1);
      const b1 = await checkAndConsumeGlobalAiBudget();
      assert.equal(b1.used, 1);
    });

    // 2. Concurrent identical requests coalesce into 1 generation and 1 quota unit
    await runTest("Deduplicates concurrent identical AI requests (1 generation, 1 quota unit)", async () => {
      let generateCalls = 0;
      const burst = Array.from({ length: 5 }, () =>
        executeGuardedAiGeneration({
          userId: "student-dedup",
          feature: "roadmap",
          inputSignature: "sig-same",
          generate: async () => {
            generateCalls += 1;
            await new Promise((r) => setTimeout(r, 25));
            return { roadmapId: "rm-1" };
          },
        })
      );

      const results = await Promise.all(burst);
      assert.equal(generateCalls, 1);
      assert.equal(results.filter((r) => !r.deduplicated).length, 1);
      assert.equal(results.filter((r) => r.deduplicated).length, 4);

      const nextQuota = await checkAndConsumeDailyAiQuota("student-dedup");
      assert.equal(nextQuota.used, 2);
    });

    // 3. Cross-user isolation, global budget enforcement, & cached read preservation
    await runTest("Enforces per-user quota, global daily budget, and preserves cached reads", async () => {
      for (let i = 0; i < 3; i += 1) {
        const gen = await executeGuardedAiGeneration({
          userId: "student-a",
          feature: "interview",
          inputSignature: `sig-${i}`,
          generate: async () => ({ ok: i }),
        });
        assert.equal(gen.quotaConsumed, true);
      }

      await assert.rejects(
        () =>
          executeGuardedAiGeneration({
            userId: "student-a",
            feature: "interview",
            inputSignature: "sig-4",
            generate: async () => ({ ok: 4 }),
          }),
        (err: unknown) =>
          err instanceof AiGuardError &&
          err.status === 429 &&
          err.code === "AI_DAILY_QUOTA_EXCEEDED"
      );

      // Cached read for student-a STILL succeeds
      const cachedRes = await executeGuardedAiGeneration({
        userId: "student-a",
        feature: "interview",
        inputSignature: "sig-1",
        readCached: async () => ({ ok: 1 }),
        generate: async () => ({ ok: 999 }),
      });
      assert.equal(cachedRes.cached, true);

      // Now cap global daily budget to 3 (already 3 used) -> student-b hits global budget
      process.env.AI_DAILY_GLOBAL_BUDGET = "3";
      await assert.rejects(
        () =>
          executeGuardedAiGeneration({
            userId: "student-b",
            feature: "interview",
            inputSignature: "sig-b",
            generate: async () => ({ ok: "b" }),
          }),
        (err: unknown) =>
          err instanceof AiGuardError &&
          err.status === 429 &&
          err.code === "AI_GLOBAL_BUDGET_EXCEEDED"
      );
      process.env.AI_DAILY_GLOBAL_BUDGET = "100";
    });

    // 4. Redis lock ownership, atomic release, and heartbeat renewal during long requests
    await runTest("Verifies Redis lock ownership, heartbeat renewal, and atomic Lua release", async () => {
      const origFetch = globalThis.fetch;
      process.env.UPSTASH_REDIS_REST_URL = "https://example-redis.upstash.io";
      process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";

      // Simulated Redis KV store for lock ownership tests
      const kv = new Map<string, string>();
      let renewCalls = 0;
      let releaseCalls = 0;

      try {
        globalThis.fetch = (async (_url: RequestInfo | URL, init?: RequestInit) => {
          const cmd = JSON.parse(String(init?.body)) as (string | number)[];
          const op = String(cmd[0]).toUpperCase();

          if (op === "SET") {
            const key = String(cmd[1]);
            const token = String(cmd[2]);
            if (kv.has(key)) {
              return new Response(JSON.stringify({ result: null }), { status: 200 });
            }
            kv.set(key, token);
            return new Response(JSON.stringify({ result: "OK" }), { status: 200 });
          }

          if (op === "EVAL") {
            const script = String(cmd[1]);
            const key = String(cmd[3]);
            const arg1 = String(cmd[4]);

            if (script.includes("PEXPIRE") && script.includes("GET")) {
              renewCalls += 1;
              return new Response(
                JSON.stringify({ result: kv.get(key) === arg1 ? 1 : 0 }),
                { status: 200 }
              );
            }
            if (script.includes("DEL") && script.includes("GET")) {
              releaseCalls += 1;
              if (kv.get(key) === arg1) {
                kv.delete(key);
                return new Response(JSON.stringify({ result: 1 }), { status: 200 });
              }
              return new Response(JSON.stringify({ result: 0 }), { status: 200 });
            }
            // Quota/budget EVAL
            return new Response(JSON.stringify({ result: [1, 3600] }), { status: 200 });
          }

          return new Response(JSON.stringify({ result: null }), { status: 200 });
        }) as typeof fetch;

        // Long generation (65ms) with 20ms renewal interval -> should renew >= 2 times & release atomically
        const out = await executeGuardedAiGeneration({
          userId: "student-long",
          feature: "roadmap",
          inputSignature: "sig-long",
          lockTtlMs: 200,
          renewIntervalMs: 20,
          generate: async () => {
            await new Promise((r) => setTimeout(r, 65));
            return { done: true };
          },
        });
        assert.deepEqual(out.value, { done: true });
        assert.ok(renewCalls >= 2, `Expected >=2 renewals, got ${renewCalls}`);
        assert.equal(releaseCalls, 1);
        assert.equal(kv.size, 0);

        // Wrong owner token cannot renew or release another owner's lock
        kv.set("ai:dedup:test-key", "owner-token-1");
        assert.equal(
          await renewDistributedLock("ai:dedup:test-key", "wrong-token"),
          false
        );
        assert.equal(
          await releaseDistributedLock("ai:dedup:test-key", "wrong-token"),
          false
        );
        assert.equal(kv.get("ai:dedup:test-key"), "owner-token-1");
        assert.equal(
          await releaseDistributedLock("ai:dedup:test-key", "owner-token-1"),
          true
        );
        assert.equal(kv.has("ai:dedup:test-key"), false);
      } finally {
        globalThis.fetch = origFetch;
        delete process.env.UPSTASH_REDIS_REST_URL;
        delete process.env.UPSTASH_REDIS_REST_TOKEN;
      }
    });

    // 5. Fail-closed by default on Redis outage while preserving cached reads
    await runTest("Fails closed on Redis outage for uncached AI while preserving cached reads", async () => {
      const origFetch = globalThis.fetch;
      process.env.UPSTASH_REDIS_REST_URL = "https://example-redis.upstash.io";
      process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";
      delete process.env.AI_FAIL_CLOSED_ON_REDIS_OUTAGE; // default = fail-closed

      try {
        globalThis.fetch = (async () => {
          throw new Error("ECONNREFUSED");
        }) as typeof fetch;

        // Uncached AI generation fails closed with 503
        await assert.rejects(
          () =>
            executeGuardedAiGeneration({
              userId: "outage-user",
              feature: "digital-twin",
              inputSignature: "sig-miss",
              generate: async () => ({ shouldNotRun: true }),
            }),
          (err: unknown) =>
            err instanceof AiGuardError &&
            err.status === 503 &&
            err.code === "AI_SERVICE_UNAVAILABLE"
        );

        // Cached read STILL succeeds even during Redis outage!
        const cachedDuringOutage = await executeGuardedAiGeneration({
          userId: "outage-user",
          feature: "digital-twin",
          inputSignature: "sig-hit",
          readCached: async () => ({ cachedTwin: true }),
          generate: async () => ({ cachedTwin: false }),
        });
        assert.equal(cachedDuringOutage.cached, true);
        assert.deepEqual(cachedDuringOutage.value, { cachedTwin: true });

        // Proxy rate limit for AI bucket also fails closed when AI_FAIL_CLOSED_ON_REDIS_OUTAGE !== "false"
        const rlFailClosed = await checkRateLimit({
          clientIp: "203.0.113.88",
          userId: "outage-user",
          pathname: "/api/interview",
          method: "POST",
        });
        assert.equal(rlFailClosed.allowed, false);
        assert.equal(rlFailClosed.degraded, true);
      } finally {
        globalThis.fetch = origFetch;
        delete process.env.UPSTASH_REDIS_REST_URL;
        delete process.env.UPSTASH_REDIS_REST_TOKEN;
      }
    });

    console.log("--- All AI guard & quota assertions passed ---");
  } finally {
    if (origUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = origUrl;
    if (origToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = origToken;
    if (origQuota === undefined) delete process.env.AI_DAILY_QUOTA_PER_USER;
    else process.env.AI_DAILY_QUOTA_PER_USER = origQuota;
    if (origBudget === undefined) delete process.env.AI_DAILY_GLOBAL_BUDGET;
    else process.env.AI_DAILY_GLOBAL_BUDGET = origBudget;
    if (origFailClosed === undefined)
      delete process.env.AI_FAIL_CLOSED_ON_REDIS_OUTAGE;
    else process.env.AI_FAIL_CLOSED_ON_REDIS_OUTAGE = origFailClosed;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
