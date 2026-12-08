"use client";

import { useEffect } from "react";

/**
 * Brings the first rendered element of `id` (one id, or several when a block exists once
 * per width) into view once. By default only below `lg`, where the side sheet folds
 * under the main column (old `?tab=notes` links land on the notes); `always` at every width.
 */
export function ProfileScrollTo({ id, always }: { id: string | string[]; always?: boolean }) {
  const key = Array.isArray(id) ? id.join(" ") : id;
  useEffect(() => {
    if (!always && window.matchMedia("(min-width: 1024px)").matches) return;
    const el = key
      .split(" ")
      .map((x) => document.getElementById(x))
      .find((x) => x && x.getClientRects().length > 0);
    el?.scrollIntoView({ block: "start" });
  }, [key, always]);
  return null;
}
