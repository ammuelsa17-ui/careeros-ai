import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { extractTrustedClientIp } from "@/lib/security/client-ip";
import {
  buildRateLimitHeaders,
  checkRateLimit,
} from "@/lib/security/rate-limit";
import { getSupabaseEnv } from "./env";

const PROTECTED_PREFIXES = ["/dashboard", "/onboarding"];
const AUTH_ROUTES = ["/login", "/signup"];
const RATE_LIMITED_AUTH_PATHS = [
  "/login",
  "/signup",
  "/auth",
  "/forgot-password",
  "/reset-password",
];

function shouldRateLimit(pathname: string, method: string): boolean {
  if (pathname.startsWith("/api/")) {
    return true;
  }
  const upperMethod = method.toUpperCase();
  if (
    upperMethod === "POST" &&
    RATE_LIMITED_AUTH_PATHS.some((p) => pathname.startsWith(p))
  ) {
    return true;
  }
  return false;
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });
  const { url, anonKey } = getSupabaseEnv();

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  if (shouldRateLimit(pathname, request.method)) {
    const runtimeIp = (request as NextRequest & { ip?: string }).ip ?? null;
    const clientIp = extractTrustedClientIp(request.headers, runtimeIp);
    const rateLimit = await checkRateLimit({
      clientIp,
      userId: user?.id ?? null,
      pathname,
      method: request.method,
    });
    const rateLimitHeaders = buildRateLimitHeaders(rateLimit);

    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          error: "Too many requests. Please try again later.",
          bucket: rateLimit.bucket,
          retryAfter: rateLimit.retryAfter,
        },
        {
          status: 429,
          headers: rateLimitHeaders,
        }
      );
    }

    for (const [headerName, headerValue] of Object.entries(rateLimitHeaders)) {
      supabaseResponse.headers.set(headerName, headerValue);
    }
  }

  const isProtected = PROTECTED_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );
  const isAuthRoute = AUTH_ROUTES.some((route) => pathname.startsWith(route));

  if (!user && isProtected) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (user && isAuthRoute) {
    const dashboardUrl = request.nextUrl.clone();
    dashboardUrl.pathname = "/dashboard";
    dashboardUrl.search = "";
    return NextResponse.redirect(dashboardUrl);
  }

  return supabaseResponse;
}
