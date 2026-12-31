import type { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { jsonResponse } from "@/lib/security-headers";
import { CATEGORY_FEATURED_MAX } from "@/lib/category-featured-constants";
import {
  categoryMembershipWhere,
  productBelongsToCategory,
} from "@/lib/category-featured";
import { prisma } from "@/lib/prisma";
import { categoryFeaturedPutSchema } from "@/lib/validators/admin-category-featured";

type RouteCtx = {
  params: Promise<{ categoryId: string }>;
};

const productPickerSelect = {
  id: true,
  slug: true,
  name: true,
  imageUrl: true,
  brand: true,
} as const;

const featuredListSelect = {
  rank: true,
  product: { select: productPickerSelect },
} as const;

type FeaturedListRow = Prisma.CategoryFeaturedProductGetPayload<{
  select: typeof featuredListSelect;
}>;

type CategoryProductPickerRow = Prisma.ProductGetPayload<{
  select: typeof productPickerSelect;
}>;

export async function GET(_request: Request, { params }: RouteCtx) {
  const { categoryId } = await params;

  const category = await prisma.listingCategory.findUnique({
    where: { id: categoryId },
    select: { id: true, slug: true, label: true },
  });
  if (!category) {
    return jsonResponse({ error: "Category not found." }, { status: 404 });
  }

  const [featuredRows, products]: [FeaturedListRow[], CategoryProductPickerRow[]] =
    await Promise.all([
    prisma.categoryFeaturedProduct.findMany({
      where: { listingCategoryId: categoryId },
      orderBy: { rank: "asc" },
      select: featuredListSelect,
    }),
    prisma.product.findMany({
      where: categoryMembershipWhere(categoryId),
      orderBy: [{ updatedAt: "desc" }, { name: "asc" }],
      select: productPickerSelect,
    }),
  ]);

  return jsonResponse({
    category,
    maxSlots: CATEGORY_FEATURED_MAX,
    featured: featuredRows.map((row: FeaturedListRow) => ({
      rank: row.rank,
      product: row.product,
    })),
    products,
  });
}

export async function PUT(request: Request, { params }: RouteCtx) {
  const { categoryId } = await params;

  const category = await prisma.listingCategory.findUnique({
    where: { id: categoryId },
    select: { id: true, slug: true },
  });
  if (!category) {
    return jsonResponse({ error: "Category not found." }, { status: 404 });
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = categoryFeaturedPutSchema.safeParse(json);
  if (!parsed.success) {
    return jsonResponse(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const productIds = parsed.data.productIds;
  for (const productId of productIds) {
    const ok = await productBelongsToCategory(productId, categoryId);
    if (!ok) {
      return jsonResponse(
        {
          error:
            "One or more products are not in this category. Assign them to the category first.",
        },
        { status: 400 },
      );
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.categoryFeaturedProduct.deleteMany({
      where: { listingCategoryId: categoryId },
    });
    for (let index = 0; index < productIds.length; index += 1) {
      await tx.categoryFeaturedProduct.create({
        data: {
          listingCategoryId: categoryId,
          productId: productIds[index]!,
          rank: index + 1,
        },
      });
    }
  });

  revalidatePath("/");
  revalidatePath(`/${category.slug}`);

  return jsonResponse({ ok: true, count: productIds.length });
}
