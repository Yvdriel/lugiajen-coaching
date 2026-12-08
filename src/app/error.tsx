"use client";

import { useEffect } from "react";
import { PrimaryButton } from "@/components/ui/actions";
import { useMessages } from "@/i18n/client";

/** Route-segment error boundary (convention 2: only genuine failures reach here). */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const nl = useMessages();
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] flex-1 flex-col items-center justify-center px-4 py-10 text-center text-[15px] leading-5 md:px-12">
      <div className="flex w-full max-w-sm flex-col items-center gap-6">
        <div className="flex flex-col gap-1.5">
          <h1 className="text-[34px] leading-[41px] font-bold tracking-[-0.02em]">
            {nl.error.title}
          </h1>
          <p className="text-muted-foreground">{nl.error.body}</p>
        </div>
        <PrimaryButton type="button" onClick={reset}>
          {nl.error.retry}
        </PrimaryButton>
      </div>
    </div>
  );
}
