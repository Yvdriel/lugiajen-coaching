"use client";

import { useSyncExternalStore } from "react";

/** Same width as Tailwind's `md` breakpoint. */
export const DESKTOP_QUERY = "(min-width: 48rem)";

function subscribe(onChange: () => void) {
  const query = window.matchMedia(DESKTOP_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/**
 * True at `md` and up. The server and the first client render assume desktop, so
 * markup that only belongs on desktop must also carry `max-md:hidden`.
 */
export function useIsDesktop(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => true,
  );
}
