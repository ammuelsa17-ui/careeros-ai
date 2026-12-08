export type RateLimitBucket = "auth" | "ai" | "write" | "read";

export interface RateLimitPolicy {
  /** Per-user limit (or per-IP limit when unauthenticated). */
  limit: number;
  /** Shared-IP ceiling when authenticated (protects against multi-account IP floods). */
  ipLimit: number;
  windowMs: number;
}

export const RATE_LIMIT_POLICIES: Record<RateLimitBucket, RateLimitPolicy> = {
  auth: { limit: 10, ipLimit: 15, windowMs: 60_000 },
  ai: { limit: 15, ipLimit: 30, windowMs: 60_000 },
  write: { limit: 30, ipLimit: 60, windowMs: 60_000 },
  read: { limit: 60, ipLimit: 120, windowMs: 60_000 },
};

const AI_POST_PATHS = [
  "/api/interview/evaluate",
  "/api/interview",
  "/api/progress-tracking",
  "/api/project-recommendations",
  "/api/digital-twin",
  "/api/career-discovery",
  "/api/skill-gaps",
  "/api/roadmap",
];

const AUTH_PATH_PREFIXES = [
  "/api/auth",
  "/auth",
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
];

/**
 * Classify a request into a security rate-limit bucket based on path and HTTP method.
 * - Auth & password reset routes get strictest protection.
 * - Expensive Gemini AI generation (`POST` on AI endpoints) gets strict AI limits
 *   and fails closed during Redis outages.
 * - Cache-only `GET`/`HEAD`/`OPTIONS` requests (including cached AI endpoints) map to `read`
 *   so cached dashboard data remains accessible even during Redis outages.
 * - `PATCH`, `PUT`, `DELETE`, and non-AI `POST`/unknown methods map to `write`.
 */
export function resolveRateLimitBucket(
  pathname: string,
  method: string
): RateLimitBucket {
  const normalizedPath = pathname.toLowerCase();
  const upperMethod = method.toUpperCase();

  if (
    AUTH_PATH_PREFIXES.some((prefix) => normalizedPath.startsWith(prefix)) ||
    normalizedPath.includes("password")
  ) {
    return "auth";
  }

  if (
    upperMethod === "POST" &&
    AI_POST_PATHS.some((prefix) => normalizedPath.startsWith(prefix))
  ) {
    return "ai";
  }

  if (
    upperMethod === "GET" ||
    upperMethod === "HEAD" ||
    upperMethod === "OPTIONS"
  ) {
    return "read";
  }

  // POST, PUT, PATCH, DELETE, and any unexpected HTTP method
  return "write";
}

export interface RateLimitResult {
  allowed: boolean;
  bucket: RateLimitBucket;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfter: number;
  backend: "upstash" | "memory-fallback" | "degraded-fallback";
  degraded: boolean;
}

const DEGRADED_AI_USER_LIMIT = 3;
const DEGRADED_AI_IP_LIMIT = 5;

interface MemoryWindowEntry {
  count: number;
  resetAtMs: number;
}

const MAX_STORE_ENTRIES = 10_000;
const CLEANUP_INTERVAL_MS = 60_000;
const REDIS_TIMEOUT_MS = 1_500;
const REDIS_WARN_THROTTLE_MS = 30_000;

// Atomic Redis Lua script: increments counter, sets PEXPIRE on first hit, returns {count, pttlMs}
const ATOMIC_INCR_LUA = `
local current = redis.call("INCR", KEYS[1])
if current == 1 then
  redis.call("PEXPIRE", KEYS[1], ARGV[1])
end
local pttl = redis.call("PTTL", KEYS[1])
if pttl < 0 then
  redis.call("PEXPIRE", KEYS[1], ARGV[1])
  pttl = tonumber(ARGV[1])
end
return {current, pttl}
`.trim();

const globalForRateLimit = globalThis as unknown as {
  __careerosRateLimitStore?: Map<string, MemoryWindowEntry>;
  __careerosRateLimitLastCleanup?: number;
  __careerosRedisLastWarn?: number;
};

function getMemoryStore(): Map<string, MemoryWindowEntry> {
  if (!globalForRateLimit.__careerosRateLimitStore) {
    globalForRateLimit.__careerosRateLimitStore = new Map();
  }
  return globalForRateLimit.__careerosRateLimitStore;
}

export function _resetInMemoryRateLimitStoreForTests(): void {
  globalForRateLimit.__careerosRateLimitStore?.clear();
  globalForRateLimit.__careerosRateLimitLastCleanup = 0;
  globalForRateLimit.__careerosRedisLastWarn = 0;
}

function cleanupMemoryStore(
  store: Map<string, MemoryWindowEntry>,
  now: number,
  force = false
): void {
  const lastCleanup = globalForRateLimit.__careerosRateLimitLastCleanup ?? 0;
  if (!force && now - lastCleanup < CLEANUP_INTERVAL_MS) {
    return;
  }
  globalForRateLimit.__careerosRateLimitLastCleanup = now;

  for (const [key, entry] of store.entries()) {
    if (entry.resetAtMs <= now) {
      store.delete(key);
    }
  }
}

function incrementMemoryCounter(
  key: string,
  limit: number,
  windowMs: number,
  now: number
): { count: number; resetAtMs: number } {
  const store = getMemoryStore();
  cleanupMemoryStore(store, now, store.size >= MAX_STORE_ENTRIES);

  const existing = store.get(key);
  if (existing && existing.resetAtMs > now) {
    // Synchronous read-modify-write (atomic within Node/Edge single-threaded turn)
    const nextCount = existing.count + 1;
    existing.count = nextCount;
    // Refresh insertion order for basic LRU eviction
    store.delete(key);
    store.set(key, existing);
    return { count: nextCount, resetAtMs: existing.resetAtMs };
  }

  // Enforce strict upper bound against unbounded memory growth
  while (store.size >= MAX_STORE_ENTRIES) {
    const oldestKey = store.keys().next().value;
    if (oldestKey === undefined) break;
    store.delete(oldestKey);
  }

  const entry: MemoryWindowEntry = {
    count: 1,
    resetAtMs: now + windowMs,
  };
  store.set(key, entry);
  return { count: 1, resetAtMs: entry.resetAtMs };
}

function getUpstashConfig(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ""), token };
}

function warnRedisFallback(reason: unknown, now: number): void {
  const lastWarn = globalForRateLimit.__careerosRedisLastWarn ?? 0;
  if (now - lastWarn < REDIS_WARN_THROTTLE_MS) return;
  globalForRateLimit.__careerosRedisLastWarn = now;
  const msg = reason instanceof Error ? reason.message : String(reason);
  console.warn(
    `[rate-limit] Upstash Redis unavailable (${msg}); falling back to bounded in-memory limiter.`
  );
}

async function incrementUpstashCounter(
  config: { url: string; token: string },
  key: string,
  windowMs: number,
  now: number
): Promise<{ count: number; resetAtMs: number }> {
  const response = await fetch(config.url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(["EVAL", ATOMIC_INCR_LUA, 1, key, String(windowMs)]),
    cache: "no-store",
    signal: AbortSignal.timeout(REDIS_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`Upstash HTTP ${response.status}`);
  }

  const data = (await response.json()) as {
    result?: unknown;
    error?: string;
  };

  if (data.error) {
    throw new Error(`Upstash error: ${data.error}`);
  }

  if (
    !Array.isArray(data.result) ||
    data.result.length < 2 ||
    typeof data.result[0] !== "number" ||
    typeof data.result[1] !== "number"
  ) {
    throw new Error("Malformed Upstash EVAL response");
  }

  const count = data.result[0];
  const pttlMs = Math.max(1, data.result[1]);
  return { count, resetAtMs: now + pttlMs };
}

async function incrementCounter(
  key: string,
  limit: number,
  windowMs: number,
  now: number,
  bucket: RateLimitBucket,
  isIpCeiling = false
): Promise<{
  count: number;
  effectiveLimit: number;
  resetAtMs: number;
  backend: "upstash" | "memory-fallback" | "degraded-fallback";
  degraded: boolean;
}> {
  const upstash = getUpstashConfig();
  if (!upstash) {
    const res = incrementMemoryCounter(key, limit, windowMs, now);
    return {
      ...res,
      effectiveLimit: limit,
      backend: "memory-fallback",
      degraded: false,
    };
  }

  try {
    const res = await incrementUpstashCounter(upstash, key, windowMs, now);
    return {
      ...res,
      effectiveLimit: limit,
      backend: "upstash",
      degraded: false,
    };
  } catch (err) {
    warnRedisFallback(err, now);

    // During a Redis outage in production, tighten expensive AI limits per instance
    // so multi-instance serverless deployments cannot become effectively unlimited.
    const failClosed =
      process.env.AI_FAIL_CLOSED_ON_REDIS_OUTAGE?.trim() !== "false";
    if (bucket === "ai" && failClosed) {
      return {
        count: limit + 1,
        effectiveLimit: limit,
        resetAtMs: now + 30_000,
        backend: "degraded-fallback",
        degraded: true,
      };
    }

    const effectiveLimit =
      bucket === "ai"
        ? Math.min(
            limit,
            isIpCeiling ? DEGRADED_AI_IP_LIMIT : DEGRADED_AI_USER_LIMIT
          )
        : limit;

    const res = incrementMemoryCounter(
      `degraded:${key}`,
      effectiveLimit,
      windowMs,
      now
    );
    return {
      ...res,
      effectiveLimit,
      backend: "degraded-fallback",
      degraded: true,
    };
  }
}

function toResult(params: {
  bucket: RateLimitBucket;
  limit: number;
  count: number;
  resetAtMs: number;
  now: number;
  backend: "upstash" | "memory-fallback" | "degraded-fallback";
  degraded: boolean;
}): RateLimitResult {
  const { bucket, limit, count, resetAtMs, now, backend, degraded } = params;
  const allowed = count <= limit;
  const remaining = Math.max(0, limit - count);
  const resetAt = Math.ceil(resetAtMs / 1000);
  const retryAfter = allowed
    ? 0
    : Math.max(1, Math.ceil((resetAtMs - now) / 1000));

  return {
    allowed,
    bucket,
    limit,
    remaining,
    resetAt,
    retryAfter,
    backend,
    degraded,
  };
}

export interface CheckRateLimitParams {
  clientIp: string;
  userId?: string | null;
  pathname: string;
  method: string;
  now?: number;
}

/**
 * Enforce distributed (Upstash Redis) rate limiting with bounded in-memory fallback.
 *
 * When `userId` is present (verified server-side session), enforces BOTH:
 * - Per-user quota (`rl:{bucket}:user:{userId}`) for user isolation & VPN/IP-rotation resistance
 * - Per-IP ceiling (`rl:{bucket}:ip:{clientIp}`) to prevent multi-account IP floods
 *
 * When `userId` is absent, enforces strict per-IP quota (`rl:{bucket}:ip:{clientIp}`).
 */
export async function checkRateLimit(
  params: CheckRateLimitParams
): Promise<RateLimitResult> {
  const { clientIp, userId, pathname, method, now = Date.now() } = params;
  const bucket = resolveRateLimitBucket(pathname, method);
  const policy = RATE_LIMIT_POLICIES[bucket];

  if (userId) {
    const userKey = `rl:${bucket}:user:${userId}`;
    const ipKey = `rl:${bucket}:ip:${clientIp}`;

    const [userCounter, ipCounter] = await Promise.all([
      incrementCounter(userKey, policy.limit, policy.windowMs, now, bucket, false),
      incrementCounter(ipKey, policy.ipLimit, policy.windowMs, now, bucket, true),
    ]);

    const userRes = toResult({
      bucket,
      limit: userCounter.effectiveLimit,
      count: userCounter.count,
      resetAtMs: userCounter.resetAtMs,
      now,
      backend: userCounter.backend,
      degraded: userCounter.degraded,
    });

    const ipRes = toResult({
      bucket,
      limit: ipCounter.effectiveLimit,
      count: ipCounter.count,
      resetAtMs: ipCounter.resetAtMs,
      now,
      backend: ipCounter.backend,
      degraded: ipCounter.degraded,
    });

    if (!userRes.allowed) return userRes;
    if (!ipRes.allowed) return ipRes;

    return userRes.remaining <= ipRes.remaining ? userRes : ipRes;
  }

  const ipKey = `rl:${bucket}:ip:${clientIp}`;
  const ipCounter = await incrementCounter(
    ipKey,
    policy.limit,
    policy.windowMs,
    now,
    bucket,
    false
  );

  return toResult({
    bucket,
    limit: ipCounter.effectiveLimit,
    count: ipCounter.count,
    resetAtMs: ipCounter.resetAtMs,
    now,
    backend: ipCounter.backend,
    degraded: ipCounter.degraded,
  });
}

export function buildRateLimitHeaders(
  result: RateLimitResult
): Record<string, string> {
  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(result.limit),
    "X-RateLimit-Remaining": String(result.remaining),
    "X-RateLimit-Reset": String(result.resetAt),
    "X-RateLimit-Policy": result.bucket,
  };
  if (!result.allowed) {
    headers["Retry-After"] = String(result.retryAfter);
  }
  return headers;
}
