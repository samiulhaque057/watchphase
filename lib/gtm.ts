import { sendGTMEvent } from "@next/third-parties/google";

export const GOOGLE_TAG_MANAGER_ID = "GTM-T635MWKD";
export const GOOGLE_TAG_MANAGER_ORIGIN = "https://www.googletagmanager.com";
export const GOOGLE_TAG_ASSISTANT_ORIGIN = "https://tagassistant.google.com";
export const GOOGLE_ORIGIN = "https://www.google.com";
export const GOOGLE_ANALYTICS_ORIGIN = "https://www.google-analytics.com";
export const REGION1_GOOGLE_ANALYTICS_ORIGIN =
  "https://region1.google-analytics.com";
export const UNPKG_ORIGIN = "https://unpkg.com";
export const SERVER_SIDE_TAGGING_ORIGIN = "https://sst.watchphase.com";
export const FACEBOOK_CONNECT_ORIGIN = "https://connect.facebook.net";
export const FACEBOOK_TRACK_ORIGIN = "https://www.facebook.com";

/** CSP allowlist: pixel script, tr/trigger, Graph API, Privacy Sandbox, CDN. */
export const FACEBOOK_CSP_ORIGINS = [
  FACEBOOK_CONNECT_ORIGIN,
  FACEBOOK_TRACK_ORIGIN,
  "https://graph.facebook.com",
  "https://*.facebook.com",
  "https://*.fbcdn.net",
].join(" ");
export const GTM_CURRENCY = "BDT";
const isDevelopment = process.env.NODE_ENV !== "production";

export type GTMItem = {
  item_id: string;
  item_name: string;
  price: number;
  quantity?: number;
  item_brand?: string;
  item_category?: string;
  item_variant?: string;
};

export type GTMTrackingCustomer = {
  firstName: string;
  address1: string;
  city: string;
  postcode: string | null;
  country: string;
  email: string;
  phone: string;
  emailHash: string;
};

type GTMEventPayload = Record<string, unknown>;
type GTMEcommercePayload = Record<string, unknown>;

/**
 * Prefer server-minted ids (`GET /api/analytics/event-id`) so CAPI / backend can
 * use the same id even when third-party browser pixels are blocked. Same-origin
 * fetch is not subject to Facebook blocklists.
 */
async function resolveGTMEventId(): Promise<string> {
  if (typeof window === "undefined") {
    return "";
  }
  try {
    const res = await fetch(
      `${window.location.origin}/api/analytics/event-id`,
      { method: "GET", credentials: "same-origin", cache: "no-store" },
    );
    if (!res.ok) {
      throw new Error(String(res.status));
    }
    const data = (await res.json()) as { event_id?: unknown };
    if (typeof data.event_id === "string" && data.event_id.length > 0) {
      return data.event_id;
    }
  } catch {
    /* use client fallback */
  }
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

type GTMItemInput = {
  itemId: string;
  itemName: string;
  priceCents: number;
  quantity?: number;
  brand?: string | null;
  category?: string | null;
  variant?: string | null;
};

export function centsToGTMValue(cents: number): number {
  return Number((cents / 100).toFixed(2));
}

export function createGTMItem({
  itemId,
  itemName,
  priceCents,
  quantity = 1,
  brand,
  category,
  variant,
}: GTMItemInput): GTMItem {
  return {
    item_id: itemId,
    item_name: itemName,
    price: centsToGTMValue(priceCents),
    quantity,
    ...(brand ? { item_brand: brand } : {}),
    ...(category ? { item_category: category } : {}),
    ...(variant ? { item_variant: variant } : {}),
  };
}

export function trackEvent(event: string, payload: GTMEventPayload = {}) {
  if (typeof window === "undefined") {
    return;
  }

  const eventPayload = {
    event,
    ...payload,
  };

  if (isDevelopment) {
    console.info("[GTM event]", eventPayload);
  }

  sendGTMEvent(eventPayload);
}

async function trackEcommerceEvent(
  event: string,
  ecommerce: GTMEcommercePayload,
  payload: GTMEventPayload = {},
) {
  if (typeof window === "undefined") {
    return;
  }

  const event_id = await resolveGTMEventId();
  sendGTMEvent({ ecommerce: null });
  trackEvent(event, {
    ...payload,
    ecommerce,
    event_id,
  });
}

export async function trackPageView(payload: {
  page_location: string;
  page_path: string;
  page_title?: string;
}) {
  const event_id = await resolveGTMEventId();
  trackEvent("page_view", {
    ...payload,
    event_id,
  });
}

export async function trackViewItem(item: GTMItem) {
  await trackEcommerceEvent("view_item", {
    currency: GTM_CURRENCY,
    value: item.price,
    items: [item],
  });
}

export async function trackAddToCart(items: GTMItem[]) {
  const value = Number(
    items
      .reduce((sum, item) => sum + item.price * (item.quantity ?? 1), 0)
      .toFixed(2),
  );
  await trackEcommerceEvent("add_to_cart", {
    currency: GTM_CURRENCY,
    value,
    items,
  });
}

export async function trackBeginCheckout(payload: {
  value: number;
  items: GTMItem[];
}) {
  await trackEcommerceEvent("begin_checkout", {
    currency: GTM_CURRENCY,
    value: Number(payload.value.toFixed(2)),
    items: payload.items,
  });
}

/** SHA-256 (hex) of UTF-8 string — browser only (used for GTM / CAPI-style fields). */
async function sha256Utf8Hex(value: string): Promise<string> {
  if (typeof crypto === "undefined" || !crypto.subtle) {
    return "";
  }
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function normalizeEmailForSha256(email: string): string {
  return email.trim().toLowerCase();
}

function normalizePhoneDigits(phone: string): string {
  return phone.replace(/\D/g, "");
}

function normalizeLooseField(value: string): string {
  return value.trim().toLowerCase();
}

/**
 * Buy now: send customer data to GTM only as SHA-256 hex (plus one bundle hash).
 * Matches server `hashEmail` for email (trim + lowercase before SHA-256).
 */
export async function hashBuyNowCustomerForGtm(
  customer: GTMTrackingCustomer,
): Promise<Record<string, string>> {
  const email = normalizeEmailForSha256(customer.email);
  const phoneDigits = normalizePhoneDigits(customer.phone);
  const first = normalizeLooseField(customer.firstName);
  const address1 = normalizeLooseField(customer.address1);
  const city = normalizeLooseField(customer.city);
  const postcodeRaw = customer.postcode?.trim();
  const postcode = normalizeLooseField(postcodeRaw ? postcodeRaw : "N/A");
  const country = normalizeLooseField(customer.country || "Bangladesh");

  const out: Record<string, string> = {};

  if (email) {
    out.customerBillingEmail_sha256 = await sha256Utf8Hex(email);
  }
  if (phoneDigits) {
    out.customerBillingPhone_sha256 = await sha256Utf8Hex(phoneDigits);
  }
  if (first) {
    out.customerBillingFirstName_sha256 = await sha256Utf8Hex(first);
  }
  if (address1) {
    out.customerBillingAddress1_sha256 = await sha256Utf8Hex(address1);
  }
  if (city) {
    out.customerBillingCity_sha256 = await sha256Utf8Hex(city);
  }
  out.customerBillingPostcode_sha256 = await sha256Utf8Hex(postcode);
  out.customerBillingCountry_sha256 = await sha256Utf8Hex(country);

  const bundleCanonical = [email, phoneDigits, first, address1, city, postcode, country].join(
    "|",
  );
  out.buy_now_customer_bundle_sha256 = await sha256Utf8Hex(bundleCanonical);

  return out;
}

export async function trackPurchase(payload: {
  transactionId: string;
  value: number;
  shipping?: number;
  items: GTMItem[];
  customer?: GTMTrackingCustomer;
  /**
   * Buy now: do not send raw PII to `dataLayer` — only `*_sha256` fields (and bundle hash).
   * Cart checkout keeps plain fields + `customerBillingEmailHash` unless you opt in here.
   */
  sendCustomerAsSha256Only?: boolean;
}) {
  let customerLayer: Record<string, unknown> = {};
  if (payload.customer) {
    if (payload.sendCustomerAsSha256Only) {
      customerLayer = {
        ...(await hashBuyNowCustomerForGtm(payload.customer)),
        checkout_flow: "buy_now",
      };
    } else {
      customerLayer = {
        customerFirstName: payload.customer.firstName,
        customerBillingAddress1: payload.customer.address1,
        customerBillingCity: payload.customer.city,
        customerBillingPostcode: payload.customer.postcode,
        customerBillingCountry: payload.customer.country || "Bangladesh",
        customerBillingEmail: payload.customer.email,
        customerBillingPhone: payload.customer.phone,
        customerBillingEmailHash: payload.customer.emailHash,
      };
    }
  }

  await trackEcommerceEvent("purchase", {
    transaction_id: payload.transactionId,
    currency: GTM_CURRENCY,
    value: Number(payload.value.toFixed(2)),
    shipping: Number((payload.shipping ?? 0).toFixed(2)),
    items: payload.items,
    ...customerLayer,
  });
}
