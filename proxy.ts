import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { COOKIE_NAME, verifyAdminSessionToken } from "@/lib/admin-session";
import { applySecurityHeaders, jsonResponse } from "@/lib/security-headers";

function isTagAssistantPreviewRequest(request: NextRequest): boolean {
  const params = request.nextUrl.searchParams;
  return (
    params.has("gtm_debug") ||
    params.has("gtm_preview") ||
    params.has("gtm_auth") ||
    params.has("gtm_cookies_win") ||
    params.has("gtm_latency")
  );
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const securityOptions = {
    isTagAssistantPreview: isTagAssistantPreviewRequest(request),
  };

  if (pathname.startsWith("/api/admin")) {
    if (pathname === "/api/admin/login") {
      return applySecurityHeaders(NextResponse.next(), securityOptions);
    }

    const apiToken = process.env.ADMIN_API_TOKEN;
    const authHeader = request.headers.get("authorization");
    if (apiToken && authHeader === `Bearer ${apiToken}`) {
      return applySecurityHeaders(NextResponse.next(), securityOptions);
    }

    const session = request.cookies.get(COOKIE_NAME)?.value;
    if (await verifyAdminSessionToken(session)) {
      return applySecurityHeaders(NextResponse.next(), securityOptions);
    }

    return applySecurityHeaders(
      jsonResponse({ error: "Unauthorized" }, { status: 401 }),
      securityOptions,
    );
  }

  return applySecurityHeaders(NextResponse.next(), securityOptions);
}

export const config = {
  matcher: [
    /*
     * Every HTML/API path (incl. /search) gets security headers.
     * Skip Next internals only (keeps middleware fast).
     */
    "/((?!_next/static|_next/image|favicon.ico).*)",
    "/",
  ],
};
