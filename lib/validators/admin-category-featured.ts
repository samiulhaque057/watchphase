import { z } from "zod";
import { CATEGORY_FEATURED_MAX } from "@/lib/category-featured-constants";

export const categoryFeaturedPutSchema = z.object({
  productIds: z
    .array(z.string().trim().min(1))
    .max(CATEGORY_FEATURED_MAX)
    .refine((ids) => new Set(ids).size === ids.length, {
      message: "Duplicate products are not allowed in the top 10.",
    }),
});
