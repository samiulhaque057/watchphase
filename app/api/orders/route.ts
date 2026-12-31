import { jsonResponse } from "@/lib/security-headers";
import { createOrderFromValidatedInput } from "@/app/api/orders/create-order-logic";
import { createOrderSchema } from "@/lib/validators/order";

export async function POST(request: Request) {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = createOrderSchema.safeParse(json);
  if (!parsed.success) {
    return jsonResponse(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const data = parsed.data;

  if (!process.env.DATABASE_URL) {
    return jsonResponse(
      { error: "Checkout is unavailable: database not configured." },
      { status: 503 },
    );
  }

  const result = await createOrderFromValidatedInput(data);
  if (!result.ok) {
    return jsonResponse({ error: result.error }, { status: result.status });
  }

  return jsonResponse({
    ok: true,
    orderNumber: result.orderNumber,
    orderId: result.orderId,
    referenceNumber: result.referenceNumber,
    trackingCustomer: result.trackingCustomer,
  });
}
