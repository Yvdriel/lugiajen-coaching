"use client";

import type { ReactNode } from "react";
import { PrimaryButton } from "@/components/ui/actions";
import { StatusLine } from "@/components/ui/form-rows";
import { SidePanel } from "@/components/ui/panel";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { SheetBar } from "@/components/ui/side-sheet";
import { useIsDesktop } from "@/components/ui/use-desktop";
import { cn } from "@/lib/utils";

/**
 * A form beside the list (create, edit, add athletes). From `md`: the side panel
 * with the form, then a row with the status line, an optional secondary action and
 * the black submit pill, and the red action last. Below `md`: a tall bottom sheet
 * with cancel left and the black submit right in its bar.
 * Like the kit's `CreateSheet`, plus the status line, the secondary and the red action.
 */
export function FormSheet({
  label,
  caption,
  title,
  meta,
  formId,
  submitLabel,
  cancelLabel,
  pending,
  status,
  secondary,
  after,
  open,
  onOpenChange,
  children,
  className,
}: {
  label: string;
  caption?: ReactNode;
  title: ReactNode;
  /** Muted line under the title ("Atleten voeg je daarna toe."). */
  meta?: ReactNode;
  formId: string;
  submitLabel: string;
  cancelLabel: string;
  pending?: boolean;
  status?: ReactNode;
  /** A text link or button left of the submit pill, from `md` only. */
  secondary?: ReactNode;
  /** Last in the sheet: the red action (delete) or a quiet link. */
  after?: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
  className?: string;
}) {
  const desktop = useIsDesktop();
  if (desktop) {
    return (
      <SidePanel
        label={label}
        caption={caption}
        title={title}
        meta={meta}
        className={cn("max-md:hidden", className)}
      >
        {children}
        <div data-panel-footer className="flex flex-wrap items-center justify-end gap-3">
          <StatusLine className="mr-auto">{status}</StatusLine>
          {secondary}
          <PrimaryButton form={formId} size="pill" disabled={pending}>
            {submitLabel}
          </PrimaryButton>
        </div>
        {after ? <div className="mt-auto flex flex-col">{after}</div> : null}
      </SidePanel>
    );
  }
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="h-[92dvh] max-h-[92dvh] overflow-hidden px-4 text-[15px] leading-5">
        <SheetBar
          cancelLabel={cancelLabel}
          title={title}
          submit={{ label: submitLabel, form: formId, disabled: pending }}
        />
        <div className="-mx-4 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pt-1 pb-1">
          {caption || meta ? (
            <div className="flex flex-col text-muted-foreground">
              {caption ? <p>{caption}</p> : null}
              {meta ? <p>{meta}</p> : null}
            </div>
          ) : null}
          {children}
          {status ? <StatusLine className="text-center">{status}</StatusLine> : null}
          {after ? <div className="flex flex-col">{after}</div> : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}
