"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { trackPageView } from "@/lib/gtm";

export function GTMPageViewTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const lastTrackedUrl = useRef<string | null>(null);
  const queryString = searchParams.toString();

  useEffect(() => {
    if (pathname === "/cart" || pathname === "/buy-now") {
      return;
    }

    const pagePath = queryString ? `${pathname}?${queryString}` : pathname;
    const pageLocation = window.location.href;

    if (lastTrackedUrl.current === pageLocation) {
      return;
    }

    lastTrackedUrl.current = pageLocation;
    void (async () => {
      await trackPageView({
        page_location: pageLocation,
        page_path: pagePath,
        page_title: document.title,
      });
    })();
  }, [pathname, queryString]);

  return null;
}
