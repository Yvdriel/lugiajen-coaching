"use client";

import "./globals.css";
import { useEffect, useState } from "react";
import { DEFAULT_LOCALE, isLocale, type Locale, messages } from "@/messages";

/**
 * Last-resort boundary for errors in the root layout — it replaces the whole
 * document (so no LocaleProvider above it). Reads the locale cookie client-side
 * after mount; renders the default locale on the server/first paint to avoid a
 * hydration mismatch.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [locale, setLocale] = useState<Locale>(DEFAULT_LOCALE);

  useEffect(() => {
    console.error(error);
    const match = document.cookie.match(/(?:^|;\s*)lgj_locale=(nl|en)/);
    // One-time client read of the locale cookie (no provider at this level).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (match && isLocale(match[1])) setLocale(match[1]);
  }, [error]);

  const nl = messages[locale];

  return (
    <html lang={locale} className="h-full antialiased">
      <body className="flex min-h-full flex-col items-center justify-center bg-ground px-4 py-10 text-center font-[system-ui,-apple-system,'Segoe_UI',Roboto,sans-serif] text-[15px] leading-5 text-foreground md:px-12">
        <div className="flex w-full max-w-sm flex-col items-center gap-6">
          <div className="flex flex-col gap-1.5">
            <p className="text-[17px] leading-[22px] font-bold tracking-[-0.01em]">
              {nl.app.name}
            </p>
            <h1 className="text-[34px] leading-[41px] font-bold tracking-[-0.02em]">
              {nl.error.title}
            </h1>
            <p className="text-muted-foreground">{nl.error.body}</p>
          </div>
          <button
            type="button"
            onClick={reset}
            className="inline-flex h-14 w-full items-center justify-center rounded-2xl bg-primary px-4 text-[17px] font-semibold text-primary-foreground outline-none focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-2 focus-visible:outline-foreground md:h-9 md:w-auto md:rounded-full md:px-[18px] md:text-[15px]"
          >
            {nl.error.retry}
          </button>
        </div>
      </body>
    </html>
  );
}
