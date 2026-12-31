import { NextResponse } from "next/server";
import {
  FACEBOOK_CSP_ORIGINS,
  FACEBOOK_TRACK_ORIGIN,
  GOOGLE_ANALYTICS_ORIGIN,
  GOOGLE_ORIGIN,
  GOOGLE_TAG_ASSISTANT_ORIGIN,
  GOOGLE_TAG_MANAGER_ORIGIN,
  REGION1_GOOGLE_ANALYTICS_ORIGIN,
  SERVER_SIDE_TAGGING_ORIGIN,
  UNPKG_ORIGIN,
} from "@/lib/gtm";

type JsonResponseInit = Omit<ResponseInit, "headers"> & {
  headers?: HeadersInit;
};

/**
 * JSON API responses with explicit `application/json; charset=utf-8` when unset,
 * per Chromium CORB guidance (with global `nosniff` from `getSecurityHeaderEntries`).
 *
 * @see https://www.chromium.org/Home/chromium-security/corb-for-developers/
 */
export function jsonResponse<T>(
  data: T,
  init?: number | JsonResponseInit,
): NextResponse<T> {
  const resolved: JsonResponseInit | undefined =
    typeof init === "number" ? { status: init } : init;
  const headers = new Headers(resolved?.headers);
  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json; charset=utf-8");
  }
  return NextResponse.json(data, {
    status: resolved?.status,
    statusText: resolved?.statusText,
    headers,
  });
}

const mediaHost = process.env.NEXT_PUBLIC_MEDIA_HOST;
const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ?? "";
const isProd = process.env.NODE_ENV === "production";

export function buildContentSecurityPolicy(): string {
  const imgParts = [
    "'self'",
    "data:",
    "blob:",
    "https://lh3.googleusercontent.com",
    ...FACEBOOK_CSP_ORIGINS.split(" "),
    GOOGLE_TAG_MANAGER_ORIGIN,
    GOOGLE_ANALYTICS_ORIGIN,
    GOOGLE_ORIGIN,
    SERVER_SIDE_TAGGING_ORIGIN,
  ];
  if (mediaHost) {
    imgParts.push(`https://${mediaHost}`);
  }
  if (siteUrl.startsWith("https://")) {
    try {
      imgParts.push(new URL(siteUrl).origin);
    } catch {
      /* ignore */
    }
  }

  const directives = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    `img-src ${imgParts.join(" ")}`,
    "font-src 'self' data:",
    "style-src 'self' 'unsafe-inline'",
    `script-src 'self' 'unsafe-inline' 'unsafe-eval' ${FACEBOOK_CSP_ORIGINS} ${GOOGLE_TAG_MANAGER_ORIGIN} ${GOOGLE_TAG_ASSISTANT_ORIGIN} ${GOOGLE_ORIGIN} ${UNPKG_ORIGIN}`,
    `connect-src 'self' ${FACEBOOK_CSP_ORIGINS} ${GOOGLE_TAG_MANAGER_ORIGIN} ${GOOGLE_TAG_ASSISTANT_ORIGIN} ${GOOGLE_ORIGIN} ${GOOGLE_ANALYTICS_ORIGIN} ${REGION1_GOOGLE_ANALYTICS_ORIGIN} ${SERVER_SIDE_TAGGING_ORIGIN}`,
    `form-action 'self' ${FACEBOOK_TRACK_ORIGIN}`,
    `frame-src ${FACEBOOK_CSP_ORIGINS} ${GOOGLE_TAG_MANAGER_ORIGIN} ${GOOGLE_TAG_ASSISTANT_ORIGIN} ${GOOGLE_ORIGIN} ${SERVER_SIDE_TAGGING_ORIGIN}`,
    `worker-src 'self' blob: ${FACEBOOK_CSP_ORIGINS}`,
    "manifest-src 'self'",
  ];
  if (isProd) {
    directives.push("upgrade-insecure-requests");
  }
  return directives.join("; ");
}

/** Header map for middleware + optional reuse in config. */
type SecurityHeaderOptions = {
  isTagAssistantPreview?: boolean;
};

export function getSecurityHeaderEntries(
  options: SecurityHeaderOptions = {},
): [string, string][] {
  const entries: [string, string][] = [
    ["X-DNS-Prefetch-Control", "on"],
    /**
     * CORB: HTML/JSON/XML should use correct Content-Type + nosniff so Chrome can
     * classify responses. See https://www.chromium.org/Home/chromium-security/corb-for-developers/
     */
    ["X-Content-Type-Options", "nosniff"],
    ["X-Frame-Options", "DENY"],
    ["Referrer-Policy", "strict-origin-when-cross-origin"],
    [
      "Permissions-Policy",
      [
        "camera=()",
        "microphone=()",
        "geolocation=()",
        "interest-cohort=()",
        // Meta Pixel Privacy Sandbox / attribution paths (e.g. …/trigger/)
        'attribution-reporting=(self "https://www.facebook.com" "https://connect.facebook.net")',
      ].join(", "),
    ],
    ["X-XSS-Protection", "1; mode=block"],
    /**
     * Tag Assistant / GTM preview opens a cross-origin debug window and needs
     * the opener relationship to stay alive. `same-origin` breaks that link.
     */
    ["Cross-Origin-Opener-Policy", "same-origin-allow-popups"],
    [
      "Cross-Origin-Resource-Policy",
      options.isTagAssistantPreview ? "cross-origin" : "same-origin",
    ],
    ["Content-Security-Policy", buildContentSecurityPolicy()],
  ];
  /**
   * Intentionally no Cross-Origin-Embedder-Policy (COEP): even `credentialless`
   * blocks Meta Pixel / Facebook `tr` tracking iframes because those responses
   * do not advertise a matching CORP policy. COEP is only needed for
   * crossOriginIsolated / SharedArrayBuffer — this app does not use those.
   */
  if (isProd) {
    entries.unshift([
      "Strict-Transport-Security",
      "max-age=31536000; includeSubDomains; preload",
    ]);
  }
  return entries;
}

export function applySecurityHeaders(
  response: NextResponse,
  options: SecurityHeaderOptions = {},
): NextResponse {
  for (const [key, value] of getSecurityHeaderEntries(options)) {
    response.headers.set(key, value);
  }
  return response;
}
