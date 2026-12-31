# Watch Phase Project Context (AI Handoff)

This file is a practical map of the codebase so another AI agent can understand and work on the project quickly.

## 1) Project Overview

- **App type:** E-commerce storefront for watches + built-in admin panel
- **Framework:** Next.js 16 (App Router)
- **Language:** TypeScript
- **UI:** React 19 + Tailwind CSS v4
- **Database:** PostgreSQL via Prisma
- **Validation:** Zod
- **Image pipeline:** `next/image` in UI + `sharp` optimization at upload time

Primary goal across implementation is server-first rendering, fast storefront performance, and admin-driven catalog/content management.

## 2) Quick Start / Runtime

- Install: `npm install`
- Start Postgres: `npm run db:up`
- Sync DB schema: `npm run db:push`
- Generate Prisma client: `npm run db:generate`
- Seed: `npm run db:seed`
- Run dev: `npm run dev`

Scripts from `package.json`:
- `dev`, `build`, `start`, `lint`
- `db:up`, `db:push`, `db:generate`, `db:seed`

## 3) Environment Variables (Critical)

Defined in `.env.example`:
- `DATABASE_URL` (required)
- `ADMIN_PASSWORD` (required)
- `ADMIN_SESSION_SECRET` (required)
- `ADMIN_ROUTE_KEY` (required for internal stock route)
- `NEXT_PUBLIC_SITE_URL` (recommended, canonical/SEO)
- `ADMIN_API_TOKEN` (optional machine token for admin APIs)
- `NEXT_PUBLIC_MEDIA_HOST` (optional remote media host)
- `SITEMAP_LASTMOD` (optional fixed sitemap timestamp)
- Social URL envs (optional public links)

## 4) High-Level Structure

- `app/` - Next.js routes and API handlers
- `components/` - UI components split by domain (`layout`, `home`, `product`, `cart`, `checkout`, `category`)
- `lib/` - domain logic, helpers, validators, data access
- `prisma/` - schema, migrations, seed script
- `data/` - JSON-backed content (`home-hero-images.json`)
- `public/uploads/products/` - uploaded product images
- `proxy.ts` - admin API protection boundary
- `DEPLOYMENT.md` - production deployment runbook

## 5) Route Map

Storefront pages:
- `/` -> `app/page.tsx` (hero, arrivals, brands, blog, CTA)
- `/[slug]` -> `app/[slug]/page.tsx` (category listing)
- `/product/[slug]` -> `app/product/[slug]/page.tsx` (PDP)
- `/search` -> `app/search/page.tsx`
- `/cart` -> `app/cart/page.tsx`
- `/buy-now` -> `app/buy-now/page.tsx`
- `/blog` -> `app/blog/page.tsx`
- `/blog/[slug]` -> `app/blog/[slug]/page.tsx`
- Policy pages: `/privacy-policy`, `/terms-of-service`, `/shipping-policy`

Admin pages:
- `/admin` -> `app/admin/page.tsx`
- `/internal/stock/[secret]` -> `app/internal/stock/[secret]/page.tsx`
- Main admin UI: `app/internal/stock/[secret]/stock-admin-panel.tsx`

SEO metadata routes:
- `app/robots.ts`
- `app/sitemap.ts`

## 6) API Surface

Public:
- `POST /api/orders` -> `app/api/orders/route.ts`
- `GET /api/products/search` -> `app/api/products/search/route.ts`

Admin auth:
- `POST /api/admin/login`
- `POST /api/admin/logout`

Admin resources:
- Products: `GET/POST /api/admin/products`, `PATCH/DELETE /api/admin/products/[productId]`
- Categories: `GET/POST /api/admin/listing-categories`, `PATCH/DELETE /api/admin/listing-categories/[categoryId]`
- Orders: `GET /api/admin/orders`, `PATCH/DELETE /api/admin/orders/[orderId]`
- Blog posts: `GET/POST /api/admin/blog-posts`, `PATCH/DELETE /api/admin/blog-posts/[postId]`
- Hero images: `GET/PATCH /api/admin/hero-images`
- Site settings: `GET/PATCH /api/admin/site-settings`
- Upload ingest: `POST /api/admin/upload`
- Upload manager: `GET/DELETE /api/admin/uploads`

## 7) Data Model (Prisma)

Main models in `prisma/schema.prisma`:
- `Product`
- `ProductImage` (gallery)
- `ProductVariation` (SKU variants)
- `ListingCategory`
- `ProductListingCategory` (many-to-many join for multi-category listing)
- `Order`, `OrderItem`
- `BlogPost`
- `SiteSettings`

Important relation behavior:
- `ProductImage` and `ProductVariation` cascade delete with product
- `OrderItem.productId` uses `onDelete: SetNull` to preserve order history if product deleted
- Product has both primary category (`listingCategoryId`) and additional category links (`ProductListingCategory`)

## 8) Core Domain Files (Read First)

- Catalog/product mapping + filtering: `lib/catalog.ts`
- Product/category search: `lib/search-products.ts`
- Orders admin fetch: `lib/get-orders-for-admin.ts`
- Order creation logic: `app/api/orders/create-order-logic.ts`
- Admin session/token logic: `lib/admin-session.ts`
- Upload path safety helpers: `lib/admin-product-upload-files.ts`
- Hero image storage/read-write: `lib/hero-images.ts`
- Footer/site settings: `lib/footer-bar-settings.ts`
- Prisma error mapping: `lib/prisma-client-error.ts`

## 9) Validation Layer (Zod)

Validators in `lib/validators/`:
- `admin-product.ts`
- `admin-listing-category.ts`
- `admin-blog-post.ts`
- `admin-site-settings.ts`
- `order.ts`
- `product-search-api.ts`

Notable validation rules:
- Product payload supports multi-category selection and normalizes legacy shape.
- Slug rules protect reserved route-like slugs for categories.
- Upload URLs are constrained to safe forms (`/uploads/...` or valid http(s)).
- Order payload enforces buy-now vs cart flow exclusivity.

## 10) Caching and Revalidation

Strategy:
- Uses route-level `revalidate` on pages.
- Uses mutation-triggered `revalidatePath(...)` in admin APIs to refresh storefront/admin pages after changes.
- Product delete route explicitly revalidates home/search/product/category paths.
- Site settings route uses layout-level revalidation for global UI updates.

Note:
- Revalidation coverage is path-based (no tag strategy currently).

## 11) Images and Media

Upload pipeline:
- `POST /api/admin/upload` validates type/size, optimizes with `sharp`, writes WebP under `public/uploads/products`.
- `GET/DELETE /api/admin/uploads` lists assets and prevents deletion when file is in active use.
- Hero image config stored in `data/home-hero-images.json` and validated against existing files for `/uploads/...` entries.

Next.js image config:
- `next.config.ts` includes upload cache headers and image config.
- UI widely uses `next/image`.

## 12) Auth and Access Control

Admin auth flow:
- Login checks `ADMIN_PASSWORD`, creates signed cookie session.
- Session token is HMAC-signed and expiring (`lib/admin-session.ts`).
- `proxy.ts` protects `/api/admin/*` except login endpoint.
- Optional `Authorization: Bearer <ADMIN_API_TOKEN>` accepted for machine access.
- Internal admin route also gated by `ADMIN_ROUTE_KEY` path segment.

## 13) Security Snapshot

Controls present:
- Strong payload validation with Zod.
- Timing-safe comparisons in auth/session checks.
- HttpOnly signed admin cookie.
- Path traversal resistance in upload delete logic.
- In-use media delete guards.

Known hardening opportunities:
- Add explicit CSRF protections on cookie-auth admin mutations.
- Add rate limiting (especially login and mutation endpoints).
- Add stricter security headers (CSP/HSTS/frame protections) if not handled upstream.
- Add admin audit logging for mutations.

## 14) UI Entry Points by Task

If AI task is about:
- Homepage layout/content -> `app/page.tsx`, `components/home/*`, `components/layout/*`
- Product detail page -> `app/product/[slug]/page.tsx`, `components/product/*`
- Category listing cards -> `components/category/product-category-page.tsx`
- Cart/checkout UX -> `components/cart/*`, `components/checkout/*`, `app/cart/page.tsx`, `app/buy-now/page.tsx`
- Admin product/category/blog settings -> `app/internal/stock/[secret]/stock-admin-panel.tsx` + corresponding admin API route(s)
- SEO/crawl -> `app/robots.ts`, `app/sitemap.ts`, page `metadata` exports

## 15) Deployment Notes

Reference `DEPLOYMENT.md` for production setup. The project expects:
- Node app process
- PostgreSQL persistence
- reverse proxy + TLS in production
- stable writable storage for `public/uploads/products`

## 16) AI Working Notes

- Respect existing server-first App Router structure; avoid unnecessary client components.
- Reuse existing components/patterns before creating new ones.
- When changing data mutations, verify and update `revalidatePath` coverage.
- When changing Prisma schema, run:
  - `npm run db:generate`
  - `npm run db:push`
- Before major delivery, run `npm run build` to catch type/SEO/build-time regressions.

