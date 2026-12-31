"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";

type ProductImageGalleryProps = {
  productSlug: string;
  images: string[];
  productName: string;
  badge: "Sale" | "Sold Out" | null;
};

export function ProductImageGallery({
  productSlug,
  images,
  productName,
  badge,
}: ProductImageGalleryProps) {
  const list = images.filter(Boolean);
  const [selected, setSelected] = useState(0);
  const [zoomActive, setZoomActive] = useState(false);
  const [zoomPos, setZoomPos] = useState({ x: 50, y: 50 });

  useEffect(() => {
    setSelected(0);
    setZoomActive(false);
  }, [productSlug]);

  const goPrev = useCallback(() => {
    setSelected((i) => Math.max(0, i - 1));
  }, []);

  const goNext = useCallback(() => {
    setSelected((i) => Math.min(list.length - 1, i + 1));
  }, [list.length]);

  if (list.length === 0) {
    return null;
  }

  const safeIndex =
    selected >= 0 && selected < list.length ? selected : 0;
  const mainSrc = list[safeIndex]!;
  const atStart = safeIndex <= 0;
  const atEnd = safeIndex >= list.length - 1;

  const updateZoomPosition = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      const bounds = event.currentTarget.getBoundingClientRect();
      const x = ((event.clientX - bounds.left) / bounds.width) * 100;
      const y = ((event.clientY - bounds.top) / bounds.height) * 100;
      setZoomPos({
        x: Math.max(0, Math.min(100, x)),
        y: Math.max(0, Math.min(100, y)),
      });
    },
    [],
  );

  return (
    <div className="w-full">
      <div className="flex items-start gap-3 md:gap-4">
        {list.length > 1 ? (
          <div
            className="hidden max-h-[36rem] w-20 shrink-0 flex-col gap-2 overflow-y-auto md:flex"
            role="listbox"
            aria-label="Product thumbnails"
          >
            {list.map((src, idx) => {
              const isActive = idx === safeIndex;
              return (
                <button
                  key={`${src}-${idx}`}
                  type="button"
                  onClick={() => setSelected(idx)}
                  className={`relative aspect-square w-full overflow-hidden border bg-white transition ${
                    isActive
                      ? "border-black"
                      : "border-neutral-200 hover:border-neutral-400"
                  }`}
                  aria-label={`Show image ${idx + 1}`}
                  aria-selected={isActive}
                >
                  <Image
                    src={src}
                    alt={`${productName} thumbnail ${idx + 1}`}
                    fill
                    sizes="80px"
                    className="object-cover"
                  />
                </button>
              );
            })}
          </div>
        ) : null}

        <div className="relative aspect-square w-full overflow-hidden border border-neutral-200 bg-white">
          <div
            className="relative h-full w-full cursor-zoom-in"
            onMouseEnter={() => setZoomActive(true)}
            onMouseLeave={() => setZoomActive(false)}
            onMouseMove={updateZoomPosition}
          >
            <Image
              src={mainSrc}
              alt={productName}
              fill
              sizes="(max-width: 768px) 100vw, min(42rem, 50vw)"
              className="object-contain"
              priority
            />
            {zoomActive ? (
              <div
                className="pointer-events-none absolute inset-0 hidden md:block"
                style={{
                  backgroundImage: `url("${mainSrc}")`,
                  backgroundRepeat: "no-repeat",
                  backgroundSize: "220%",
                  backgroundPosition: `${zoomPos.x}% ${zoomPos.y}%`,
                }}
              />
            ) : null}
          </div>
          {badge ? (
            <span
              className={`absolute left-3 top-3 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-white ${
                badge === "Sold Out" ? "bg-black" : "bg-neutral-800"
              }`}
            >
              {badge}
            </span>
          ) : null}
        </div>
      </div>

      {list.length > 1 ? (
        <div className="mt-4 md:hidden">
          <div className="flex gap-2 overflow-x-auto pb-2" role="listbox" aria-label="Product thumbnails">
            {list.map((src, idx) => {
              const isActive = idx === safeIndex;
              return (
                <button
                  key={`${src}-mobile-${idx}`}
                  type="button"
                  onClick={() => setSelected(idx)}
                  className={`relative h-16 w-16 shrink-0 overflow-hidden border bg-white ${
                    isActive ? "border-black" : "border-neutral-200"
                  }`}
                  aria-label={`Show image ${idx + 1}`}
                  aria-selected={isActive}
                >
                  <Image
                    src={src}
                    alt={`${productName} thumbnail ${idx + 1}`}
                    fill
                    sizes="64px"
                    className="object-cover"
                  />
                </button>
              );
            })}
          </div>
          <div className="mt-2 flex items-center justify-center gap-6 border-b border-neutral-200 pb-4">
            <button
              type="button"
              onClick={goPrev}
              disabled={atStart}
              aria-label="Previous image"
              className="min-h-[44px] min-w-[44px] text-2xl leading-none text-black transition enabled:hover:text-black/60 disabled:cursor-not-allowed disabled:text-black/25"
            >
              ‹
            </button>
            <p
              className="min-w-[3.5rem] text-center text-sm tabular-nums tracking-wide text-neutral-600"
              aria-live="polite"
            >
              {safeIndex + 1}/{list.length}
            </p>
            <button
              type="button"
              onClick={goNext}
              disabled={atEnd}
              aria-label="Next image"
              className="min-h-[44px] min-w-[44px] text-2xl leading-none text-black transition enabled:hover:text-black/60 disabled:cursor-not-allowed disabled:text-black/25"
            >
              ›
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
