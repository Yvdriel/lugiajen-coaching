"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { FOCUS } from "@/components/ui/focus";
import { setLocale } from "@/i18n/actions";
import { useLocale, useMessages } from "@/i18n/client";
import { cn } from "@/lib/utils";
import { type Locale, LOCALES } from "@/messages";

/** Small segmented NL / EN switch. Persists via cookie (server action), then refreshes. */
export function LanguageToggle({ className }: { className?: string }) {
  const locale = useLocale();
  const nl = useMessages();
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function pick(next: Locale) {
    if (next === locale) return;
    startTransition(async () => {
      await setLocale(next);
      router.refresh();
    });
  }

  return (
    <div
      role="group"
      aria-label={nl.nav.language}
      className={cn("inline-flex items-center gap-0.5 rounded-[11px] bg-track p-[3px]", className)}
    >
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          onClick={() => pick(l)}
          disabled={pending}
          aria-pressed={l === locale}
          className={cn(
            "h-11 min-w-11 rounded-lg px-2.5 text-[15px] leading-5 uppercase disabled:opacity-50 md:h-7 md:min-w-0 md:text-[13px] md:leading-[18px]",
            l === locale && "bg-card font-semibold",
            FOCUS,
          )}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
