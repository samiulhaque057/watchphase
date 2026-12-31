"use client";

import { useEffect, useRef } from "react";
import type { GTMItem } from "@/lib/gtm";
import { trackViewItem } from "@/lib/gtm";

type Props = {
  item: GTMItem;
};

export function ProductViewTracker({ item }: Props) {
  const lastTrackedKey = useRef<string | null>(null);

  useEffect(() => {
    const key = `${item.item_id}:${item.price}`;
    if (lastTrackedKey.current === key) {
      return;
    }

    lastTrackedKey.current = key;
    void trackViewItem(item);
  }, [item]);

  return null;
}
