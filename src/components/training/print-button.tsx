"use client";

import { TextButton } from "@/components/ui/actions";
import { useMessages } from "@/i18n/client";

/** Prints the week sheet. Desktop only; the phone drops it. */
export function PrintButton() {
  const t = useMessages().athlete.training;
  return (
    <TextButton className="print-hide max-md:hidden" onClick={() => window.print()}>
      {t.print}
    </TextButton>
  );
}
