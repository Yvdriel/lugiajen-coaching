import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The side sheet: a white radius-24 panel. From `lg` it is a sticky full-height
 * column on the right of the screen (scrolls inside); at `md` it follows the main
 * column; below `md` it folds inline, its content a white card (`phone="card"`,
 * default) or bare groups (`phone="plain"`). The head folds per `phoneTitle`:
 * `"title"` keeps caption and meta as muted lines around a 17/22 semibold title;
 * `"heading"` drops caption and meta and turns the title into a muted group heading.
 * Default: `"heading"` for a title alone, `"title"` once there is a caption or meta.
 * Use it for the thing being written on the page (notes, toelichting); pair it with
 * a `Dock` for the black button. For a selected row's detail use `DetailSheet`, for a
 * create form beside a list `CreateSheet`.
 *
 * From `lg` the sheet scrolls inside, so the row with its black button stays pinned
 * to the bottom while the rest scrolls: a `Dock`, or any row marked
 * `data-panel-footer` (rule in `globals.css`). The body must keep its content height
 * for that (no `min-h-0`), or the pinned row would scroll away with it.
 */
export function SidePanel({
  label,
  caption,
  title,
  meta,
  phone = "card",
  phoneTitle,
  children,
  className,
}: {
  /** Accessible name of the `<aside>`. */
  label: string;
  /** Muted line above the title (date, context). */
  caption?: ReactNode;
  /** 22/28 bold from `md`; on the phone see `phoneTitle`. */
  title?: ReactNode;
  /** Muted line under the title (badges, kind). */
  meta?: ReactNode;
  phone?: "card" | "plain";
  phoneTitle?: "title" | "heading";
  children: ReactNode;
  className?: string;
}) {
  const heading = (phoneTitle ?? (caption || meta ? "title" : "heading")) === "heading";
  const line = cn(
    "text-[13px] leading-[18px] text-muted-foreground md:text-[15px] md:leading-5",
    heading && "max-md:hidden",
  );
  return (
    <aside
      aria-label={label}
      data-panel
      className={cn(
        "flex min-w-0 flex-col gap-1.5 px-4 pb-6",
        "md:mx-4 md:mb-4 md:gap-5 md:rounded-3xl md:bg-card md:px-5 md:py-6",
        "lg:sticky lg:top-4 lg:my-4 lg:ml-0 lg:h-[calc(100dvh-2rem)] lg:w-[340px] lg:flex-none lg:overflow-y-auto xl:w-[360px]",
        className,
      )}
    >
      {caption || title || meta ? (
        <div className="flex flex-col px-4 md:px-0">
          {caption ? <p className={line}>{caption}</p> : null}
          {title ? (
            <h2
              className={cn(
                heading
                  ? "text-[13px] leading-[18px] font-normal text-muted-foreground"
                  : "text-[17px] leading-[22px] font-semibold text-foreground",
                "md:text-[22px] md:leading-7 md:font-bold md:tracking-[-0.01em] md:text-foreground",
              )}
            >
              {title}
            </h2>
          ) : null}
          {meta ? <p className={line}>{meta}</p> : null}
        </div>
      ) : null}
      <div
        className={cn(
          "flex flex-1 flex-col gap-5",
          phone === "card" && "max-md:rounded-[14px] max-md:bg-card max-md:px-4 max-md:py-3.5",
        )}
      >
        {children}
      </div>
    </aside>
  );
}

/**
 * For a `ScreenMain` on a screen without a side sheet: keeps the room a `SidePanel`
 * takes from `lg` (its width plus its 16px margin), so the column and the header
 * pills sit where they sit on the screens that do have one.
 */
export const SHEET_ROOM = "lg:mr-[356px] xl:mr-[376px]";

/** A box inside a sheet: ground fill, radius 12 (status line, quoted note, plan tiles). */
export function PanelBox({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("rounded-xl bg-ground px-3 py-2.5", className)}>{children}</div>;
}
