import { useMemo } from "react";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell, Legend,
  AreaChart, Area,
} from "recharts";
import { useCategories, useProjects, useTasks, useFocusSessions } from "@/lib/api";
import { Card } from "@/components/ui/card";
import { CategoryDot } from "@/components/CategoryDot";
import { fmtDate, ymd, startOfWeek } from "@/lib/format";
import { tintBg } from "@/lib/colors";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

function addDays(d: Date, n: number) { const o = new Date(d); o.setDate(o.getDate() + n); return o; }

export default function ReportsPage() {
  const { data: categories = [] } = useCategories();
  const { data: projects = [] } = useProjects();
  const { data: tasks = [] } = useTasks();

  // Last 14 days for daily/week + WoW comparison
  const now = new Date();
  const start14 = addDays(startOfWeek(now), -7);
  const end14 = new Date(now); end14.setHours(23, 59, 59, 999);
  const { data: sessions14 = [] } = useFocusSessions(start14.toISOString(), end14.toISOString());

  const projectsById = useMemo(() => new Map(projects.map(p => [p.id, p])), [projects]);
  const catsById = useMemo(() => new Map(categories.map(c => [c.id, c])), [categories]);

  function catForSession(s: any) {
    if (s.categoryId) return catsById.get(s.categoryId);
    if (s.projectId) {
      const p = projectsById.get(s.projectId);
      return p ? catsById.get(p.categoryId) : null;
    }
    if (s.taskId) {
      const t = tasks.find(tt => tt.id === s.taskId);
      const p = t?.projectId ? projectsById.get(t.projectId) : null;
      return p ? catsById.get(p.categoryId) : null;
    }
    return null;
  }

  // Today summary
  const todayKey = ymd(now);
  const todaysSessions = sessions14.filter(s => ymd(s.startedAt) === todayKey);
  const todayMin = Math.round(todaysSessions.reduce((acc, s) => acc + s.durationSeconds / 60, 0));
  const todayPoms = todaysSessions.filter(s => s.completed).length;
  const todayTasksDone = tasks.filter(t => t.status === "done" && t.completedAt && ymd(t.completedAt) === todayKey).length;

  // Week (current vs prior)
  const weekStart = startOfWeek(now);
  const prevStart = addDays(weekStart, -7);
  const prevEnd = addDays(weekStart, -1);

  const inRange = (iso: string, s: Date, e: Date) => {
    const d = new Date(iso);
    return d >= s && d <= e;
  };
  const weekSessions = sessions14.filter(s => inRange(s.startedAt, weekStart, addDays(weekStart, 6)));
  const prevSessions = sessions14.filter(s => inRange(s.startedAt, prevStart, prevEnd));

  const weekMin = Math.round(weekSessions.reduce((a, s) => a + s.durationSeconds / 60, 0));
  const prevMin = Math.round(prevSessions.reduce((a, s) => a + s.durationSeconds / 60, 0));
  const wowDelta = prevMin === 0 ? (weekMin > 0 ? 100 : 0) : Math.round(((weekMin - prevMin) / prevMin) * 100);

  // Daily stacked-bar data: 7 days × categories
  const dailyData = useMemo(() => {
    const arr: any[] = [];
    for (let i = 0; i < 7; i++) {
      const d = addDays(weekStart, i);
      const dKey = ymd(d);
      const row: any = { day: d.toLocaleDateString([], { weekday: "short" }), date: dKey };
      categories.forEach(c => row[c.name] = 0);
      sessions14.filter(s => ymd(s.startedAt) === dKey).forEach(s => {
        const cat = catForSession(s);
        if (cat) row[cat.name] = (row[cat.name] || 0) + Math.round(s.durationSeconds / 60);
      });
      arr.push(row);
    }
    return arr;
  }, [sessions14, categories, weekStart]);

  // Donut: minutes by category (this week)
  const donutData = useMemo(() => {
    const map = new Map<number, number>();
    weekSessions.forEach(s => {
      const cat = catForSession(s);
      if (!cat) return;
      map.set(cat.id, (map.get(cat.id) ?? 0) + Math.round(s.durationSeconds / 60));
    });
    return Array.from(map.entries())
      .map(([id, mins]) => ({ id, name: catsById.get(id)?.name ?? "—", value: mins, color: catsById.get(id)?.color ?? "#888" }))
      .filter(d => d.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [weekSessions, categories]);

  const totalMin = donutData.reduce((s, x) => s + x.value, 0);

  // Trend: 14-day focus minutes
  const trendData = useMemo(() => {
    const arr = [];
    for (let i = 13; i >= 0; i--) {
      const d = addDays(now, -i);
      const dKey = ymd(d);
      const mins = Math.round(
        sessions14.filter(s => ymd(s.startedAt) === dKey).reduce((a, s) => a + s.durationSeconds / 60, 0)
      );
      arr.push({ day: d.toLocaleDateString([], { month: "numeric", day: "numeric" }), minutes: mins });
    }
    return arr;
  }, [sessions14]);

  return (
    <div className="px-4 md:px-8 py-6 md:py-8 max-w-[1400px] mx-auto">
      <div className="mb-5">
        <div className="text-xs uppercase tracking-[0.14em] text-muted-foreground mb-1">Insights</div>
        <h1 className="text-xl font-semibold tracking-tight">Reports</h1>
      </div>

      {/* Today card */}
      <Card className="p-5 mb-6">
        <div className="flex items-baseline justify-between mb-3">
          <h2 className="text-sm font-semibold uppercase tracking-wider">Today · {fmtDate(now)}</h2>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Stat label="Focus time" value={`${Math.floor(todayMin / 60)}h ${todayMin % 60}m`} />
          <Stat label="Pomodoros" value={String(todayPoms)} />
          <Stat label="Tasks done" value={String(todayTasksDone)} />
          <Stat label="Sessions" value={String(todaysSessions.length)} />
        </div>
      </Card>

      {/* Weekly */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-6">
        <Card className="p-5 lg:col-span-2">
          <div className="flex items-baseline justify-between mb-3">
            <h2 className="text-sm font-semibold uppercase tracking-wider">This week — focus by category</h2>
            <WoWBadge delta={wowDelta} />
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={dailyData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid stroke="hsl(var(--border))" vertical={false} />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={{ stroke: "hsl(var(--border))" }} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={{ stroke: "hsl(var(--border))" }} tickLine={false} unit="m" />
                <Tooltip contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                {categories.map(c => (
                  <Bar key={c.id} dataKey={c.name} stackId="a" fill={c.color} radius={[2, 2, 0, 0]} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {categories.map(c => (
              <span key={c.id} className="text-[10px] inline-flex items-center gap-1 text-muted-foreground">
                <span className="size-2 rounded-sm" style={{ background: c.color }} /> {c.name}
              </span>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wider mb-3">Mix · {Math.floor(totalMin / 60)}h {totalMin % 60}m</h2>
          {donutData.length === 0 ? (
            <p className="text-sm text-muted-foreground italic">No focus sessions logged this week yet.</p>
          ) : (
            <>
              <div className="h-48">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={donutData} dataKey="value" cx="50%" cy="50%" innerRadius={45} outerRadius={75} paddingAngle={2} stroke="hsl(var(--background))" strokeWidth={2}>
                      {donutData.map(d => <Cell key={d.id} fill={d.color} />)}
                    </Pie>
                    <Tooltip contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} formatter={(v: any) => `${v}m`} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1.5 mt-3 max-h-40 overflow-y-auto">
                {donutData.map(d => (
                  <div key={d.id} className="flex items-center gap-2 text-xs">
                    <CategoryDot color={d.color} size={8} />
                    <span className="flex-1 truncate">{d.name}</span>
                    <span className="tabular-nums text-muted-foreground">{Math.round(d.value / 60 * 10) / 10}h</span>
                    <span className="tabular-nums text-muted-foreground/70 w-9 text-right">{Math.round(d.value / totalMin * 100)}%</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>
      </div>

      {/* 14-day trend */}
      <Card className="p-5 mb-6">
        <h2 className="text-sm font-semibold uppercase tracking-wider mb-3">14-day focus trend</h2>
        <div className="h-48">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trendData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id="focusGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="hsl(var(--accent))" stopOpacity={0.4} />
                  <stop offset="100%" stopColor="hsl(var(--accent))" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="hsl(var(--border))" vertical={false} />
              <XAxis dataKey="day" tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={{ stroke: "hsl(var(--border))" }} tickLine={false} />
              <YAxis tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }} axisLine={{ stroke: "hsl(var(--border))" }} tickLine={false} unit="m" />
              <Tooltip contentStyle={{ background: "hsl(var(--popover))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} formatter={(v: any) => `${v}m`} />
              <Area type="monotone" dataKey="minutes" stroke="hsl(var(--accent))" fill="url(#focusGradient)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {/* Project completion */}
      <Card className="p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wider mb-4">Project momentum</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {projects.filter(p => p.status === "active").map(p => {
            const projTasks = tasks.filter(t => t.projectId === p.id);
            const done = projTasks.filter(t => t.status === "done").length;
            const total = projTasks.length;
            const pct = total === 0 ? 0 : Math.round((done / total) * 100);
            const cat = catsById.get(p.categoryId);
            return (
              <div key={p.id} className="rounded-md border border-border p-3">
                <div className="flex items-center gap-2 mb-2">
                  {cat && <CategoryDot color={cat.color} size={8} />}
                  <span className="text-sm font-medium truncate flex-1">{p.name}</span>
                  <span className="text-xs tabular-nums text-muted-foreground">{done}/{total}</span>
                </div>
                <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                  <div className="h-full" style={{ width: `${pct}%`, background: cat?.color ?? "hsl(var(--accent))" }} />
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground">{label}</div>
      <div className="text-2xl font-semibold tabular-nums mt-0.5">{value}</div>
    </div>
  );
}

function WoWBadge({ delta }: { delta: number }) {
  const Icon = delta > 0 ? TrendingUp : delta < 0 ? TrendingDown : Minus;
  const color = delta > 0 ? "text-emerald-600 dark:text-emerald-400" : delta < 0 ? "text-red-500" : "text-muted-foreground";
  return (
    <span className={`inline-flex items-center gap-1 text-xs ${color}`}>
      <Icon className="size-3.5" /> {delta > 0 ? "+" : ""}{delta}% vs last week
    </span>
  );
}
