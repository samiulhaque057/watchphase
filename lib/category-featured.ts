import { prisma } from "@/lib/prisma";

export { CATEGORY_FEATURED_MAX } from "@/lib/category-featured-constants";

export function categoryMembershipWhere(listingCategoryId: string) {
  return {
    OR: [
      { listingCategoryId },
      {
        listingCategoryLinks: {
          some: { listingCategoryId },
        },
      },
    ],
  };
}

export function categoryMembershipWhereBySlug(listingCategorySlug: string) {
  return {
    OR: [
      { listingCategory: { slug: listingCategorySlug } },
      {
        listingCategoryLinks: {
          some: { listingCategory: { slug: listingCategorySlug } },
        },
      },
    ],
  };
}

export async function productBelongsToCategory(
  productId: string,
  listingCategoryId: string,
): Promise<boolean> {
  const row = await prisma.product.findFirst({
    where: {
      id: productId,
      ...categoryMembershipWhere(listingCategoryId),
    },
    select: { id: true },
  });
  return row != null;
}
