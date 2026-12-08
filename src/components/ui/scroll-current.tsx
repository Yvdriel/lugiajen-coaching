"use client";

import { useEffect, useRef } from "react";

/**
 * Brings the current item (`aria-current="page"`) of the scrolling row around it
 * into view on mount, sideways only: the page itself does not move.
 */
export function ScrollCurrentIntoView() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const row = ref.current?.parentElement;
    const current = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!row || !current || row.scrollWidth <= row.clientWidth) return;
    const r = row.getBoundingClientRect();
    const c = current.getBoundingClientRect();
    if (c.left >= r.left && c.right <= r.right) return;
    row.scrollLeft += c.left - r.left - (r.width - c.width) / 2;
  }, []);
  return <span ref={ref} hidden />;
}
