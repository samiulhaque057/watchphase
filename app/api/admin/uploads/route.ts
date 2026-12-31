import { unlink } from "fs/promises";
import { jsonResponse } from "@/lib/security-headers";
import { z } from "zod";
import {
  listProductUploadFiles,
  parseSafeProductUploadPublicUrl,
} from "@/lib/admin-product-upload-files";
import { getHomepageHeroImages } from "@/lib/hero-images";
import { prisma } from "@/lib/prisma";

const deleteBodySchema = z.object({
  url: z.string().min(1).max(2048),
});

export async function GET() {
  const files = await listProductUploadFiles();
  const heroImages = await getHomepageHeroImages();
  const products: { imageUrl: string }[] = await prisma.product.findMany({
    select: { imageUrl: true },
  });
  const galleryRows: { url: string }[] = await prisma.productImage.findMany({
    select: { url: true },
  });
  const inUseUrls = new Set<string>([
    ...products.map((p: { imageUrl: string }) => p.imageUrl),
    ...galleryRows.map((g: { url: string }) => g.url),
    ...heroImages,
  ]);

  return jsonResponse({
    files: files.map((f) => ({
      ...f,
      inUse: inUseUrls.has(f.publicUrl),
    })),
  });
}

export async function DELETE(request: Request) {
  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return jsonResponse({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = deleteBodySchema.safeParse(json);
  if (!parsed.success) {
    return jsonResponse({ error: "Invalid payload" }, { status: 400 });
  }

  const resolved = parseSafeProductUploadPublicUrl(parsed.data.url);
  if (!resolved) {
    return jsonResponse({ error: "Invalid or unsafe upload path." }, { status: 400 });
  }

  const linked = await prisma.product.count({
    where: {
      OR: [
        { imageUrl: resolved.publicUrl },
        { galleryImages: { some: { url: resolved.publicUrl } } },
      ],
    },
  });
  if (linked > 0) {
    return jsonResponse(
      {
        error:
          "This file is attached to one or more listings. Delete or edit those listings first.",
      },
      { status: 409 },
    );
  }

  const heroImages = await getHomepageHeroImages();
  if (heroImages.includes(resolved.publicUrl)) {
    return jsonResponse(
      {
        error:
          "This file is used in homepage hero slides. Remove it from Hero settings first.",
      },
      { status: 409 },
    );
  }

  try {
    await unlink(resolved.absoluteFsPath);
    return jsonResponse({ ok: true });
  } catch {
    return jsonResponse({ error: "File not found or could not delete." }, { status: 404 });
  }
}
