import type { ComponentProps, ReactNode } from "react";
import { FOCUS } from "@/components/ui/focus";
import { groupClass, type Tone } from "@/components/ui/grouped-list";
import { cn } from "@/lib/utils";

/**
 * Borderless field: ground fill on white (`tone="ground"`, default) or white on
 * ground (`tone="surface"`), radius 12, 44px tall, 17px text on the phone and 15px from `md`.
 */
export function fieldClass(tone: Tone = "ground", className?: string) {
  return cn(
    "w-full min-w-0 rounded-xl border-0 px-3 text-[17px] leading-[22px] text-foreground placeholder:text-muted-foreground disabled:opacity-50 md:text-[15px] md:leading-5",
    "aria-invalid:shadow-[inset_0_0_0_1.5px_var(--destructive)]",
    tone === "ground" ? "bg-ground" : "bg-card",
    FOCUS,
    className,
  );
}

type FieldTone = { tone?: Tone };

export function FieldInput({ tone, className, ...props }: ComponentProps<"input"> & FieldTone) {
  return <input className={fieldClass(tone, cn("h-11", className))} {...props} />;
}

export function FieldTextarea({
  tone,
  className,
  rows = 3,
  ...props
}: ComponentProps<"textarea"> & FieldTone) {
  return (
    <textarea
      rows={rows}
      className={fieldClass(tone, cn("block resize-none py-3", className))}
      {...props}
    />
  );
}

export function FieldSelect({ tone, className, ...props }: ComponentProps<"select"> & FieldTone) {
  return <select className={fieldClass(tone, cn("h-11", className))} {...props} />;
}

/** A white group of form rows with hairlines between them. */
export function Fields({
  tone,
  children,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={groupClass(tone, cn("divide-y divide-hairline", className))}>{children}</div>
  );
}

/** Red error line. Give it an `id` and point the control's `aria-describedby` at it. */
export function ErrorLine({
  children,
  id,
  alert,
  className,
}: {
  children: ReactNode;
  id?: string;
  /** Announce at once (a form-level error after submit). */
  alert?: boolean;
  className?: string;
}) {
  if (!children) return null;
  return (
    <p
      id={id}
      role={alert ? "alert" : undefined}
      className={cn("text-[15px] leading-5 text-destructive", className)}
    >
      {children}
    </p>
  );
}

/** Muted status line for "Bewaard" and counts; announced politely. */
export function StatusLine({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <p role="status" className={cn("min-h-5 text-[15px] leading-5 text-muted-foreground tabular-nums", className)}>
      {children}
    </p>
  );
}

type RowLabel = {
  label: ReactNode;
  /** `for` of the label. Leave out and pass `labelId` when the control is a group (stepper, segmented). */
  htmlFor?: string;
  labelId?: string;
  /** Muted 13px line under the label. */
  hint?: ReactNode;
  error?: ReactNode;
  errorId?: string;
  children: ReactNode;
  className?: string;
};

type FieldRowProps = RowLabel & {
  /**
   * `field` (default): an input from 120 up to 220px that stays on the label's line
   * (a long label wraps its own text instead). `auto` sizes to the control (stepper,
   * segmented) and moves it under the label when the two do not fit.
   */
  control?: "field" | "auto";
};

function RowLabelText({
  label,
  htmlFor,
  labelId,
  className,
}: Pick<RowLabel, "label" | "htmlFor" | "labelId"> & { className?: string }) {
  return htmlFor ? (
    <label htmlFor={htmlFor} id={labelId} className={className}>
      {label}
    </label>
  ) : (
    <span id={labelId} className={className}>
      {label}
    </span>
  );
}

/** One field per row: label left, control right (an input up to 220px, a stepper, a segmented choice). */
export function FieldRow({
  label,
  htmlFor,
  labelId,
  hint,
  error,
  errorId,
  control = "field",
  children,
  className,
}: FieldRowProps) {
  return (
    <div className={cn("flex min-h-[60px] flex-col justify-center gap-2 px-4 py-2", className)}>
      <div
        className={cn(
          "flex items-center justify-between gap-x-3 gap-y-2",
          control === "field" ? "flex-nowrap" : "flex-wrap",
        )}
      >
        <div className="flex min-w-0 flex-col">
          <RowLabelText
            label={label}
            htmlFor={htmlFor}
            labelId={labelId}
            className="text-[17px] leading-[22px] md:text-[15px] md:leading-5"
          />
          {hint ? <span className="text-[13px] leading-[18px] text-muted-foreground">{hint}</span> : null}
        </div>
        <div
          className={cn(
            "flex justify-end",
            control === "field" ? "max-w-[220px] min-w-[7.5rem] flex-[1_1_0]" : "max-w-full min-w-0 flex-none",
          )}
        >
          {children}
        </div>
      </div>
      {error ? <ErrorLine id={errorId}>{error}</ErrorLine> : null}
    </div>
  );
}

/** Long text: the label (weight 600) above a full-width textarea or other wide control. */
export function LongTextRow({
  label,
  htmlFor,
  labelId,
  hint,
  error,
  errorId,
  children,
  className,
}: RowLabel) {
  return (
    <div className={cn("flex flex-col gap-2 px-4 py-3.5", className)}>
      <RowLabelText
        label={label}
        htmlFor={htmlFor}
        labelId={labelId}
        className="text-[17px] leading-[22px] font-semibold md:text-[15px] md:leading-5"
      />
      {hint ? <span className="-mt-1.5 text-[13px] leading-[18px] text-muted-foreground">{hint}</span> : null}
      {children}
      {error ? <ErrorLine id={errorId}>{error}</ErrorLine> : null}
    </div>
  );
}
