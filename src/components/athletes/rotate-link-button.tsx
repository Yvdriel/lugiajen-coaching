"use client";

import { useActionState } from "react";
import { FOCUS } from "@/components/ui/focus";
import { rotateViewToken } from "@/features/athletes/actions";
import { useMessages } from "@/i18n/client";
import { cn } from "@/lib/utils";

/**
 * Parent-injected affordance: rotates the athlete's public view-token, invalidating
 * the old share link. `revalidatePath` in the action refreshes the page so the
 * `ShareLinkButton` picks up the new token. Drawn as a full-width row of a `List`.
 */
export function RotateLinkButton({
  athleteId,
  className,
}: {
  athleteId: string;
  className?: string;
}) {
  const nl = useMessages();
  const [, action, pending] = useActionState(rotateViewToken, { ok: false });

  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!window.confirm(nl.athlete.rotateConfirm)) e.preventDefault();
      }}
      className={className}
    >
      <input type="hidden" name="athleteId" value={athleteId} />
      <button
        type="submit"
        disabled={pending}
        className={cn(
          "flex min-h-[52px] w-full items-center px-4 py-2 text-left text-[17px] leading-[22px] disabled:opacity-50 md:min-h-11 md:text-[15px] md:leading-5",
          FOCUS,
          "focus-visible:-outline-offset-2",
        )}
      >
        {nl.athlete.rotateLink}
      </button>
    </form>
  );
}
