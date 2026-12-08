export class AiGuardError extends Error {
  readonly status: number;
  readonly code: string;
  readonly retryAfter?: number;

  constructor(params: {
    message: string;
    status: number;
    code: string;
    retryAfter?: number;
  }) {
    super(params.message);
    this.name = "AiGuardError";
    this.status = params.status;
    this.code = params.code;
    this.retryAfter = params.retryAfter;
  }
}

export interface DailyQuotaResult {
  allowed: boolean;
  limit: number;
  used: number;
  remaining: number;
  resetAt: number;
  retryAfter: number;
  backend: "upstash" | "memory-fallback" | "degraded-fallback";
}

interface MemoryQuotaEntry {
  used: number;
  resetAtMs: number;
}

const DEFAULT_DAILY_AI_QUOTA = 25;
const DEFAULT_DAILY_GLOBAL_AI_BUDGET = 500;
const DEGRADED_DAILY_AI_QUOTA = 5;
const MAX_QUOTA_ENTRIES = 10_000;
const REDIS_TIMEOUT_MS = 1_500;
const DEDUP_LOCK_TTL_MS = 30_000;
const DEDUP_LOCK_RENEW_INTERVAL_MS = 10_000;
const DEDUP_POLL_ATTEMPTS = 3;
const DEDUP_POLL_DELAY_MS = 400;

const ATOMIC_DAILY_QUOTA_LUA = `
local current = redis.call("INCR", KEYS[1])
if current == 1 then
  redis.call("EXPIRE", KEYS[1], ARGV[1])
end
local ttl = redis.call("TTL", KEYS[1])
if ttl < 0 then
  redis.call("EXPIRE", KEYS[1], ARGV[1])
  ttl = tonumber(ARGV[1])
end
return {current, ttl}
`.trim();

const ATOMIC_LOCK_RENEW_LUA = `
if redis.call("GET", KEYS[1]) == ARGV[1] then
  return redis.call("PEXPIRE", KEYS[1], ARGV[2])
else
  return 0
end
`.trim();

const ATOMIC_LOCK_RELEASE_LUA = `
if redis.call("GET", KEYS[1]) == ARGV[1] then
  return redis.call("DEL", KEYS[1])
else
  return 0
end
`.trim();

const globalForAiGuard = globalThis as unknown as {
  __careerosAiQuotaStore?: Map<string, MemoryQuotaEntry>;
  __careerosAiInFlight?: Map<string, Promise<unknown>>;
  __careerosAiLastWarn?: number;
};

function getQuotaStore(): Map<string, MemoryQuotaEntry> {
  if (!globalForAiGuard.__careerosAiQuotaStore) {
    globalForAiGuard.__careerosAiQuotaStore = new Map();
  }
  return globalForAiGuard.__careerosAiQuotaStore;
}

function getInFlightMap(): Map<string, Promise<unknown>> {
  if (!globalForAiGuard.__careerosAiInFlight) {
    globalForAiGuard.__careerosAiInFlight = new Map();
  }
  return globalForAiGuard.__careerosAiInFlight;
}

export function _resetAiGuardForTests(): void {
  globalForAiGuard.__careerosAiQuotaStore?.clear();
  globalForAiGuard.__careerosAiInFlight?.clear();
  globalForAiGuard.__careerosAiLastWarn = 0;
}

export function getConfiguredDailyAiQuota(): number {
  const raw = process.env.AI_DAILY_QUOTA_PER_USER?.trim();
  if (!raw) return DEFAULT_DAILY_AI_QUOTA;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_DAILY_AI_QUOTA;
  }
  return Math.min(parsed, 10_000);
}

export function getConfiguredDailyGlobalAiBudget(): number {
  const raw = process.env.AI_DAILY_GLOBAL_BUDGET?.trim();
  if (!raw) return DEFAULT_DAILY_GLOBAL_AI_BUDGET;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_DAILY_GLOBAL_AI_BUDGET;
  }
  return Math.min(parsed, 1_000_000);
}

export function isFailClosedOnRedisOutage(): boolean {
  // Default to fail-closed when Upstash is configured unless explicitly disabled
  return process.env.AI_FAIL_CLOSED_ON_REDIS_OUTAGE?.trim() !== "false";
}

function getUpstashConfig(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ""), token };
}

function getUtcDayWindow(now: number): {
  dayKey: string;
  ttlSeconds: number;
  resetAtMs: number;
} {
  const d = new Date(now);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  const nextMidnightMs = Date.UTC(
    year,
    d.getUTCMonth(),
    d.getUTCDate() + 1,
    0,
    0,
    0,
    0
  );
  const ttlSeconds = Math.max(1, Math.ceil((nextMidnightMs - now) / 1000));
  return {
    dayKey: `${year}-${month}-${day}`,
    ttlSeconds,
    resetAtMs: nextMidnightMs,
  };
}

function warnAiGuardFallback(reason: unknown, now: number): void {
  const lastWarn = globalForAiGuard.__careerosAiLastWarn ?? 0;
  if (now - lastWarn < 30_000) return;
  globalForAiGuard.__careerosAiLastWarn = now;
  const msg = reason instanceof Error ? reason.message : String(reason);
  console.warn(
    `[ai-guard] Upstash Redis unavailable (${msg}); fail-closed=${isFailClosedOnRedisOutage()}.`
  );
}

function incrementMemoryQuota(
  key: string,
  resetAtMs: number,
  now: number
): { used: number; resetAtMs: number } {
  const store = getQuotaStore();

  if (store.size >= MAX_QUOTA_ENTRIES) {
    for (const [k, entry] of store.entries()) {
      if (entry.resetAtMs <= now) {
        store.delete(k);
      }
    }
  }

  const existing = store.get(key);
  if (existing && existing.resetAtMs > now) {
    existing.used += 1;
    store.delete(key);
    store.set(key, existing);
    return { used: existing.used, resetAtMs: existing.resetAtMs };
  }

  while (store.size >= MAX_QUOTA_ENTRIES) {
    const oldestKey = store.keys().next().value;
    if (oldestKey === undefined) break;
    store.delete(oldestKey);
  }

  const next: MemoryQuotaEntry = { used: 1, resetAtMs };
  store.set(key, next);
  return { used: 1, resetAtMs };
}

async function runUpstashCommand<T = unknown>(
  config: { url: string; token: string },
  command: (string | number)[]
): Promise<T> {
  const response = await fetch(config.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(command),
    cache: "no-store",
    signal: AbortSignal.timeout(REDIS_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`Upstash HTTP ${response.status}`);
  }

  const payload = (await response.json()) as { result?: T; error?: string };
  if (payload.error) {
    throw new Error(`Upstash error: ${payload.error}`);
  }
  return payload.result as T;
}

async function incrementDailyCounter(params: {
  redisKey: string;
  limit: number;
  now: number;
}): Promise<DailyQuotaResult> {
  const { redisKey, limit, now } = params;
  const { ttlSeconds, resetAtMs } = getUtcDayWindow(now);
  const upstash = getUpstashConfig();

  if (!upstash) {
    const { used, resetAtMs: memResetMs } = incrementMemoryQuota(
      redisKey,
      resetAtMs,
      now
    );
    const allowed = used <= limit;
    const retryAfter = allowed
      ? 0
      : Math.max(1, Math.ceil((memResetMs - now) / 1000));
    return {
      allowed,
      limit,
      used,
      remaining: Math.max(0, limit - used),
      resetAt: Math.ceil(memResetMs / 1000),
      retryAfter,
      backend: "memory-fallback",
    };
  }

  try {
    const result = await runUpstashCommand<[number, number]>(upstash, [
      "EVAL",
      ATOMIC_DAILY_QUOTA_LUA,
      1,
      redisKey,
      String(ttlSeconds),
    ]);

    if (
      !Array.isArray(result) ||
      result.length < 2 ||
      typeof result[0] !== "number" ||
      typeof result[1] !== "number"
    ) {
      throw new Error("Malformed Upstash quota response");
    }

    const used = result[0];
    const ttl = Math.max(1, result[1]);
    const allowed = used <= limit;
    return {
      allowed,
      limit,
      used,
      remaining: Math.max(0, limit - used),
      resetAt: Math.ceil((now + ttl * 1000) / 1000),
      retryAfter: allowed ? 0 : ttl,
      backend: "upstash",
    };
  } catch (err) {
    warnAiGuardFallback(err, now);

    if (isFailClosedOnRedisOutage()) {
      throw new AiGuardError({
        message:
          "AI generation is temporarily unavailable while our rate-limit service recovers. Your previously generated results remain available.",
        status: 503,
        code: "AI_SERVICE_UNAVAILABLE",
        retryAfter: 30,
      });
    }

    const degradedLimit = Math.min(limit, DEGRADED_DAILY_AI_QUOTA);
    const { used, resetAtMs: memResetMs } = incrementMemoryQuota(
      `degraded:${redisKey}`,
      resetAtMs,
      now
    );
    const allowed = used <= degradedLimit;
    const retryAfter = allowed
      ? 0
      : Math.max(1, Math.ceil((memResetMs - now) / 1000));
    return {
      allowed,
      limit: degradedLimit,
      used,
      remaining: Math.max(0, degradedLimit - used),
      resetAt: Math.ceil(memResetMs / 1000),
      retryAfter,
      backend: "degraded-fallback",
    };
  }
}

/**
 * Atomically check and consume 1 unit of the user's daily AI generation quota.
 * Should ONLY be called when an uncached Gemini AI generation is required.
 */
export async function checkAndConsumeDailyAiQuota(
  userId: string,
  now = Date.now()
): Promise<DailyQuotaResult> {
  const { dayKey } = getUtcDayWindow(now);
  return incrementDailyCounter({
    redisKey: `ai:quota:daily:${dayKey}:${userId}`,
    limit: getConfiguredDailyAiQuota(),
    now,
  });
}

/**
 * Atomically check and consume 1 unit of the application-wide daily AI budget.
 * Should ONLY be called when an uncached Gemini AI generation is required.
 */
export async function checkAndConsumeGlobalAiBudget(
  now = Date.now()
): Promise<DailyQuotaResult> {
  const { dayKey } = getUtcDayWindow(now);
  return incrementDailyCounter({
    redisKey: `ai:budget:daily:${dayKey}`,
    limit: getConfiguredDailyGlobalAiBudget(),
    now,
  });
}

function createLockToken(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export async function tryAcquireDistributedLock(
  lockKey: string,
  lockToken: string,
  ttlMs = DEDUP_LOCK_TTL_MS
): Promise<boolean> {
  const upstash = getUpstashConfig();
  if (!upstash) return true;
  try {
    const result = await runUpstashCommand<string | null>(upstash, [
      "SET",
      lockKey,
      lockToken,
      "NX",
      "PX",
      ttlMs,
    ]);
    return result === "OK";
  } catch (err) {
    warnAiGuardFallback(err, Date.now());
    if (isFailClosedOnRedisOutage()) {
      throw new AiGuardError({
        message:
          "AI generation is temporarily unavailable while our rate-limit service recovers. Your previously generated results remain available.",
        status: 503,
        code: "AI_SERVICE_UNAVAILABLE",
        retryAfter: 30,
      });
    }
    return true;
  }
}

export async function renewDistributedLock(
  lockKey: string,
  lockToken: string,
  ttlMs = DEDUP_LOCK_TTL_MS
): Promise<boolean> {
  const upstash = getUpstashConfig();
  if (!upstash) return true;
  try {
    const res = await runUpstashCommand<number>(upstash, [
      "EVAL",
      ATOMIC_LOCK_RENEW_LUA,
      1,
      lockKey,
      lockToken,
      String(ttlMs),
    ]);
    return res === 1;
  } catch {
    return false;
  }
}

export async function releaseDistributedLock(
  lockKey: string,
  lockToken: string
): Promise<boolean> {
  const upstash = getUpstashConfig();
  if (!upstash) return true;
  try {
    const res = await runUpstashCommand<number>(upstash, [
      "EVAL",
      ATOMIC_LOCK_RELEASE_LUA,
      1,
      lockKey,
      lockToken,
    ]);
    return res === 1;
  } catch {
    // Lock has a bounded PX TTL as safety net
    return false;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export interface GuardedAiResult<T> {
  value: T;
  cached: boolean;
  quotaConsumed: boolean;
  deduplicated: boolean;
}

/**
 * Execute an AI generation with:
 * 1. Cache-first lookup (cached responses never consume per-user or global quotas)
 * 2. Same-instance concurrent request coalescing (inFlightMap)
 * 3. Cross-instance distributed lock with ownership token, heartbeat renewal, and atomic Lua release
 * 4. Atomic daily per-user quota AND application-wide daily AI budget enforcement
 * 5. Fail-closed protection during Redis outages while preserving cached reads
 */
export async function executeGuardedAiGeneration<T>(params: {
  userId: string;
  feature: string;
  inputSignature: string;
  forceRefresh?: boolean;
  lockTtlMs?: number;
  renewIntervalMs?: number;
  readCached?: () => Promise<T | null>;
  generate: () => Promise<T>;
}): Promise<GuardedAiResult<T>> {
  const {
    userId,
    feature,
    inputSignature,
    forceRefresh = false,
    lockTtlMs = DEDUP_LOCK_TTL_MS,
    renewIntervalMs = DEDUP_LOCK_RENEW_INTERVAL_MS,
    readCached,
    generate,
  } = params;

  if (!forceRefresh && readCached) {
    const cachedValue = await readCached();
    if (cachedValue !== null) {
      return {
        value: cachedValue,
        cached: true,
        quotaConsumed: false,
        deduplicated: false,
      };
    }
  }

  const dedupKey = `ai:dedup:${feature}:${userId}:${inputSignature}:${forceRefresh ? "force" : "std"}`;
  const inFlight = getInFlightMap();
  const existingFlight = inFlight.get(dedupKey) as
    | Promise<GuardedAiResult<T>>
    | undefined;

  if (existingFlight) {
    const shared = await existingFlight;
    return {
      ...shared,
      deduplicated: true,
    };
  }

  const task = (async (): Promise<GuardedAiResult<T>> => {
    const lockToken = createLockToken();
    const acquired = await tryAcquireDistributedLock(
      dedupKey,
      lockToken,
      lockTtlMs
    );

    if (!acquired) {
      if (!forceRefresh && readCached) {
        for (let i = 0; i < DEDUP_POLL_ATTEMPTS; i += 1) {
          await sleep(DEDUP_POLL_DELAY_MS);
          const ready = await readCached();
          if (ready !== null) {
            return {
              value: ready,
              cached: true,
              quotaConsumed: false,
              deduplicated: true,
            };
          }
        }
      }

      throw new AiGuardError({
        message:
          "This AI request is already running. Please wait a moment and try again.",
        status: 409,
        code: "AI_GENERATION_IN_PROGRESS",
        retryAfter: 3,
      });
    }

    const renewTimer = setInterval(() => {
      void renewDistributedLock(dedupKey, lockToken, lockTtlMs);
    }, renewIntervalMs);
    if (typeof (renewTimer as { unref?: () => void }).unref === "function") {
      (renewTimer as { unref: () => void }).unref();
    }

    try {
      if (!forceRefresh && readCached) {
        const doubleChecked = await readCached();
        if (doubleChecked !== null) {
          return {
            value: doubleChecked,
            cached: true,
            quotaConsumed: false,
            deduplicated: false,
          };
        }
      }

      const [userQuota, globalBudget] = await Promise.all([
        checkAndConsumeDailyAiQuota(userId),
        checkAndConsumeGlobalAiBudget(),
      ]);

      if (!userQuota.allowed) {
        throw new AiGuardError({
          message: `You've reached your daily AI generation limit (${userQuota.limit}/day). Your cached results remain available, and your quota resets at midnight UTC.`,
          status: 429,
          code: "AI_DAILY_QUOTA_EXCEEDED",
          retryAfter: userQuota.retryAfter,
        });
      }

      if (!globalBudget.allowed) {
        throw new AiGuardError({
          message:
            "Platform AI capacity has reached its daily limit. Your cached results remain available — please try again tomorrow.",
          status: 429,
          code: "AI_GLOBAL_BUDGET_EXCEEDED",
          retryAfter: globalBudget.retryAfter,
        });
      }

      const value = await generate();
      return {
        value,
        cached: false,
        quotaConsumed: true,
        deduplicated: false,
      };
    } finally {
      clearInterval(renewTimer);
      await releaseDistributedLock(dedupKey, lockToken);
    }
  })();

  inFlight.set(dedupKey, task);
  try {
    return await task;
  } finally {
    if (inFlight.get(dedupKey) === task) {
      inFlight.delete(dedupKey);
    }
  }
}
