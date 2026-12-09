"use client";

import { useState, useTransition } from "react";
import { DestructiveButton, TextButton } from "@/components/ui/actions";
import { FOCUS } from "@/components/ui/focus";
import { deleteClip } from "@/features/clips/actions";
import { useMessages } from "@/i18n/client";
import { cn } from "@/lib/utils";

/** Red "Verwijder video", then an inline confirmation in place of the button. */
export function DeleteClipButton({ clipId }: { clipId: string }) {
  const nl = useMessages();
  const c = nl.clips;
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <DestructiveButton onClick={() => setConfirming(true)}>{c.deleteVideo}</DestructiveButton>
    );
  }

  return (
    <div className="flex flex-col gap-1" role="group" aria-label={c.deleteVideo}>
      <p className="text-[17px] leading-[22px] md:text-[15px] md:leading-5">{c.confirmDelete}</p>
      <div className="flex flex-wrap items-center gap-x-6">
        <button
          type="button"
          disabled={pending}
          onClick={() => {
            startTransition(() => {
              void deleteClip(clipId);
            });
          }}
          className={cn(
            "flex h-11 items-center text-[17px] font-semibold text-destructive disabled:opacity-50 md:text-[15px]",
            FOCUS,
          )}
        >
          {c.confirmDeleteYes}
        </button>
        <TextButton
          className="h-11 text-[17px] md:text-[15px]"
          disabled={pending}
          onClick={() => setConfirming(false)}
        >
          {nl.common.cancel}
        </TextButton>
      </div>
    </div>
  );
}
