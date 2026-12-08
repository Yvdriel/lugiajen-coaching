import { cn } from "@/lib/utils";

/** 36px ground tile with a play glyph: the leading mark of a video row. */
export function PlayTile({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-9 flex-none items-center justify-center rounded-[10px] bg-ground text-foreground",
        className,
      )}
    >
      <svg width="12" height="14" viewBox="0 0 12 14">
        <path
          d="M2 1.5v11l9-5.5z"
          fill="currentColor"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

/** Muted "add" line at the end of a list ("Video uploaden"): plus glyph, 52px on the phone. */
export const addRowClass =
  "flex min-h-[52px] w-full items-center gap-2 px-4 py-1.5 text-left text-[17px] leading-[22px] text-muted-foreground md:min-h-11 md:text-[15px] md:leading-5";
