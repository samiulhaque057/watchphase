-- CreateTable
CREATE TABLE "CategoryFeaturedProduct" (
    "id" TEXT NOT NULL,
    "listingCategoryId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "rank" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CategoryFeaturedProduct_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "CategoryFeaturedProduct_listingCategoryId_rank_key" ON "CategoryFeaturedProduct"("listingCategoryId", "rank");

-- CreateIndex
CREATE UNIQUE INDEX "CategoryFeaturedProduct_listingCategoryId_productId_key" ON "CategoryFeaturedProduct"("listingCategoryId", "productId");

-- CreateIndex
CREATE INDEX "CategoryFeaturedProduct_listingCategoryId_idx" ON "CategoryFeaturedProduct"("listingCategoryId");

-- AddForeignKey
ALTER TABLE "CategoryFeaturedProduct" ADD CONSTRAINT "CategoryFeaturedProduct_listingCategoryId_fkey" FOREIGN KEY ("listingCategoryId") REFERENCES "ListingCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CategoryFeaturedProduct" ADD CONSTRAINT "CategoryFeaturedProduct_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
