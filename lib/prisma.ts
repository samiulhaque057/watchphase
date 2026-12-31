import { PrismaClient } from "@prisma/client";

declare global {
  var prisma: PrismaClient | undefined;
}

function createPrismaClient() {
  return new PrismaClient();
}

/** Dev HMR can keep an old PrismaClient after `prisma generate`; rebuild if delegates are missing. */
function prismaClient(): PrismaClient {
  const existing = global.prisma;
  if (
    process.env.NODE_ENV !== "production" &&
    existing != null &&
    typeof (existing as PrismaClient & { categoryFeaturedProduct?: unknown })
      .categoryFeaturedProduct === "undefined"
  ) {
    void existing.$disconnect().catch(() => {});
    global.prisma = createPrismaClient();
    return global.prisma;
  }
  if (existing != null) {
    return existing;
  }
  const client = createPrismaClient();
  if (process.env.NODE_ENV !== "production") {
    global.prisma = client;
  }
  return client;
}

export const prisma = prismaClient();
