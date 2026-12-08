/**
 * Extract the most trustworthy client IP address from deployment-platform headers.
 *
 * Spoofing resistance:
 * - Prefer platform-controlled single-source headers (Vercel, Cloudflare, Fly.io)
 *   which are overwritten at the edge and cannot be forged by clients.
 * - For `x-forwarded-for`, use the RIGHTMOST entry (appended by the outermost
 *   trusted reverse proxy) rather than the leftmost entry (which clients can forge).
 */

const IP_TOKEN_REGEX = /^[0-9a-fA-F:.]{3,45}$/;

function sanitizeIp(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Strip IPv4 port suffix if present (e.g. "203.0.113.5:12345")
  const withoutPort =
    trimmed.includes(".") && trimmed.includes(":") && !trimmed.startsWith("[")
      ? trimmed.split(":")[0]
      : trimmed;

  if (!withoutPort || !IP_TOKEN_REGEX.test(withoutPort)) {
    return null;
  }
  return withoutPort.toLowerCase();
}

export interface HeaderReadable {
  get(name: string): string | null;
}

export function extractTrustedClientIp(
  headers: HeaderReadable,
  runtimeIp?: string | null
): string {
  // 1. Platform-injected runtime IP (if provided by Next.js / Edge runtime)
  const directIp = sanitizeIp(runtimeIp);
  if (directIp) return directIp;

  // 2. Vercel Edge trusted header
  const vercelForwarded = headers.get("x-vercel-forwarded-for");
  if (vercelForwarded) {
    const parts = vercelForwarded.split(",");
    const candidate = sanitizeIp(parts[0]);
    if (candidate) return candidate;
  }

  // 3. Cloudflare trusted header
  const cfIp = sanitizeIp(headers.get("cf-connecting-ip"));
  if (cfIp) return cfIp;

  // 4. Fly.io trusted header
  const flyIp = sanitizeIp(headers.get("fly-client-ip"));
  if (flyIp) return flyIp;

  // 5. Reverse-proxy x-real-ip
  const realIp = sanitizeIp(headers.get("x-real-ip"));
  if (realIp) return realIp;

  // 6. x-forwarded-for: use the RIGHTMOST valid IP (added by trusted proxy),
  //    never the leftmost IP which can be spoofed by the client.
  const xForwardedFor = headers.get("x-forwarded-for");
  if (xForwardedFor) {
    const parts = xForwardedFor.split(",");
    for (let i = parts.length - 1; i >= 0; i -= 1) {
      const candidate = sanitizeIp(parts[i]);
      if (candidate) return candidate;
    }
  }

  return "127.0.0.1";
}
