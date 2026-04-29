import { cn } from "@/lib/utils";

export function CategoryDot({ color, size = 10, className }: { color: string; size?: number; className?: string }) {
  return (
    <span
      className={cn("inline-block rounded-full ring-1 ring-black/10 dark:ring-white/15 shrink-0", className)}
      style={{ background: color, width: size, height: size }}
      aria-hidden="true"
    />
  );
}
