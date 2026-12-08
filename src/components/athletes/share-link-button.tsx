"use client";

import { useState } from "react";
import { PillButton } from "@/components/ui/actions";
import { useMessages } from "@/i18n/client";

/** Parent-injected affordance (not part of the pure display header). */
export function ShareLinkButton({ token, className }: { token: string; className?: string }) {
  const nl = useMessages();
  const [copied, setCopied] = useState(false);

  async function copy() {
    const url = `${window.location.origin}/athlete/view/${token}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt(nl.athlete.copyPrompt, url);
    }
  }

  return (
    <PillButton onClick={copy} className={className}>
      <span aria-live="polite">{copied ? nl.athlete.linkCopied : nl.athlete.shareLink}</span>
    </PillButton>
  );
}
