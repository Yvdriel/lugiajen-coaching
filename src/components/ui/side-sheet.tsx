"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { primaryClass } from "@/components/ui/actions";
import { FOCUS } from "@/components/ui/focus";
import { SidePanel } from "@/components/ui/panel";
import { Sheet, SheetClose, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { DESKTOP_QUERY, useIsDesktop } from "@/components/ui/use-desktop";
import { cn } from "@/lib/utils";

/**
 * Bar at the top of a phone bottom sheet: cancel left, title centred, and on the
 * right either a text "Klaar" that closes (`doneLabel`) or a black submit pill for
 * the form with id `submit.form`.
 */
export function SheetBar({
  cancelLabel,
  title,
  doneLabel,
  onDone,
  submit,
}: {
  cancelLabel: string;
  title: ReactNode;
  doneLabel?: string;
  onDone?: () => void;
  submit?: { label: string; form: string; disabled?: boolean };
}) {
  return (
    <div className="grid h-11 flex-none grid-cols-[minmax(max-content,1fr)_minmax(0,auto)_minmax(max-content,1fr)] items-center gap-1.5">
      <SheetClose className={cn("h-11 min-w-11 justify-self-start text-left text-[17px] whitespace-nowrap", FOCUS)}>
        {cancelLabel}
      </SheetClose>
      <SheetTitle className="truncate text-[17px] font-semibold">{title}</SheetTitle>
      {submit ? (
        <button
          type="submit"
          form={submit.form}
          disabled={submit.disabled}
          className={cn("flex h-11 min-w-11 items-center justify-end justify-self-end disabled:opacity-50", FOCUS)}
        >
          <span className="flex h-9 items-center rounded-full bg-primary px-3.5 text-[17px] font-semibold text-primary-foreground">
            {submit.label}
          </span>
        </button>
      ) : doneLabel ? (
        <SheetClose
          onClick={onDone}
          className={cn("h-11 min-w-11 justify-self-end text-right text-[17px] font-semibold whitespace-nowrap", FOCUS)}
        >
          {doneLabel}
        </SheetClose>
      ) : (
        <span />
      )}
    </div>
  );
}

function SheetHeading({
  caption,
  title,
  meta,
}: {
  caption?: ReactNode;
  title?: ReactNode;
  meta?: ReactNode;
}) {
  if (!caption && !title && !meta) return null;
  return (
    <div className="flex flex-none flex-col">
      {caption ? <p className="text-muted-foreground">{caption}</p> : null}
      {title ? (
        <h3 className="text-[22px] leading-7 font-bold tracking-[-0.01em]">{title}</h3>
      ) : null}
      {meta ? <p className="text-muted-foreground">{meta}</p> : null}
    </div>
  );
}

const PHONE_SHEET = "overflow-hidden px-4 text-[15px] leading-5";
const PHONE_SCROLL = "-mx-4 flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pt-1 pb-1";

/**
 * Detail of the selected row. From `md`: the side panel showing `children`.
 * Below `md`: a bottom sheet, opened by the page (`open`) when a row is tapped,
 * with `cancelLabel` left and `doneLabel` right. Put the sheet's black button
 * (`PrimaryButton`, full width on the phone) and its red `DestructiveButton` in `children`.
 */
export function DetailSheet({
  label,
  caption,
  title,
  meta,
  barTitle,
  cancelLabel,
  doneLabel,
  onDone,
  open,
  onOpenChange,
  children,
  className,
}: {
  label: string;
  caption?: ReactNode;
  title?: ReactNode;
  meta?: ReactNode;
  /** Short title in the phone sheet bar ("Training"). */
  barTitle: ReactNode;
  cancelLabel: string;
  doneLabel?: string;
  onDone?: () => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
  className?: string;
}) {
  const desktop = useIsDesktop();
  if (desktop) {
    return (
      <SidePanel label={label} caption={caption} title={title} meta={meta} className={cn("max-md:hidden", className)}>
        {children}
      </SidePanel>
    );
  }
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className={cn(PHONE_SHEET, "max-h-[92dvh]")}>
        <SheetBar cancelLabel={cancelLabel} title={barTitle} doneLabel={doneLabel} onDone={onDone} />
        <div className={PHONE_SCROLL}>
          <SheetHeading caption={caption} title={title} meta={meta} />
          {children}
        </div>
      </SheetContent>
    </Sheet>
  );
}

/**
 * A create form beside a list. From `md`: the side panel with the form and the black
 * submit pill at the bottom. Below `md`: a tall bottom sheet with `cancelLabel` left and
 * the black submit right, opened by a header pill (`PillButton className="md:hidden"`).
 * `children` is the `<form id={formId}>` without its own submit button.
 */
export function CreateSheet({
  label,
  caption,
  title,
  formId,
  submitLabel,
  cancelLabel,
  pending,
  open,
  onOpenChange,
  children,
  className,
}: {
  label: string;
  caption?: ReactNode;
  title: ReactNode;
  formId: string;
  submitLabel: string;
  cancelLabel: string;
  pending?: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
  className?: string;
}) {
  const desktop = useIsDesktop();
  if (desktop) {
    return (
      <SidePanel label={label} caption={caption} title={title} className={cn("max-md:hidden", className)}>
        {children}
        <div data-panel-footer className="mt-auto flex justify-end">
          <button type="submit" form={formId} disabled={pending} className={primaryClass("pill")}>
            {submitLabel}
          </button>
        </div>
      </SidePanel>
    );
  }
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className={cn(PHONE_SHEET, "h-[92dvh] max-h-[92dvh]")}>
        <SheetBar
          cancelLabel={cancelLabel}
          title={title}
          submit={{ label: submitLabel, form: formId, disabled: pending }}
        />
        <div className={PHONE_SCROLL}>
          {caption ? <p className="text-muted-foreground">{caption}</p> : null}
          {children}
        </div>
      </SheetContent>
    </Sheet>
  );
}

/**
 * Where the page's black button lives. Below `md` it is fixed to the bottom of the
 * screen (above the tab bar, white with a hairline on top) and reserves its height
 * through `--dock-h`; from `md` it is an inline row inside the side panel, right-aligned.
 * Children in order: optional `DockNote`, optional secondary `TextButton`, the `PrimaryButton`.
 */
export function Dock({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const query = window.matchMedia(DESKTOP_QUERY);
    const sync = () =>
      root.style.setProperty("--dock-h", query.matches ? "0px" : `${el.offsetHeight}px`);
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    query.addEventListener("change", sync);
    sync();
    return () => {
      observer.disconnect();
      query.removeEventListener("change", sync);
      root.style.removeProperty("--dock-h");
    };
  }, []);
  return (
    <div
      ref={ref}
      data-dock
      className={cn(
        "fixed inset-x-0 bottom-(--tab-bar-h) z-30 flex flex-col gap-1 border-t border-hairline bg-card px-4 pt-3 pb-[calc(0.75rem+var(--dock-safe))]",
        "md:static md:z-auto md:flex-row md:flex-wrap md:items-center md:justify-end md:gap-3 md:border-0 md:bg-transparent md:p-0",
        "print:hidden",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** Muted status or count line in a `Dock` ("Bewaard", "4 van 9 ingevuld"). */
export function DockNote({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <p
      role="status"
      className={cn(
        "text-center text-[13px] leading-[18px] text-muted-foreground tabular-nums md:mr-auto md:text-left md:text-[15px] md:leading-5",
        className,
      )}
    >
      {children}
    </p>
  );
}
