import { cn } from "@/lib/utils";

const styles: Record<number, string> = {
  1: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30",
  2: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  3: "bg-muted text-muted-foreground border-border",
};
const labels: Record<number, string> = { 1: "High", 2: "Medium", 3: "Low" };

export function PriorityChip({ priority, className }: { priority: number; className?: string }) {
  const p = Math.max(1, Math.min(3, priority));
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium",
        styles[p], className
      )}
      data-testid={`priority-chip-${p}`}
    >
      {labels[p]}
    </span>
  );
}
