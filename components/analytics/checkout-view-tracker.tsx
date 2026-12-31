"use client";

import { useEffect, useRef } from "react";
import type { GTMItem } from "@/lib/gtm";
import { trackBeginCheckout } from "@/lib/gtm";

type Props = {
  items: GTMItem[];
  value: number;
  enabled?: boolean;
};

export function CheckoutViewTracker({
  items,
  value,
  enabled = true,
}: Props) {
  const lastTrackedKey = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled || items.length === 0) {
      return;
    }

    const key = JSON.stringify({
      items: items.map((item) => ({
        id: item.item_id,
        quantity: item.quantity ?? 1,
        price: item.price,
      })),
      value,
    });

    if (lastTrackedKey.current === key) {
      return;
    }

    lastTrackedKey.current = key;
    void (async () => {
      await trackBeginCheckout({ items, value });
    })();
  }, [enabled, items, value]);

  return null;
}
