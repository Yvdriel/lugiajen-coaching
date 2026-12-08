import { cn } from "@/lib/utils";

/**
 * Head of one slot column in the week sheet (K3): "ma 7", or "vr t/m zo" for the
 * weekend slot. Every session of the slot stacks under it. A ring marks today's
 * slot; a slot without a session reads muted.
 */
export function SlotHeader({ label, today, rest }: { label: string; today: boolean; rest: boolean }) {
  return (
    <h3
      className={cn(
        "flex min-h-9 items-center rounded-xl px-2.5 py-1.5",
        rest ? "text-muted-foreground" : "font-semibold",
        today && "bg-card shadow-[inset_0_0_0_2px_var(--foreground)] print:shadow-none",
      )}
    >
      {label}
    </h3>
  );
}
