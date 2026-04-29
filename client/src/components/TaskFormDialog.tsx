import { useEffect, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";
import { useCategories, useProjects, useCreateTask, useUpdateTask, useSettings } from "@/lib/api";
import { CategoryDot } from "./CategoryDot";
import { Minus, Plus, Flame, BookOpen, MessageSquare, FileText, Activity } from "lucide-react";
import type { Task } from "@/lib/types";
import { useToast } from "@/hooks/use-toast";

const formSchema = z.object({
  title: z.string().min(1, "Title is required"),
  notes: z.string().optional(),
  projectId: z.string().optional(),
  priority: z.coerce.number().min(1).max(3),
  pomodoros: z.coerce.number().min(1).max(8),
  energyLevel: z.enum(["deep", "review", "comms", "admin", "physical"]),
  dueDate: z.string().optional(),
  pushToOutlook: z.boolean(),
});
type FormValues = z.infer<typeof formSchema>;

const ENERGY = [
  { v: "deep", label: "Deep work", subtitle: "9:00 – 1:30", icon: Flame },
  { v: "review", label: "Review", subtitle: "1:30 – 3:30", icon: BookOpen },
  { v: "comms", label: "Communications", subtitle: "3:30 – 5:30", icon: MessageSquare },
  { v: "admin", label: "Admin", subtitle: "5:30 – 6:00", icon: FileText },
  { v: "physical", label: "Physical", subtitle: "outside work", icon: Activity },
] as const;

export function TaskFormDialog({
  open, onOpenChange, task, defaultProjectId,
}: {
  open: boolean; onOpenChange: (v: boolean) => void;
  task?: Task; defaultProjectId?: number;
}) {
  const { data: categories = [] } = useCategories();
  const { data: projects = [] } = useProjects();
  const { data: settings } = useSettings();
  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const { toast } = useToast();

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      title: task?.title ?? "",
      notes: task?.notes ?? "",
      projectId: task?.projectId ? String(task.projectId) : (defaultProjectId ? String(defaultProjectId) : "none"),
      priority: task?.priority ?? 3,
      pomodoros: task?.pomodoros ?? 1,
      energyLevel: (task?.energyLevel as any) ?? "deep",
      dueDate: task?.dueDate ?? "",
      pushToOutlook: task?.pushToOutlook ?? true,
    },
  });

  useEffect(() => {
    if (open) {
      form.reset({
        title: task?.title ?? "",
        notes: task?.notes ?? "",
        projectId: task?.projectId ? String(task.projectId) : (defaultProjectId ? String(defaultProjectId) : "none"),
        priority: task?.priority ?? 3,
        pomodoros: task?.pomodoros ?? 1,
        energyLevel: (task?.energyLevel as any) ?? "deep",
        dueDate: task?.dueDate ?? "",
        pushToOutlook: task?.pushToOutlook ?? true,
      });
    }
  }, [open, task, defaultProjectId]);

  const pomodoros = form.watch("pomodoros");
  const focusMin = settings?.pomodoroFocusMinutes ?? 25;
  const breakMin = settings?.pomodoroShortBreak ?? 5;
  const totalMin = pomodoros * focusMin + Math.max(0, pomodoros - 1) * breakMin;

  const onSubmit = async (values: FormValues) => {
    const payload: Partial<Task> = {
      title: values.title,
      notes: values.notes ?? "",
      projectId: values.projectId && values.projectId !== "none" ? Number(values.projectId) : null,
      priority: values.priority,
      pomodoros: values.pomodoros,
      energyLevel: values.energyLevel,
      dueDate: values.dueDate || null,
      pushToOutlook: values.pushToOutlook,
    };
    try {
      if (task) {
        await updateTask.mutateAsync({ id: task.id, data: payload });
        toast({ title: "Task updated" });
      } else {
        await createTask.mutateAsync(payload);
        toast({ title: "Task added", description: values.title });
      }
      onOpenChange(false);
    } catch (e: any) {
      toast({ title: "Error saving task", description: String(e.message || e), variant: "destructive" });
    }
  };

  const projectsByCat = (catId: number) => projects.filter(p => p.categoryId === catId && p.status === "active");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg" data-testid="dialog-task-form">
        <DialogHeader>
          <DialogTitle>{task ? "Edit task" : "New task"}</DialogTitle>
          <DialogDescription>
            Pomodoro-based estimates. {pomodoros} × {focusMin}min focus + {pomodoros - 1} break{pomodoros > 2 ? "s" : ""} ≈{" "}
            <span className="tabular-nums font-medium">{totalMin}min</span>
          </DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <FormField name="title" control={form.control} render={({ field }) => (
              <FormItem>
                <FormLabel>Title</FormLabel>
                <FormControl>
                  <Input data-testid="input-task-title" autoFocus placeholder="e.g. Draft motion to dismiss — Smith" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField name="projectId" control={form.control} render={({ field }) => (
              <FormItem>
                <FormLabel>Project</FormLabel>
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger data-testid="select-task-project">
                      <SelectValue placeholder="Standalone task (no project)" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="none">— Standalone task —</SelectItem>
                    {categories.map(cat => (
                      <div key={cat.id}>
                        <div className="px-2 py-1 text-[11px] uppercase tracking-wide text-muted-foreground flex items-center gap-2">
                          <CategoryDot color={cat.color} size={8} /> {cat.name}
                        </div>
                        {projectsByCat(cat.id).map(p => (
                          <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>
                        ))}
                      </div>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )} />
            <div className="grid grid-cols-2 gap-3">
              <FormField name="priority" control={form.control} render={({ field }) => (
                <FormItem>
                  <FormLabel>Priority</FormLabel>
                  <Select onValueChange={(v) => field.onChange(Number(v))} value={String(field.value)}>
                    <FormControl>
                      <SelectTrigger data-testid="select-task-priority"><SelectValue /></SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="1">1 — High</SelectItem>
                      <SelectItem value="2">2 — Medium</SelectItem>
                      <SelectItem value="3">3 — Low</SelectItem>
                    </SelectContent>
                  </Select>
                </FormItem>
              )} />
              <FormField name="energyLevel" control={form.control} render={({ field }) => (
                <FormItem>
                  <FormLabel>Energy</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger data-testid="select-task-energy"><SelectValue /></SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {ENERGY.map(e => (
                        <SelectItem key={e.v} value={e.v}>
                          <span className="inline-flex items-center gap-2">
                            <e.icon className="size-3.5" />
                            <span>{e.label}</span>
                            <span className="text-xs text-muted-foreground">({e.subtitle})</span>
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormItem>
              )} />
            </div>

            <FormField name="pomodoros" control={form.control} render={({ field }) => (
              <FormItem>
                <FormLabel className="flex items-center justify-between">
                  <span>Pomodoros</span>
                  <span className="text-xs text-muted-foreground tabular-nums">≈ {totalMin}min</span>
                </FormLabel>
                <div className="flex items-center gap-2">
                  <Button type="button" size="icon" variant="outline"
                    data-testid="button-pomodoro-decrement"
                    onClick={() => field.onChange(Math.max(1, Number(field.value) - 1))}>
                    <Minus className="size-4" />
                  </Button>
                  <div className="flex-1 flex items-center gap-1.5 justify-center">
                    {Array.from({ length: 8 }).map((_, i) => (
                      <button
                        type="button"
                        key={i}
                        data-testid={`pomodoro-pip-${i}`}
                        onClick={() => field.onChange(i + 1)}
                        className={`size-6 rounded-full border transition-colors ${i < Number(field.value) ? "bg-accent border-accent-border" : "bg-muted border-border"}`}
                        aria-label={`${i + 1} pomodoros`}
                      />
                    ))}
                  </div>
                  <Button type="button" size="icon" variant="outline"
                    data-testid="button-pomodoro-increment"
                    onClick={() => field.onChange(Math.min(8, Number(field.value) + 1))}>
                    <Plus className="size-4" />
                  </Button>
                </div>
              </FormItem>
            )} />

            <FormField name="dueDate" control={form.control} render={({ field }) => (
              <FormItem>
                <FormLabel>Due date</FormLabel>
                <FormControl>
                  <Input type="date" data-testid="input-task-due-date" {...field} />
                </FormControl>
              </FormItem>
            )} />

            <FormField name="notes" control={form.control} render={({ field }) => (
              <FormItem>
                <FormLabel>Notes</FormLabel>
                <FormControl>
                  <Textarea data-testid="input-task-notes" rows={3} placeholder="Optional context…" {...field} />
                </FormControl>
              </FormItem>
            )} />

            <FormField name="pushToOutlook" control={form.control} render={({ field }) => (
              <FormItem className="flex items-center gap-3 rounded-md border border-border p-3 bg-muted/40">
                <input
                  type="checkbox"
                  data-testid="checkbox-push-outlook"
                  checked={field.value}
                  onChange={(e) => field.onChange(e.target.checked)}
                  className="size-4 accent-primary"
                />
                <div className="flex-1">
                  <Label className="cursor-pointer">Push to Outlook when scheduled</Label>
                  <p className="text-xs text-muted-foreground">
                    Creates an Outlook event "[Compass] {form.watch("title") || "task"}" with all pomodoros.
                  </p>
                </div>
              </FormItem>
            )} />

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)} data-testid="button-task-cancel">
                Cancel
              </Button>
              <Button type="submit" data-testid="button-task-save" disabled={form.formState.isSubmitting}>
                {task ? "Save changes" : "Add task"}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
