import { useEffect, useMemo, useRef, useState } from "react";
import { useCategories, useProjects, useTasks, useSettings, useReplan, useUpdateTask, useFocusSessions, useOutlookEvents, useEnergyWindows } from "@/lib/api";
import { fmtTime, fmtDate, ymd, fmtCountdown, priorityLabel } from "@/lib/format";
import { categoryById, readableTextOn, tintBg } from "@/lib/colors";
import { CategoryDot } from "@/components/CategoryDot";
import { PriorityChip } from "@/components/PriorityChip";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Play, Pause, SkipForward, Square, RefreshCw, Check, Plus, Coffee, AlertCircle, Sparkles } from "lucide-react";
import { usePomodoro } from "@/lib/pomodoro";
import { QuickAddDialog } from "@/components/QuickAddDialog";
import { useToast } from "@/hooks/use-toast";
import { Progress } from "@/components/ui/progress";
import type { Task } from "@/lib/types";

// Energy band background colors keyed by energyKey from DB
const BAND_BG: Record<string, string> = {
  deep: "hsl(215 50% 95% / 1)",
  review: "hsl(263 35% 95% / 1)",
  comms: "hsl(36 60% 95% / 1)",
  wrapup: "hsl(215 12% 93% / 1)",
  admin: "hsl(215 12% 93% / 1)",
};
const BAND_BG_DARK: Record<string, string> = {
  deep: "hsl(215 30% 16% / 1)",
  review: "hsl(263 25% 17% / 1)",
  comms: "hsl(36 25% 17% / 1)",
  wrapup: "hsl(215 8% 16% / 1)",
  admin: "hsl(215 8% 16% / 1)",
};

function timeToMinutes(s: string) {
  const [h, m] = s.split(":").map(Number);
  return h * 60 + m;
}
function isoToMinutes(iso: string) {
  const d = new Date(iso);
  return d.getHours() * 60 + d.getMinutes();
}

export default function TodayPage() {
  const { data: tasks = [] } = useTasks();
  const { data: categories = [] } = useCategories();
  const { data: projects = [] } = useProjects();
  const { data: settings } = useSettings();
  const { data: outlookEvents = [] } = useOutlookEvents();
  const { data: energyWindows = [] } = useEnergyWindows();
  const replan = useReplan();
  const updateTask = useUpdateTask();
  const pom = usePomodoro();
  const { toast } = useToast();
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [endOfDayOpen, setEndOfDayOpen] = useState(false);
  const todayKey = ymd(new Date());

  const focusStart = `${todayKey}T00:00:00.000Z`;
  const focusEnd = `${todayKey}T23:59:59.999Z`;
  const { data: todaysSessions = [] } = useFocusSessions(focusStart, focusEnd);

  // Re-plan today if no tasks have scheduled times yet
  const scheduledToday = tasks.filter(t => t.scheduledStart && ymd(t.scheduledStart) === todayKey);
  const hasScheduled = scheduledToday.length > 0;

  // Now-line position
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  // R key for replan
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || (e.target as HTMLElement)?.isContentEditable) return;
      if (e.key === "r" && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
        e.preventDefault();
        doReplan();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  async function doReplan() {
    try {
      const res = await replan.mutateAsync(todayKey);
      toast({ title: "Day re-planned", description: `${res.scheduled?.length ?? 0} tasks scheduled, ${res.unscheduled?.length ?? 0} unscheduled` });
    } catch (e: any) {
      toast({ title: "Re-plan failed", description: String(e.message || e), variant: "destructive" });
    }
  }

  // Timeline: 9 → 18 (9 hours = 540 min) at 1.5px / min = 810px
  const dayStart = settings ? timeToMinutes(settings.workdayStart || "09:00") : 540;
  const dayEnd = settings ? timeToMinutes(settings.workdayEnd || "18:00") : 1080;
  const PX_PER_MIN = 1.5;
  const timelineHeight = (dayEnd - dayStart) * PX_PER_MIN;

  const bands = useMemo(() => {
    if (!energyWindows.length) return [];
    const sorted = [...energyWindows].sort((a, b) => a.sortOrder - b.sortOrder);
    return sorted.map(w => {
      const startMin = Math.max(timeToMinutes(w.startTime), dayStart);
      const endMin = Math.min(timeToMinutes(w.endTime), dayEnd);
      return {
        label: w.name,
        key: w.energyKey,
        color: w.color,
        start: w.startTime,
        end: w.endTime,
        top: (startMin - dayStart) * PX_PER_MIN,
        height: Math.max(0, (endMin - startMin) * PX_PER_MIN),
      };
    });
  }, [energyWindows, dayStart, dayEnd]);

  const hourMarks = useMemo(() => {
    const out = [];
    for (let m = dayStart; m <= dayEnd; m += 30) {
      out.push({ minutes: m, top: (m - dayStart) * PX_PER_MIN, isHour: m % 60 === 0 });
    }
    return out;
  }, [dayStart, dayEnd]);

  const nowMin = now.getHours() * 60 + now.getMinutes();
  const nowVisible = ymd(now) === todayKey && nowMin >= dayStart && nowMin <= dayEnd;
  const nowTop = (nowMin - dayStart) * PX_PER_MIN;

  // Current task (next scheduled or in progress)
  const currentTask = useMemo(() => {
    const inProg = tasks.find(t => t.status === "in_progress");
    if (inProg) return inProg;
    const upcoming = scheduledToday
      .filter(t => t.status === "scheduled" || t.status === "todo")
      .sort((a, b) => (a.scheduledStart! < b.scheduledStart! ? -1 : 1));
    return upcoming[0];
  }, [tasks, scheduledToday]);

  const todaysOutlook = outlookEvents.filter(e => ymd(e.startUtc) === todayKey);

  // Stat strip
  const completedToday = tasks.filter(t => t.status === "done" && t.completedAt && ymd(t.completedAt) === todayKey);
  const focusMinutesToday = todaysSessions.reduce((s, x) => s + Math.round(x.durationSeconds / 60), 0);
  const totalScheduledMin = scheduledToday.reduce((s, t) => s + (t.estimatedMinutes ?? t.pomodoros * 25), 0);
  const completedMin = completedToday.reduce((s, t) => s + (t.estimatedMinutes ?? t.pomodoros * 25), 0);
  const completionPct = totalScheduledMin > 0 ? Math.round((completedMin / totalScheduledMin) * 100) : 0;

  // Per-category breakdown
  const byCat = new Map<number, number>();
  for (const t of scheduledToday) {
    if (!t.projectId) continue;
    const proj = projects.find(p => p.id === t.projectId);
    if (!proj) continue;
    byCat.set(proj.categoryId, (byCat.get(proj.categoryId) ?? 0) + (t.estimatedMinutes ?? t.pomodoros * 25));
  }

  // End-of-day modal at 5:30+ if not yet shown
  const eodShownRef = useRef(false);
  useEffect(() => {
    if (!eodShownRef.current && nowVisible && nowMin >= timeToMinutes("17:30") && completedToday.length > 0) {
      eodShownRef.current = true;
      // do not auto-open; just show button hint via banner
    }
  }, [nowMin, nowVisible, completedToday.length]);

  function projCat(t: Task) {
    if (!t.projectId) return null;
    const p = projects.find(pp => pp.id === t.projectId);
    if (!p) return null;
    return categoryById(categories, p.categoryId);
  }

  function startTaskNow(t: Task) {
    if (!settings) return;
    pom.start(t, settings);
  }

  return (
    <div className="px-4 md:px-8 py-6 md:py-8 max-w-[1400px] mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
        <div>
          <div className="text-xs uppercase tracking-[0.14em] text-muted-foreground mb-1">{fmtDate(now)}</div>
          <h1 className="text-xl font-semibold tracking-tight">Today</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setQuickAddOpen(true)} data-testid="button-add-task">
            <Plus className="size-4 mr-1" /> Task
          </Button>
          <Button variant="outline" size="sm" onClick={() => setEndOfDayOpen(true)} data-testid="button-eod">
            End-of-day
          </Button>
          <Button size="sm" onClick={doReplan} disabled={replan.isPending} data-testid="button-replan">
            <RefreshCw className={`size-4 mr-1 ${replan.isPending ? "animate-spin" : ""}`} /> Re-plan
          </Button>
        </div>
      </div>

      {/* Status banner */}
      {!hasScheduled && (
        <div className="mb-4 rounded-lg border border-border bg-card p-4 flex items-center gap-3 anim-slide-up">
          <AlertCircle className="size-5 text-accent shrink-0" />
          <div className="flex-1">
            <p className="text-sm font-medium">No tasks scheduled for today.</p>
            <p className="text-xs text-muted-foreground">Click Re-plan to auto-schedule pending tasks into your energy windows.</p>
          </div>
          <Button size="sm" onClick={doReplan} disabled={replan.isPending}>Re-plan now</Button>
        </div>
      )}

      {/* Mini-stat strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <Stat label="Scheduled" value={scheduledToday.length.toString()} hint={`${Math.round(totalScheduledMin / 60 * 10) / 10}h planned`} />
        <Stat label="Completed" value={completedToday.length.toString()} hint={`${completionPct}% of plan`} />
        <Stat label="Focus time" value={`${Math.floor(focusMinutesToday / 60)}h ${focusMinutesToday % 60}m`} hint={`${todaysSessions.filter(s => s.completed).length} pomodoros`} />
        <Stat label="In flight" value={tasks.filter(t => t.status === "in_progress").length.toString()} hint="active tasks" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6">
        {/* Timeline */}
        <Card className="p-0 overflow-hidden">
          <div className="px-5 py-3 border-b border-border flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">Daily timeline</h2>
              <p className="text-[11px] text-muted-foreground">Color = category. Pomodoro segments shown.</p>
            </div>
            {/* Legend (from DB energy windows) */}
            <div className="hidden md:flex flex-wrap gap-2 text-[10px] uppercase tracking-wider">
              {bands.map(b => (
                <Legend key={b.key + b.start} color={b.color} label={b.label} />
              ))}
            </div>
          </div>

          <div className="relative">
            {/* time labels column */}
            <div className="absolute left-0 top-0 w-14 h-full border-r border-border bg-muted/30 z-10">
              {hourMarks.map(m => m.isHour ? (
                <div key={m.minutes} style={{ top: m.top - 7 }} className="absolute right-2 text-[11px] text-muted-foreground tabular-nums">
                  {Math.floor(m.minutes / 60) % 12 || 12}{m.minutes >= 720 ? "p" : "a"}
                </div>
              ) : null)}
            </div>

            <div className="relative ml-14" style={{ height: timelineHeight }}>
              {/* Energy bands */}
              {bands.map(b => (
                <div key={b.key}
                  className="absolute inset-x-0"
                  style={{ top: b.top, height: b.height }}
                >
                  <div className="absolute inset-0 bg-[var(--band-bg)] dark:bg-[var(--band-bg-dark)]"
                    // @ts-ignore
                    style={{ "--band-bg": BAND_BG[b.key] ?? "hsl(215 12% 95% / 1)", "--band-bg-dark": BAND_BG_DARK[b.key] ?? "hsl(215 8% 16% / 1)" }}
                  />
                  <div className="absolute top-1 left-2 text-[10px] uppercase tracking-wider text-muted-foreground/80 font-medium">
                    {b.label}
                  </div>
                </div>
              ))}

              {/* Hour grid lines */}
              {hourMarks.map(m => (
                <div key={`g-${m.minutes}`}
                  style={{ top: m.top }}
                  className={`absolute left-0 right-0 border-t ${m.isHour ? "border-border" : "border-border/40"}`}
                />
              ))}

              {/* Outlook events (rendered behind tasks, with stripe pattern) */}
              {todaysOutlook.map(e => {
                const startM = isoToMinutes(e.startUtc);
                const endM = isoToMinutes(e.endUtc);
                if (endM < dayStart || startM > dayEnd) return null;
                const top = Math.max(0, (startM - dayStart) * PX_PER_MIN);
                const height = Math.max(20, (Math.min(endM, dayEnd) - Math.max(startM, dayStart)) * PX_PER_MIN);
                return (
                  <div key={`ev-${e.id}`}
                    style={{ top, height, right: 8 }}
                    className="absolute left-2 rounded border border-dashed border-muted-foreground/40 stripe-pattern px-2 py-1"
                  >
                    <div className="text-[10px] font-medium truncate">📅 {e.subject}</div>
                  </div>
                );
              })}

              {/* Scheduled tasks */}
              {scheduledToday
                .filter(t => t.scheduledStart && t.scheduledEnd)
                .map(t => {
                  const startM = isoToMinutes(t.scheduledStart!);
                  const endM = isoToMinutes(t.scheduledEnd!);
                  if (endM < dayStart || startM > dayEnd) return null;
                  const top = Math.max(0, (startM - dayStart) * PX_PER_MIN);
                  const height = Math.max(28, (Math.min(endM, dayEnd) - Math.max(startM, dayStart)) * PX_PER_MIN);
                  const cat = projCat(t);
                  const color = cat?.color ?? "#475569";
                  const isCurrent = currentTask?.id === t.id;
                  const done = t.status === "done";
                  return (
                    <div key={t.id}
                      data-testid={`timeline-task-${t.id}`}
                      style={{
                        top, height, left: 12, right: 16,
                        background: tintBg(color, done ? 0.08 : 0.18),
                        borderLeftColor: color,
                      }}
                      className={`absolute rounded-md border border-card-border border-l-[4px] px-3 py-1.5 transition-all anim-slide-up
                        ${done ? "opacity-60 line-through" : ""} ${isCurrent ? "ring-2 ring-accent ring-offset-1 ring-offset-background" : ""}`}
                    >
                      <div className="flex items-start justify-between gap-2 h-full">
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold truncate" style={{ color: "hsl(var(--foreground))" }}>{t.title}</div>
                          {height >= 40 && (
                            <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-muted-foreground">
                              <CategoryDot color={color} size={6} />
                              <span className="truncate">{cat?.name ?? "—"}</span>
                              <span>·</span>
                              <span className="tabular-nums">{fmtTime(t.scheduledStart!)}</span>
                              {t.pomodoros > 1 && <><span>·</span><span>{t.pomodoros}🍅</span></>}
                            </div>
                          )}
                        </div>
                        {!done && (
                          <Button
                            size="icon" variant="ghost"
                            data-testid={`button-complete-${t.id}`}
                            className="size-6 shrink-0"
                            onClick={(e) => {
                              e.stopPropagation();
                              updateTask.mutate({ id: t.id, data: { status: "done", completedAt: new Date().toISOString() } });
                              toast({ title: "Task completed", description: t.title });
                            }}
                          >
                            <Check className="size-3" />
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}

              {/* Now line */}
              {nowVisible && (
                <div className="absolute left-0 right-0 z-20 pointer-events-none" style={{ top: nowTop }}>
                  <div className="h-[2px] bg-accent anim-pulse-now" />
                  <div className="absolute -left-3 -top-1.5 size-3 rounded-full bg-accent" />
                  <div className="absolute right-2 -top-3 text-[10px] font-mono text-accent bg-background px-1 rounded">
                    {fmtTime(now)}
                  </div>
                </div>
              )}
            </div>
          </div>
        </Card>

        {/* Pomodoro side panel */}
        <div className="space-y-4">
          <PomodoroPanel onAdd={() => setQuickAddOpen(true)} startTask={startTaskNow} currentTask={currentTask} />
          <CategoryBreakdown byCat={byCat} categories={categories} />
        </div>
      </div>

      <QuickAddDialog open={quickAddOpen} onOpenChange={setQuickAddOpen} />
      <EndOfDayModal
        open={endOfDayOpen}
        onOpenChange={setEndOfDayOpen}
        completed={completedToday.length}
        total={scheduledToday.length}
        focusMin={focusMinutesToday}
        completionPct={completionPct}
      />
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card className="px-4 py-3">
      <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{label}</div>
      <div className="text-xl font-semibold tabular-nums mt-1">{value}</div>
      {hint && <div className="text-[11px] text-muted-foreground mt-0.5">{hint}</div>}
    </Card>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1 text-muted-foreground">
      <span className="inline-block size-2 rounded-sm" style={{ background: color }} />
      {label}
    </span>
  );
}

function PomodoroPanel({ onAdd, startTask, currentTask }: { onAdd: () => void; startTask: (t: Task) => void; currentTask?: Task }) {
  const pom = usePomodoro();
  const { data: settings } = useSettings();
  const { data: categories = [] } = useCategories();
  const { data: projects = [] } = useProjects();
  const focusSec = (settings?.pomodoroFocusMinutes ?? 25) * 60;
  const breakSec = ((pom.phase === "long_break" ? settings?.pomodoroLongBreak : settings?.pomodoroShortBreak) ?? 5) * 60;
  const totalSec = pom.phase === "focus" ? focusSec : breakSec;
  const pct = totalSec > 0 ? ((totalSec - pom.remainingSec) / totalSec) * 100 : 0;

  const proj = pom.task?.projectId ? projects.find(p => p.id === pom.task!.projectId) : null;
  const cat = proj ? categoryById(categories, proj.categoryId) : null;

  return (
    <Card className="p-5 relative overflow-hidden">
      {cat && pom.phase !== "idle" && (
        <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ background: cat.color }} />
      )}
      <div className="relative">
        <div className="flex items-center justify-between mb-1">
          <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">
            {pom.phase === "idle" ? "Pomodoro Timer" :
             pom.phase === "focus" ? "Focus" :
             pom.phase === "short_break" ? "Short break" : "Long break"}
          </div>
          {pom.phase !== "idle" && (
            <div className="text-[10px] tabular-nums text-muted-foreground">
              🍅 {pom.pomodorosCompleted} / {pom.pomodorosTotal}
            </div>
          )}
        </div>

        {pom.phase === "idle" ? (
          <>
            <div className="text-sm text-muted-foreground mb-2">
              {currentTask ? "Up next" : "No active task"}
            </div>
            {currentTask ? (
              <>
                <div className="text-base font-semibold mb-2 leading-snug">{currentTask.title}</div>
                <div className="flex items-center gap-2 mb-4 text-xs text-muted-foreground">
                  <PriorityChip priority={currentTask.priority} />
                  <span>·</span>
                  <span>{currentTask.pomodoros}🍅 ≈ {currentTask.estimatedMinutes}min</span>
                </div>
                <Button className="w-full" onClick={() => settings && startTask(currentTask)} disabled={!settings} data-testid="button-pom-start">
                  <Play className="size-4 mr-1" /> Start focus
                </Button>
              </>
            ) : (
              <Button variant="outline" className="w-full" onClick={onAdd} data-testid="button-pom-addtask">
                <Plus className="size-4 mr-1" /> Add a task
              </Button>
            )}
          </>
        ) : (
          <>
            <div className="text-base font-semibold mb-1 leading-snug truncate">{pom.task?.title}</div>
            {cat && <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-3">
              <CategoryDot color={cat.color} size={6} />
              {cat.name}
            </div>}
            <div className="text-5xl font-semibold tabular-nums tracking-tight my-3 text-center font-mono">
              {fmtCountdown(pom.remainingSec)}
            </div>
            <Progress value={pct} className="h-1.5 mb-4" />
            <div className="grid grid-cols-2 gap-2">
              {pom.paused ? (
                <Button onClick={pom.resume} data-testid="button-pom-resume"><Play className="size-4 mr-1" /> Resume</Button>
              ) : (
                <Button variant="outline" onClick={pom.pause} data-testid="button-pom-pause"><Pause className="size-4 mr-1" /> Pause</Button>
              )}
              {(pom.phase === "short_break" || pom.phase === "long_break") ? (
                <Button variant="outline" onClick={pom.skipBreak} data-testid="button-pom-skip">
                  <SkipForward className="size-4 mr-1" /> Skip
                </Button>
              ) : (
                <Button variant="outline" onClick={pom.markTaskComplete} data-testid="button-pom-done">
                  <Check className="size-4 mr-1" /> Done
                </Button>
              )}
            </div>
            <Button variant="ghost" size="sm" onClick={pom.stop} className="w-full mt-2 text-muted-foreground" data-testid="button-pom-stop">
              <Square className="size-3 mr-1" /> Stop session
            </Button>
            {(pom.phase === "short_break" || pom.phase === "long_break") && (
              <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                <Coffee className="size-3" /> Breathe. Stand up. Walk.
              </div>
            )}
          </>
        )}
      </div>
    </Card>
  );
}

function CategoryBreakdown({ byCat, categories }: { byCat: Map<number, number>; categories: any[] }) {
  const total = Array.from(byCat.values()).reduce((s, x) => s + x, 0);
  const entries = Array.from(byCat.entries())
    .map(([id, min]) => ({ cat: categories.find(c => c.id === id), min }))
    .filter(e => e.cat)
    .sort((a, b) => b.min - a.min);

  if (entries.length === 0) {
    return (
      <Card className="p-5">
        <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground mb-2">Today's mix</div>
        <p className="text-sm text-muted-foreground">No scheduled tasks. Re-plan to see your category mix.</p>
      </Card>
    );
  }

  return (
    <Card className="p-5">
      <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground mb-3">Today's mix</div>
      {/* Stacked bar */}
      <div className="flex h-2 rounded-full overflow-hidden mb-3">
        {entries.map(e => (
          <div key={e.cat.id}
            style={{ background: e.cat.color, width: `${(e.min / total) * 100}%` }}
            title={`${e.cat.name}: ${e.min}min`}
          />
        ))}
      </div>
      <div className="space-y-1.5 text-xs">
        {entries.map(e => (
          <div key={e.cat.id} className="flex items-center gap-2">
            <CategoryDot color={e.cat.color} size={8} />
            <span className="flex-1 truncate">{e.cat.name}</span>
            <span className="tabular-nums text-muted-foreground">{Math.round(e.min / 60 * 10) / 10}h</span>
          </div>
        ))}
      </div>
    </Card>
  );
}

function EndOfDayModal({ open, onOpenChange, completed, total, focusMin, completionPct }: {
  open: boolean; onOpenChange: (v: boolean) => void; completed: number; total: number; focusMin: number; completionPct: number;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent data-testid="dialog-eod">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="size-5 text-accent" /> End-of-day review
          </DialogTitle>
          <DialogDescription>How the day went.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-3 gap-3">
          <Stat label="Completed" value={`${completed}/${total}`} />
          <Stat label="Focus" value={`${Math.floor(focusMin / 60)}h ${focusMin % 60}m`} />
          <Stat label="Plan hit" value={`${completionPct}%`} />
        </div>
        <p className="text-sm text-muted-foreground mt-2">
          {completionPct >= 80 ? "Strong day. Carry the momentum." :
           completionPct >= 50 ? "Solid progress. Replan tomorrow with priorities first." :
           "Tomorrow is fresh. The Re-plan button will sort everything."}
        </p>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-eod-close">Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
