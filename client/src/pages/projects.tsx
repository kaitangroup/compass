import { useMemo, useState } from "react";
import { useCategories, useProjects, useTasks, useCreateProject, useUpdateProject, useDeleteProject } from "@/lib/api";
import { categoryById, tintBg } from "@/lib/colors";
import { CategoryDot } from "@/components/CategoryDot";
import { PriorityChip } from "@/components/PriorityChip";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Plus, ChevronDown, ChevronRight, MoreHorizontal, Trash2, Pencil } from "lucide-react";
import {
  DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { useToast } from "@/hooks/use-toast";
import type { Project } from "@/lib/types";
import { fmtShortDate } from "@/lib/format";

const STATUS_LABEL: Record<string, string> = {
  active: "Active", on_hold: "On hold", done: "Done", archived: "Archived",
};
const STATUS_BADGE: Record<string, string> = {
  active: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  on_hold: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  done: "bg-muted text-muted-foreground border-border",
  archived: "bg-muted text-muted-foreground border-border",
};

export default function ProjectsPage() {
  const { data: categories = [] } = useCategories();
  const { data: projects = [] } = useProjects();
  const { data: tasks = [] } = useTasks();
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const [editProject, setEditProject] = useState<Project | null>(null);
  const [creatingFor, setCreatingFor] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>("active");

  const grouped = useMemo(() => {
    return categories.map(cat => {
      const projs = projects
        .filter(p => p.categoryId === cat.id)
        .filter(p => statusFilter === "all" || p.status === statusFilter)
        .sort((a, b) => a.priority - b.priority || a.name.localeCompare(b.name));
      return { cat, projects: projs };
    });
  }, [categories, projects, statusFilter]);

  function toggleExp(id: number) {
    setExpanded(s => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  return (
    <div className="px-4 md:px-8 py-6 md:py-8 max-w-[1400px] mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
        <div>
          <div className="text-xs uppercase tracking-[0.14em] text-muted-foreground mb-1">Workspaces</div>
          <h1 className="text-xl font-semibold tracking-tight">Projects</h1>
        </div>
        <div className="flex items-center gap-2">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[140px]" data-testid="filter-status"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="on_hold">On hold</SelectItem>
              <SelectItem value="done">Done</SelectItem>
              <SelectItem value="archived">Archived</SelectItem>
              <SelectItem value="all">All</SelectItem>
            </SelectContent>
          </Select>
          <Button size="sm" onClick={() => setCreatingFor(categories[0]?.id ?? null)} data-testid="button-new-project">
            <Plus className="size-4 mr-1" /> New project
          </Button>
        </div>
      </div>

      <div className="space-y-7">
        {grouped.map(({ cat, projects: catProjects }) => (
          <section key={cat.id}>
            <header className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2.5">
                <CategoryDot color={cat.color} size={11} />
                <h2 className="text-sm font-semibold uppercase tracking-wider">{cat.name}</h2>
                <Badge variant="outline" className="text-[10px]">{catProjects.length}</Badge>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setCreatingFor(cat.id)} data-testid={`button-add-project-${cat.id}`}>
                <Plus className="size-3.5 mr-1" /> Add
              </Button>
            </header>
            {catProjects.length === 0 ? (
              <div className="rounded-md border border-dashed border-border p-5 text-sm text-muted-foreground italic">
                No {statusFilter === "all" ? "" : statusFilter.replace("_", " ")} projects in {cat.name}.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {catProjects.map(proj => {
                  const projTasks = tasks.filter(t => t.projectId === proj.id);
                  const doneCount = projTasks.filter(t => t.status === "done").length;
                  const isExp = expanded.has(proj.id);
                  return (
                    <Card key={proj.id}
                      className="p-4 border-l-[3px] hover-elevate transition-shadow"
                      style={{ borderLeftColor: cat.color, background: tintBg(cat.color, 0.04) }}
                      data-testid={`card-project-${proj.id}`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <PriorityChip priority={proj.priority} />
                            <Badge variant="outline" className={`text-[10px] ${STATUS_BADGE[proj.status]}`}>
                              {STATUS_LABEL[proj.status]}
                            </Badge>
                          </div>
                          <h3 className="font-semibold leading-tight truncate">{proj.name}</h3>
                          {proj.description && (
                            <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{proj.description}</p>
                          )}
                        </div>
                        <ProjectMenu project={proj} onEdit={() => setEditProject(proj)} />
                      </div>

                      <div className="flex items-center justify-between text-xs text-muted-foreground mt-3 pt-3 border-t border-border/60">
                        <button
                          onClick={() => toggleExp(proj.id)}
                          className="inline-flex items-center gap-1 hover:text-foreground"
                          data-testid={`button-toggle-project-${proj.id}`}
                        >
                          {isExp ? <ChevronDown className="size-3" /> : <ChevronRight className="size-3" />}
                          {projTasks.length} task{projTasks.length !== 1 && "s"} · {doneCount} done
                        </button>
                        {proj.deadline && (
                          <span className="tabular-nums">{fmtShortDate(proj.deadline)}</span>
                        )}
                      </div>

                      {isExp && (
                        <div className="mt-3 space-y-1.5 anim-slide-up">
                          {projTasks.length === 0 ? (
                            <p className="text-xs text-muted-foreground italic">No tasks yet.</p>
                          ) : projTasks.map(t => (
                            <div key={t.id} className="flex items-center gap-2 text-xs py-1">
                              <span className={`size-1.5 rounded-full shrink-0 ${t.status === "done" ? "bg-muted-foreground/40" : "bg-foreground/60"}`} />
                              <span className={`flex-1 truncate ${t.status === "done" ? "line-through text-muted-foreground" : ""}`}>{t.title}</span>
                              <span className="text-muted-foreground tabular-nums">{t.pomodoros}🍅</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </Card>
                  );
                })}
              </div>
            )}
          </section>
        ))}
      </div>

      <ProjectFormDialog
        open={editProject !== null || creatingFor !== null}
        onOpenChange={(v) => { if (!v) { setEditProject(null); setCreatingFor(null); } }}
        project={editProject ?? undefined}
        defaultCategoryId={creatingFor ?? undefined}
      />
    </div>
  );
}

function ProjectMenu({ project, onEdit }: { project: Project; onEdit: () => void }) {
  const update = useUpdateProject();
  const del = useDeleteProject();
  const { toast } = useToast();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-7 shrink-0" data-testid={`button-menu-project-${project.id}`}>
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={onEdit}><Pencil className="size-3.5 mr-2" /> Edit</DropdownMenuItem>
        {project.status !== "done" && (
          <DropdownMenuItem onClick={() => {
            update.mutate({ id: project.id, data: { status: "done" } });
            toast({ title: "Project marked done" });
          }}>Mark done</DropdownMenuItem>
        )}
        {project.status !== "on_hold" && (
          <DropdownMenuItem onClick={() => update.mutate({ id: project.id, data: { status: "on_hold" } })}>
            Put on hold
          </DropdownMenuItem>
        )}
        {project.status !== "active" && (
          <DropdownMenuItem onClick={() => update.mutate({ id: project.id, data: { status: "active" } })}>
            Reactivate
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          className="text-destructive"
          onClick={() => {
            if (confirm(`Delete project "${project.name}"?`)) {
              del.mutate(project.id);
              toast({ title: "Project deleted" });
            }
          }}
        >
          <Trash2 className="size-3.5 mr-2" /> Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ProjectFormDialog({ open, onOpenChange, project, defaultCategoryId }: {
  open: boolean; onOpenChange: (v: boolean) => void; project?: Project; defaultCategoryId?: number;
}) {
  const { data: categories = [] } = useCategories();
  const create = useCreateProject();
  const update = useUpdateProject();
  const { toast } = useToast();

  const [name, setName] = useState(project?.name ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  const [categoryId, setCategoryId] = useState<number>(project?.categoryId ?? defaultCategoryId ?? categories[0]?.id ?? 1);
  const [priority, setPriority] = useState<number>(project?.priority ?? 2);
  const [deadline, setDeadline] = useState(project?.deadline ?? "");

  // Reset on open
  useState(() => {
    setName(project?.name ?? "");
    setDescription(project?.description ?? "");
    setCategoryId(project?.categoryId ?? defaultCategoryId ?? categories[0]?.id ?? 1);
    setPriority(project?.priority ?? 2);
    setDeadline(project?.deadline ?? "");
  });

  async function submit() {
    if (!name.trim()) return;
    const payload = {
      name: name.trim(), description: description.trim() || null,
      categoryId, priority, deadline: deadline || null,
    } as any;
    if (project) {
      await update.mutateAsync({ id: project.id, data: payload });
      toast({ title: "Project updated" });
    } else {
      await create.mutateAsync(payload);
      toast({ title: "Project created", description: name });
    }
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={(v) => {
      if (v) {
        setName(project?.name ?? "");
        setDescription(project?.description ?? "");
        setCategoryId(project?.categoryId ?? defaultCategoryId ?? categories[0]?.id ?? 1);
        setPriority(project?.priority ?? 2);
        setDeadline(project?.deadline ?? "");
      }
      onOpenChange(v);
    }}>
      <DialogContent data-testid="dialog-project-form">
        <DialogHeader>
          <DialogTitle>{project ? "Edit project" : "New project"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <Label>Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus data-testid="input-project-name" />
          </div>
          <div>
            <Label>Category</Label>
            <Select value={String(categoryId)} onValueChange={(v) => setCategoryId(Number(v))}>
              <SelectTrigger data-testid="select-project-category"><SelectValue /></SelectTrigger>
              <SelectContent>
                {categories.map(c => (
                  <SelectItem key={c.id} value={String(c.id)}>
                    <span className="inline-flex items-center gap-2">
                      <CategoryDot color={c.color} size={8} />
                      {c.name}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label>Priority</Label>
              <Select value={String(priority)} onValueChange={(v) => setPriority(Number(v))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">1 — High</SelectItem>
                  <SelectItem value="2">2 — Medium</SelectItem>
                  <SelectItem value="3">3 — Low</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Deadline</Label>
              <Input type="date" value={deadline ?? ""} onChange={(e) => setDeadline(e.target.value)} />
            </div>
          </div>
          <div>
            <Label>Description</Label>
            <Textarea rows={3} value={description ?? ""} onChange={(e) => setDescription(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={!name.trim()} data-testid="button-save-project">
            {project ? "Save changes" : "Create"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
