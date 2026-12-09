import { cn } from "@/lib/utils";

type IconProps = { className?: string };

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function TodayIcon({ size = 18, className }: IconProps & { size?: 18 | 22 }) {
  return size === 22 ? (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden className={cn("flex-none", className)} {...stroke}>
      <rect x="3" y="4.5" width="16" height="14" rx="3" />
      <path d="M3 9h16M7.5 2.5v4M14.5 2.5v4" />
    </svg>
  ) : (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden className={cn("flex-none", className)} {...stroke}>
      <rect x="2" y="3.5" width="14" height="12.5" rx="3" />
      <path d="M2.5 7.5h13M6 1.5v3M12 1.5v3" />
    </svg>
  );
}

export function CompetitionsIcon({ size = 18, className }: IconProps & { size?: 18 | 22 }) {
  return size === 22 ? (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden className={cn("flex-none", className)} {...stroke}>
      <path d="M7 3.5h8v5a4 4 0 0 1-8 0zM7 5H4v1.5A3 3 0 0 0 7 9.5M15 5h3v1.5a3 3 0 0 1-3 3M11 12.5V16M7.5 18.5h7" />
    </svg>
  ) : (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden className={cn("flex-none", className)} {...stroke}>
      <path d="M4 16V2.5M4 3h9.5l-2 3.5 2 3.5H4" />
    </svg>
  );
}

export function AthletesIcon({ className }: IconProps) {
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden className={cn("flex-none", className)} {...stroke}>
      <circle cx="11" cy="7.5" r="3.5" />
      <path d="M4 19c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" />
    </svg>
  );
}
