import { ProductBadge, type Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { jsonResponse } from "@/lib/security-headers";
import { createProductSchema } from "@/lib/validators/admin-product";
import { messageForPrismaUniqueViolation } from "@/lib/prisma-client-error";
import { prisma } from "@/lib/prisma";

type RouteCtx = {
  params: Promise<{ productId: string }>;
};

export async function PATCH(request: Request, { params }: RouteCtx) {
  const { productId } = await params;

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = createProductSchema.safeParse(json);
  if (!parsed.success) {
    return jsonResponse(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const data = parsed.data;
  const badgeMap: Record<string, ProductBadge> = {
    NONE: ProductBadge.NONE,
    SALE: ProductBadge.SALE,
    SOLD_OUT: ProductBadge.SOLD_OUT,
  };

  const listingCategories = await prisma.listingCategory.findMany({
    where: { id: { in: data.listingCategoryIds } },
    select: { id: true },
  });

  if (listingCategories.length !== data.listingCategoryIds.length) {
    return jsonResponse(
      { error: "One or more listing categories were not found." },
      { status: 400 },
    );
  }

  const exists = await prisma.product.findUnique({
    where: { id: productId },
    select: { id: true },
  });

  if (!exists) {
    return jsonResponse({ error: "Product not found." }, { status: 404 });
  }

  try {
    const product = await prisma.product.update({
      where: { id: productId },
      data: {
        slug: data.slug,
        name: data.name,
        brand: data.brand,
        sku: data.sku,
        description: data.description,
        imageUrl: data.imageUrl,
        listingCategoryId: data.listingCategoryId,
        listingCategoryLinks: {
          deleteMany: {},
          createMany: {
            data: data.listingCategoryIds.map((listingCategoryId) => ({
              listingCategoryId,
            })),
            skipDuplicates: true,
          },
        },
        priceCents: data.priceCents,
        compareAtPriceCents:
          typeof data.compareAtPriceCents === "number"
            ? data.compareAtPriceCents
            : null,
        badge: badgeMap[data.badge] ?? ProductBadge.NONE,
        galleryImages: {
          deleteMany: {},
          create: data.galleryImages.map((url, index) => ({
            url,
            sortOrder: index,
          })),
        },
        variations: {
          deleteMany: {},
          create: data.variations.map((v, index) => ({
            sku: v.sku,
            label: v.label,
            sortOrder:
              typeof v.sortOrder === "number" ? v.sortOrder : index,
          })),
        },
      },
      select: {
        id: true,
        slug: true,
        name: true,
        brand: true,
        sku: true,
        description: true,
        priceCents: true,
        compareAtPriceCents: true,
        listingCategoryId: true,
        listingCategory: {
          select: { slug: true, label: true },
        },
        listingCategoryLinks: {
          select: {
            listingCategory: {
              select: { id: true, slug: true, label: true },
            },
          },
        },
        badge: true,
        imageUrl: true,
        galleryImages: {
          select: { id: true, url: true, sortOrder: true },
          orderBy: { sortOrder: "asc" },
        },
      },
    });

    return jsonResponse({ product });
  } catch (error) {
    const raw =
      error instanceof Error ? error.message : "Could not update listing.";
    const message = messageForPrismaUniqueViolation(error, raw);
    return jsonResponse({ error: message }, { status: 409 });
  }
}

const productDeleteSelect = {
  id: true,
  slug: true,
  listingCategory: { select: { slug: true } },
  listingCategoryLinks: {
    select: { listingCategory: { select: { slug: true } } },
  },
} as const;

type ProductDeleteRow = Prisma.ProductGetPayload<{
  select: typeof productDeleteSelect;
}>;

export async function DELETE(_request: Request, { params }: RouteCtx) {
  const { productId } = await params;

  const existing: ProductDeleteRow | null = await prisma.product.findUnique({
    where: { id: productId },
    select: productDeleteSelect,
  });

  if (!existing) {
    return jsonResponse({ error: "Product not found." }, { status: 404 });
  }

  await prisma.product.delete({
    where: { id: productId },
  });

  const categorySlugs = new Set<string>([
    existing.listingCategory.slug,
    ...existing.listingCategoryLinks.map(
      (row: ProductDeleteRow["listingCategoryLinks"][number]) =>
        row.listingCategory.slug,
    ),
  ]);
  revalidatePath("/");
  revalidatePath("/search");
  revalidatePath(`/product/${existing.slug}`);
  for (const slug of categorySlugs) {
    revalidatePath(`/${slug}`);
  }

  return jsonResponse({ ok: true });
}
