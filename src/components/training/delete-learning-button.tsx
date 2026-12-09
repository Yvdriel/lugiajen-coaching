"use client";

import { useActionState } from "react";
import { DestructiveButton } from "@/components/ui/actions";
import {
  deleteLearning,
  type LearningFormState,
} from "@/features/training/actions";
import { useMessages } from "@/i18n/client";
import { cn } from "@/lib/utils";

export function DeleteLearningButton({
  athleteId,
  id,
  className,
}: {
  athleteId: string;
  id: string;
  /** Extra classes for the red text button (size, negative margins). */
  className?: string;
}) {
  const nl = useMessages();
  const [, formAction, pending] = useActionState<LearningFormState, FormData>(
    deleteLearning,
    { ok: false },
  );

  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (!confirm(nl.athlete.learnings.confirmDelete)) e.preventDefault();
      }}
      className="flex flex-none"
    >
      <input type="hidden" name="athleteId" value={athleteId} />
      <input type="hidden" name="id" value={id} />
      <DestructiveButton
        type="submit"
        disabled={pending}
        className={cn("md:h-8 md:text-[13px]", className)}
      >
        {nl.athlete.learnings.delete}
      </DestructiveButton>
    </form>
  );
}
