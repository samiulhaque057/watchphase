import { jsonResponse } from "@/lib/security-headers";
import { getOrdersForAdmin } from "@/lib/get-orders-for-admin";
import { prisma } from "@/lib/prisma";
import { adminOrdersBulkDeleteSchema } from "@/lib/validators/order";

export async function GET() {
  const orders = await getOrdersForAdmin();
  return jsonResponse({ orders });
}

export async function DELETE(request: Request) {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = adminOrdersBulkDeleteSchema.safeParse(json);
  if (!parsed.success) {
    return jsonResponse(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const result = await prisma.order.deleteMany({
    where: { id: { in: parsed.data.orderIds } },
  });

  return jsonResponse({ ok: true, deleted: result.count });
}
