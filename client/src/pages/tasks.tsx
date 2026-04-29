import { useEffect, useMemo, useRef, useState } from "react";
import { useCategories, useProjects, useTasks, useUpdateTask, useDeleteTask, useViewState, useUpdateViewState } from "@/lib/api";
import { categoryById } from "@/lib/colors";
import { CategoryDot } from "@/components/CategoryDot";
import { PriorityChip } from "@/components/PriorityChip";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from "@/components/ui/select";
import { Search, Plus, Trash2, Pencil, X, CalendarRange, Check } from "lucide-react";
import { TaskFormDialog } from "@/components/TaskFormDialog";
import { useToast } from "@/hooks/use-toast";
import { fmtShortDate, fmtTime, relativeDay, priorityLabel } from "@/lib/format";
import type { Task } from "@/lib/types";

const STATUS_LABEL: Record<string, string> = {
  todo: "Todo", scheduled: "Scheduled", in_progress: "In progress",
  done: "Done", skipped: "Skipped", snoozed: "Snoozed",
};

export default function TasksPage() {
  const { data: tasks = [] } = useTasks();
  const { data: projects = [] } = useProjects();
  const { data: categories = [] } = useCategories();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const { toast } = useToast();
  const { data: viewState } = useViewState();
  const updateViewState = useUpdateViewState();

  const filters = viewState?.tasksFilters ?? {};
  const search = filters.search ?? "";
  const statusFilter = filters.status ?? "open";
  const categoryFilter = filters.category ?? "all";
  const projectFilter = filters.project ?? "all";
  const priorityFilter = filters.priority ?? "all";

  // Debounced persistence (avoid hammering API on every keystroke)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  function patchFilters(next: Partial<typeof filters>) {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    const merged = { ...filters, ...next };
    debounceRef.current = setTimeout(() => {
      updateViewState.mutate({ tasksFilters: merged });
    }, 250);
  }
  // Immediate optimistic write for select changes (no debounce)
  function writeFilters(next: Partial<typeof filters>) {
    const merged = { ...filters, ...next };
    updateViewState.mutate({ tasksFilters: merged });
  }
  const setSearch = (v: string) => patchFilters({ search: v });
  const setStatusFilter = (v: string) => writeFilters({ status: v });
  const setCategoryFilter = (v: string) => writeFilters({ category: v });
  const setProjectFilter = (v: string) => writeFilters({ project: v });
  const setPriorityFilter = (v: string) => writeFilters({ priority: v });

  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [adding, setAdding] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());

  const projectsById = useMemo(() => new Map(projects.map(p => [p.id, p])), [projects]);

  const filtered = useMemo(() => {
    return tasks
      .filter(t => {
        if (search && !t.title.toLowerCase().includes(search.toLowerCase())) return false;
        if (statusFilter === "open" && (t.status === "done" || t.status === "skipped")) return false;
        if (statusFilter !== "open" && statusFilter !== "all" && t.status !== statusFilter) return false;
        if (categoryFilter !== "all") {
          const proj = t.projectId ? projectsById.get(t.projectId) : undefined;
          if (!proj || proj.categoryId !== Number(categoryFilter)) return false;
        }
        if (projectFilter !== "all" && String(t.projectId) !== projectFilter) return false;
        if (priorityFilter !== "all" && String(t.priority) !== priorityFilter) return false;
        return true;
      })
      .sort((a, b) => {
        const aSched = a.scheduledStart ? 0 : 1;
        const bSched = b.scheduledStart ? 0 : 1;
        if (aSched !== bSched) return aSched - bSched;
        if (a.scheduledStart && b.scheduledStart) return a.scheduledStart < b.scheduledStart ? -1 : 1;
        if (a.priority !== b.priority) return a.priority - b.priority;
        if (a.dueDate && b.dueDate) return a.dueDate < b.dueDate ? -1 : 1;
        if (a.dueDate) return -1; if (b.dueDate) return 1;
        return a.title.localeCompare(b.title);
      });
  }, [tasks, search, statusFilter, categoryFilter, projectFilter, priorityFilter, projectsById]);

  function toggleSel(id: number) {
    setSelected(s => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }
  function bulkComplete() {
    selected.forEach(id => updateTask.mutate({ id, data: { status: "done", completedAt: new Date().toISOString() } }));
    toast({ title: `${selected.size} tasks completed` });
    setSelected(new Set());
  }
  function bulkDelete() {
    if (!confirm(`Delete ${selected.size} task${selected.size === 1 ? "" : "s"}?`)) return;
    selected.forEach(id => deleteTask.mutate(id));
    toast({ title: "Tasks deleted" });
    setSelected(new Set());
  }
  function clearFilters() {
    updateViewState.mutate({ tasksFilters: { search: "", status: "open", category: "all", project: "all", priority: "all" } });
  }

  const hasFilters = search || statusFilter !== "open" || categoryFilter !== "all" || projectFilter !== "all" || priorityFilter !== "all";

  return (
    <div className="px-4 md:px-8 py-6 md:py-8 max-w-[1400px] mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
        <div>
          <div className="text-xs uppercase tracking-[0.14em] text-muted-foreground mb-1">All work</div>
          <h1 className="text-xl font-semibold tracking-tight">Tasks</h1>
        </div>
        <Button size="sm" onClick={() => setAdding(true)} data-testid="button-add-task">
          <Plus className="size-4 mr-1" /> New task
        </Button>
      </div>

      {/* Filter bar */}
      <Card className="p-3 mb-4">
        <div className="flex flex-wrap gap-2 items-center">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
            <Input className="pl-8" placeholder="Search tasks…" value={search} onChange={(e) => setSearch(e.target.value)} data-testid="input-search" />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[130px]" data-testid="filter-status"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="open">Open</SelectItem>
              <SelectItem value="todo">Todo</SelectItem>
              <SelectItem value="scheduled">Scheduled</SelectItem>
              <SelectItem value="in_progress">In progress</SelectItem>
              <SelectItem value="done">Done</SelectItem>
              <SelectItem value="skipped">Skipped</SelectItem>
              <SelectItem value="all">All</SelectItem>
            </SelectContent>
          </Select>
          <Select value={categoryFilter} onValueChange={setCategoryFilter}>
            <SelectTrigger className="w-[170px]" data-testid="filter-category"><SelectValue placeholder="Category" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All categories</SelectItem>
              {categories.map(c => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={projectFilter} onValueChange={setProjectFilter}>
            <SelectTrigger className="w-[170px]" data-testid="filter-project"><SelectValue placeholder="Project" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All projects</SelectItem>
              {projects.map(p => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={priorityFilter} onValueChange={setPriorityFilter}>
            <SelectTrigger className="w-[120px]" data-testid="filter-priority"><SelectValue placeholder="Priority" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All priority</SelectItem>
              <SelectItem value="1">High</SelectItem>
              <SelectItem value="2">Medium</SelectItem>
              <SelectItem value="3">Low</SelectItem>
            </SelectContent>
          </Select>
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters} data-testid="button-clear-filters">
              <X className="size-3.5 mr-1" /> Clear
            </Button>
          )}
        </div>
      </Card>

      {/* Bulk action bar */}
      {selected.size > 0 && (
        <Card className="p-2 px-3 mb-3 flex items-center gap-2 anim-slide-up bg-accent/20">
          <span className="text-sm font-medium">{selected.size} selected</span>
          <Button size="sm" variant="outline" onClick={bulkComplete} data-testid="button-bulk-complete">
            <Check className="size-3.5 mr-1" /> Complete
          </Button>
          <Button size="sm" variant="outline" onClick={bulkDelete} data-testid="button-bulk-delete">
            <Trash2 className="size-3.5 mr-1" /> Delete
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Cancel</Button>
        </Card>
      )}

      {/* Task table */}
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-[11px] uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="w-8 p-3"></th>
                <th className="text-left p-3">Title</th>
                <th className="text-left p-3 hidden md:table-cell">Project</th>
                <th className="text-left p-3 hidden sm:table-cell">Priority</th>
                <th className="text-left p-3 hidden lg:table-cell">🍅</th>
                <th className="text-left p-3 hidden lg:table-cell">Energy</th>
                <th className="text-left p-3 hidden md:table-cell">Status</th>
                <th className="text-left p-3 hidden md:table-cell">When</th>
                <th className="w-8 p-3"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 && (
                <tr><td colSpan={9} className="p-12 text-center text-muted-foreground italic">No tasks match these filters.</td></tr>
              )}
              {filtered.map(t => {
                const proj = t.projectId ? projectsById.get(t.projectId) : undefined;
                const cat = proj ? categoryById(categories, proj.categoryId) : null;
                const isDone = t.status === "done";
                return (
                  <tr key={t.id}
                    className={`border-t border-border hover:bg-muted/30 transition-colors ${selected.has(t.id) ? "bg-accent/15" : ""}`}
                    data-testid={`row-task-${t.id}`}
                  >
                    <td className="p-3 align-middle">
                      <Checkbox checked={selected.has(t.id)} onCheckedChange={() => toggleSel(t.id)} data-testid={`checkbox-task-${t.id}`} />
                    </td>
                    <td className="p-3 align-middle">
                      <div className="flex items-center gap-2 min-w-0">
                        {cat && <span className="size-2 rounded-full shrink-0" style={{ background: cat.color }} />}
                        <button
                          className={`text-left truncate hover:underline ${isDone ? "line-through text-muted-foreground" : ""}`}
                          onClick={() => setEditingTask(t)}
                          data-testid={`button-edit-task-${t.id}`}
                        >
                          {t.title}
                        </button>
                      </div>
                    </td>
                    <td className="p-3 align-middle hidden md:table-cell">
                      {proj ? (
                        <span className="text-xs text-muted-foreground truncate inline-block max-w-[180px]">{proj.name}</span>
                      ) : <span className="text-xs text-muted-foreground italic">—</span>}
                    </td>
                    <td className="p-3 align-middle hidden sm:table-cell"><PriorityChip priority={t.priority} /></td>
                    <td className="p-3 align-middle hidden lg:table-cell tabular-nums text-xs">{t.pomodoros}</td>
                    <td className="p-3 align-middle hidden lg:table-cell text-xs capitalize">{t.energyLevel}</td>
                    <td className="p-3 align-middle hidden md:table-cell">
                      <Badge variant="outline" className="text-[10px]">{STATUS_LABEL[t.status]}</Badge>
                    </td>
                    <td className="p-3 align-middle hidden md:table-cell text-xs text-muted-foreground tabular-nums">
                      {t.scheduledStart ? `${relativeDay(t.scheduledStart)} ${fmtTime(t.scheduledStart)}` :
                       t.dueDate ? <span className="inline-flex items-center gap-1"><CalendarRange className="size-3" /> {fmtShortDate(t.dueDate)}</span> :
                       "—"}
                    </td>
                    <td className="p-3 align-middle">
                      <div className="flex items-center gap-1">
                        {!isDone && (
                          <Button size="icon" variant="ghost" className="size-7"
                            onClick={() => updateTask.mutate({ id: t.id, data: { status: "done", completedAt: new Date().toISOString() } })}
                            data-testid={`button-complete-${t.id}`}
                          >
                            <Check className="size-3.5" />
                          </Button>
                        )}
                        <Button size="icon" variant="ghost" className="size-7" onClick={() => setEditingTask(t)}>
                          <Pencil className="size-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
      <p className="text-xs text-muted-foreground mt-3">{filtered.length} of {tasks.length} task{tasks.length === 1 ? "" : "s"}</p>

      <TaskFormDialog open={!!editingTask} onOpenChange={(v) => !v && setEditingTask(null)} task={editingTask ?? undefined} />
      <TaskFormDialog open={adding} onOpenChange={setAdding} />
    </div>
  );
}
