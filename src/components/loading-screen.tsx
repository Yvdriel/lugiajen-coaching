"use client";

import { Loader2 } from "lucide-react";
import { useMessages } from "@/i18n/client";

/** Shared route-level loading fallback (used by `loading.tsx` segments). */
export function LoadingScreen() {
  const nl = useMessages();
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[40vh] flex-1 flex-col items-center justify-center gap-2.5 px-4 py-10 text-[15px] leading-5 text-muted-foreground"
    >
      <Loader2 className="size-6 animate-spin text-chevron" aria-hidden />
      <span>{nl.common.loading}</span>
    </div>
  );
}
