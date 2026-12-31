import { randomUUID } from "node:crypto";
import { jsonResponse } from "@/lib/security-headers";

/** Mint a server-side event id for Meta / GA4 dedupe (CAPI can mirror this id). */
export async function GET() {
  return jsonResponse(
    { event_id: randomUUID() },
    {
      headers: {
        "Cache-Control": "private, no-store, max-age=0",
      },
    },
  );
}
