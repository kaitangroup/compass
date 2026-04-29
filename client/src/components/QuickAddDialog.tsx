import { TaskFormDialog } from "./TaskFormDialog";

export function QuickAddDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  return <TaskFormDialog open={open} onOpenChange={onOpenChange} />;
}
