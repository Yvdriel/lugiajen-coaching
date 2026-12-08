"use client";

import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { TextButton } from "@/components/ui/actions";
import { FOCUS } from "@/components/ui/focus";
import { Chevron } from "@/components/ui/marks";
import { cn } from "@/lib/utils";

/**
 * Long text clamped to a few lines (4 on the phone, 6 from `md`), with a
 * "Toon alles" / "Toon minder" toggle that only appears when the text is longer.
 */
export function ClampedText({
  text,
  moreLabel,
  lessLabel,
}: {
  text: string;
  moreLabel: string;
  lessLabel: string;
}) {
  const id = useId();
  const ref = useRef<HTMLSpanElement>(null);
  const [open, setOpen] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || open) return;
    const measure = () => setOverflows(el.scrollHeight > el.clientHeight + 1);
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    measure();
    return () => observer.disconnect();
  }, [open]);

  return (
    <>
      <span
        id={id}
        ref={ref}
        className={cn(
          "whitespace-pre-wrap",
          !open && "line-clamp-4 md:line-clamp-6",
        )}
      >
        {text}
      </span>
      {overflows || open ? (
        <TextButton
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((o) => !o)}
          className="self-start md:mt-1"
        >
          {open ? lessLabel : moreLabel}
        </TextButton>
      ) : null}
    </>
  );
}

/**
 * The first entries of a list, then a closing row that reveals the rest in place
 * ("Alle 20 inzichten"); open, the row moves to the end and reads `lessLabel`.
 * `head` and `rest` are the `<li>` entries; the list itself is the caller's `ul` class.
 */
export function MoreList({
  head,
  rest,
  hasRest,
  moreLabel,
  lessLabel,
  label,
  className,
  rowClassName,
}: {
  head: ReactNode;
  rest: ReactNode;
  /** Whether there are entries in `rest`. */
  hasRest: boolean;
  moreLabel: string;
  lessLabel: string;
  label?: string;
  className?: string;
  rowClassName?: string;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  return (
    <ul id={id} aria-label={label} className={className}>
      {head}
      {open ? rest : null}
      {hasRest ? (
        <li className={cn("border-t border-hairline", rowClassName)}>
          <button
            ref={button}
            type="button"
            aria-expanded={open}
            aria-controls={id}
            onClick={() => {
              setOpen(!open);
              // Closing a long list: keep the row (now under the first entries) in view.
              if (open)
                requestAnimationFrame(() =>
                  button.current?.scrollIntoView({ block: "nearest" }),
                );
            }}
            className={cn(
              "flex min-h-11 w-full items-center justify-between gap-3 text-left text-[17px] leading-[22px] md:text-[15px] md:leading-5",
              FOCUS,
            )}
          >
            <span>{open ? lessLabel : moreLabel}</span>
            <Chevron
              className={cn(
                "transition-transform",
                open ? "-rotate-90" : "rotate-90",
              )}
            />
          </button>
        </li>
      ) : null}
    </ul>
  );
}
