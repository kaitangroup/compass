import { useMemo } from "react";
import { useCategories, useProjects, useTasks, useOutlookEvents, useViewState, useUpdateViewState } from "@/lib/api";
import { categoryById, tintBg } from "@/lib/colors";
import { fmtTime, ymd, startOfWeek, startOfMonth, endOfMonth } from "@/lib/format";
import { CategoryDot } from "@/components/CategoryDot";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Download, Calendar as CalIcon } from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

function addDays(d: Date, n: number) { const o = new Date(d); o.setDate(o.getDate() + n); return o; }
function isoToMin(iso: string) { const d = new Date(iso); return d.getHours() * 60 + d.getMinutes(); }

export default function CalendarPage() {
  const { data: tasks = [] } = useTasks();
  const { data: projects = [] } = useProjects();
  const { data: categories = [] } = useCategories();
  const { data: outlookEvents = [] } = useOutlookEvents();
  const { data: viewState } = useViewState();
  const updateViewState = useUpdateViewState();
  const { toast } = useToast();

  const view: "week" | "month" = viewState?.calendarState?.view ?? "week";
  const anchorIso = viewState?.calendarState?.anchorDate;
  const anchor = useMemo(() => anchorIso ? new Date(anchorIso) : new Date(), [anchorIso]);

  function setView(v: "week" | "month") {
    updateViewState.mutate({ calendarState: { ...(viewState?.calendarState ?? {}), view: v } });
  }
  function setAnchor(d: Date) {
    updateViewState.mutate({ calendarState: { ...(viewState?.calendarState ?? {}), anchorDate: d.toISOString() } });
  }
  function nav(dir: number) {
    if (view === "week") setAnchor(addDays(anchor, 7 * dir));
    else { const d = new Date(anchor); d.setMonth(d.getMonth() + dir); setAnchor(d); }
  }

  async function downloadIcs() {
    try {
      const res = await apiRequest("GET", "/api/export/ics");
      const text = await res.text();
      const blob = new Blob([text], { type: "text/calendar" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = `compass-${ymd(new Date())}.ics`;
      a.click();
      URL.revokeObjectURL(url);
      toast({ title: "ICS file downloaded" });
    } catch (e: any) {
      toast({ title: "Download failed", description: String(e.message || e), variant: "destructive" });
    }
  }

  return (
    <div className="px-4 md:px-8 py-6 md:py-8 max-w-[1400px] mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
        <div>
          <div className="text-xs uppercase tracking-[0.14em] text-muted-foreground mb-1">Schedule</div>
          <h1 className="text-xl font-semibold tracking-tight">Calendar</h1>
        </div>
        <div className="flex items-center gap-2">
          <Tabs value={view} onValueChange={(v) => setView(v as any)}>
            <TabsList>
              <TabsTrigger value="week" data-testid="tab-week">Week</TabsTrigger>
              <TabsTrigger value="month" data-testid="tab-month">Month</TabsTrigger>
            </TabsList>
          </Tabs>
          <Button variant="outline" size="sm" onClick={() => setAnchor(new Date())} data-testid="button-today">Today</Button>
          <Button variant="ghost" size="icon" onClick={() => nav(-1)} data-testid="button-prev"><ChevronLeft className="size-4" /></Button>
          <Button variant="ghost" size="icon" onClick={() => nav(1)} data-testid="button-next"><ChevronRight className="size-4" /></Button>
          <Button variant="outline" size="sm" onClick={downloadIcs} data-testid="button-download-ics">
            <Download className="size-4 mr-1" /> ICS
          </Button>
        </div>
      </div>

      {view === "week" ? (
        <WeekView anchor={anchor} tasks={tasks} projects={projects} categories={categories} outlookEvents={outlookEvents} />
      ) : (
        <MonthView anchor={anchor} tasks={tasks} projects={projects} categories={categories} outlookEvents={outlookEvents} />
      )}
    </div>
  );
}

function WeekView({ anchor, tasks, projects, categories, outlookEvents }: any) {
  const start = startOfWeek(anchor);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const dayStartMin = 7 * 60;
  const dayEndMin = 19 * 60;
  const PX = 1.2;
  const height = (dayEndMin - dayStartMin) * PX;

  const projectsById = new Map(projects.map((p: any) => [p.id, p]));

  return (
    <Card className="overflow-hidden">
      <div className="text-sm font-medium px-4 py-2 border-b border-border">
        {start.toLocaleDateString([], { month: "long", day: "numeric" })} – {addDays(start, 6).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" })}
      </div>

      <div className="grid grid-cols-[60px_repeat(7,1fr)] border-b border-border bg-muted/20">
        <div />
        {days.map(d => {
          const isToday = ymd(d) === ymd(new Date());
          return (
            <div key={d.toISOString()} className={`px-2 py-2 text-center border-l border-border ${isToday ? "bg-accent/15" : ""}`}>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                {d.toLocaleDateString([], { weekday: "short" })}
              </div>
              <div className={`text-lg font-semibold tabular-nums ${isToday ? "text-accent" : ""}`}>{d.getDate()}</div>
            </div>
          );
        })}
      </div>

      <div className="relative">
        <div className="grid grid-cols-[60px_repeat(7,1fr)]" style={{ height }}>
          {/* Hour column */}
          <div className="relative border-r border-border bg-muted/30">
            {Array.from({ length: 13 }).map((_, i) => {
              const min = dayStartMin + i * 60;
              return (
                <div key={i} style={{ top: i * 60 * PX }} className="absolute right-2 text-[10px] text-muted-foreground tabular-nums">
                  {Math.floor(min / 60) % 12 || 12}{min >= 720 ? "p" : "a"}
                </div>
              );
            })}
          </div>

          {days.map((day, di) => {
            const dayKey = ymd(day);
            const dayTasks = tasks.filter((t: any) => t.scheduledStart && ymd(t.scheduledStart) === dayKey);
            const dayEvents = outlookEvents.filter((e: any) => ymd(e.startUtc) === dayKey);
            const isToday = ymd(day) === ymd(new Date());

            return (
              <div key={di} className={`relative border-l border-border ${isToday ? "bg-accent/5" : ""}`}>
                {/* Hour grid lines */}
                {Array.from({ length: 13 }).map((_, i) => (
                  <div key={i} style={{ top: i * 60 * PX }} className="absolute left-0 right-0 border-t border-border/30" />
                ))}

                {/* Outlook events */}
                {dayEvents.map((e: any) => {
                  const sm = isoToMin(e.startUtc), em = isoToMin(e.endUtc);
                  if (em < dayStartMin || sm > dayEndMin) return null;
                  const top = Math.max(0, (sm - dayStartMin) * PX);
                  const h = Math.max(20, (Math.min(em, dayEndMin) - Math.max(sm, dayStartMin)) * PX);
                  return (
                    <div key={`ev-${e.id}`} style={{ top, height: h }}
                      className="absolute left-0.5 right-0.5 rounded border border-dashed border-muted-foreground/40 stripe-pattern px-1.5 py-0.5">
                      <div className="text-[9px] font-medium truncate">📅 {e.subject}</div>
                    </div>
                  );
                })}

                {/* Tasks */}
                {dayTasks.map((t: any) => {
                  const sm = isoToMin(t.scheduledStart), em = isoToMin(t.scheduledEnd);
                  if (em < dayStartMin || sm > dayEndMin) return null;
                  const top = Math.max(0, (sm - dayStartMin) * PX);
                  const h = Math.max(18, (Math.min(em, dayEndMin) - Math.max(sm, dayStartMin)) * PX);
                  const proj = t.projectId ? projectsById.get(t.projectId) : null;
                  const cat = proj ? categoryById(categories, proj.categoryId) : null;
                  const color = cat?.color ?? "#475569";
                  return (
                    <div key={t.id} style={{ top, height: h, background: tintBg(color, 0.22), borderLeftColor: color }}
                      className={`absolute left-0.5 right-0.5 rounded border border-card-border border-l-[3px] px-1.5 py-0.5 ${t.status === "done" ? "opacity-50 line-through" : ""}`}
                      title={`${t.title} · ${fmtTime(t.scheduledStart)}–${fmtTime(t.scheduledEnd)}`}
                      data-testid={`week-task-${t.id}`}
                    >
                      <div className="text-[9px] font-semibold leading-tight truncate">{t.title}</div>
                      {h > 28 && <div className="text-[8px] text-muted-foreground truncate">{cat?.name ?? ""}</div>}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </Card>
  );
}

function MonthView({ anchor, tasks, projects, categories, outlookEvents }: any) {
  const monthStart = startOfMonth(anchor);
  const monthEnd = endOfMonth(anchor);
  const gridStart = startOfWeek(monthStart);
  const totalDays = 42;
  const days = Array.from({ length: totalDays }, (_, i) => addDays(gridStart, i));
  const projectsById = new Map(projects.map((p: any) => [p.id, p]));

  return (
    <Card className="overflow-hidden">
      <div className="text-sm font-medium px-4 py-2 border-b border-border">
        {anchor.toLocaleDateString([], { month: "long", year: "numeric" })}
      </div>
      <div className="grid grid-cols-7 border-b border-border bg-muted/20">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(d => (
          <div key={d} className="px-2 py-1.5 text-center text-[10px] uppercase tracking-wider text-muted-foreground border-l border-border first:border-l-0">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((d, i) => {
          const inMonth = d.getMonth() === anchor.getMonth();
          const isToday = ymd(d) === ymd(new Date());
          const dayKey = ymd(d);
          const dayTasks = tasks.filter((t: any) => t.scheduledStart && ymd(t.scheduledStart) === dayKey);
          const dayEvents = outlookEvents.filter((e: any) => ymd(e.startUtc) === dayKey);
          return (
            <div key={i} className={`min-h-[110px] border-l border-t border-border p-1.5 ${!inMonth ? "bg-muted/30 text-muted-foreground" : ""} ${isToday ? "bg-accent/10" : ""}`}>
              <div className={`text-xs tabular-nums mb-1 ${isToday ? "font-bold text-accent" : ""}`}>{d.getDate()}</div>
              <div className="space-y-0.5">
                {dayEvents.slice(0, 2).map((e: any) => (
                  <div key={`ev-${e.id}`} className="text-[10px] truncate stripe-pattern px-1 rounded border border-dashed border-muted-foreground/30">
                    📅 {e.subject}
                  </div>
                ))}
                {dayTasks.slice(0, 3).map((t: any) => {
                  const proj = t.projectId ? projectsById.get(t.projectId) : null;
                  const cat = proj ? categoryById(categories, proj.categoryId) : null;
                  const color = cat?.color ?? "#475569";
                  return (
                    <div key={t.id} className="text-[10px] truncate rounded px-1 border-l-2"
                      style={{ background: tintBg(color, 0.18), borderLeftColor: color }}
                      title={t.title}
                    >
                      {fmtTime(t.scheduledStart)} {t.title}
                    </div>
                  );
                })}
                {(dayTasks.length + dayEvents.length) > 5 && (
                  <div className="text-[10px] text-muted-foreground">+{dayTasks.length + dayEvents.length - 5} more</div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
