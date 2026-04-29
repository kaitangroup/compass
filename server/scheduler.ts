import { storage } from "./storage";
import type { Task, Settings, Category, CategoryTimeWindow, RecurringRoutine } from "@shared/schema";

interface Slot {
  start: Date;
  end: Date;
}
interface BusyBlock {
  start: Date;
  end: Date;
  reason: string;
}

function parseHm(hm: string, base: Date): Date {
  const [h, m] = hm.split(":").map(Number);
  const d = new Date(base);
  d.setHours(h, m, 0, 0);
  return d;
}

function minutesBetween(a: Date, b: Date) {
  return Math.round((b.getTime() - a.getTime()) / 60000);
}

function ymd(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function jsArray(text: string | null | undefined): number[] {
  if (!text) return [];
  try { return JSON.parse(text) as number[]; } catch { return []; }
}

function dayOfWeek(d: Date) {
  return d.getDay();
}

function clamp(d: Date, min: Date, max: Date) {
  if (d < min) return new Date(min);
  if (d > max) return new Date(max);
  return new Date(d);
}

// subtract a busy block from a list of free slots
function subtractBusy(slots: Slot[], busy: BusyBlock): Slot[] {
  const out: Slot[] = [];
  for (const s of slots) {
    if (busy.end <= s.start || busy.start >= s.end) {
      out.push(s);
      continue;
    }
    if (busy.start > s.start) {
      out.push({ start: s.start, end: new Date(busy.start) });
    }
    if (busy.end < s.end) {
      out.push({ start: new Date(busy.end), end: s.end });
    }
  }
  return out;
}

function intersects(a: { start: Date; end: Date }, b: { start: Date; end: Date }) {
  return a.start < b.end && a.end > b.start;
}

function getCategoryWindowsForDay(catId: number, date: Date, allWindows: CategoryTimeWindow[]): Slot[] {
  const dow = dayOfWeek(date);
  return allWindows
    .filter(w => w.categoryId === catId && jsArray(w.daysOfWeek).includes(dow))
    .map(w => ({
      start: parseHm(w.startTime, date),
      end: parseHm(w.endTime, date),
    }));
}

interface ScheduledTaskBlock {
  taskId: number;
  start: Date;
  end: Date;
  pomodoros: Array<{ start: Date; end: Date; index: number }>;
  breaks: Array<{ start: Date; end: Date }>;
}

export interface PlanResult {
  date: string;
  scheduled: ScheduledTaskBlock[];
  unscheduled: number[];
  busy: Array<{ start: string; end: string; reason: string }>;
}

// Energy bucket of a clock window — used to score energy-match.
// Source of truth: energy_windows table (DB-driven). Settings only contributes
// the optional early deep-work shoulder.
type EnergyBucket = "deep" | "review" | "comms" | "admin" | "physical" | "none";

function energyBucketAt(time: Date, settings: Settings, windows: { startTime: string; endTime: string; energyKey: string }[]): EnergyBucket {
  const t = time.getHours() * 60 + time.getMinutes();
  const tm = (hm: string) => {
    const [h, m] = hm.split(":").map(Number); return h * 60 + m;
  };
  for (const w of windows) {
    if (t >= tm(w.startTime) && t < tm(w.endTime)) {
      // Map energy_key "wrapup" to admin bucket for scoring purposes (admin tasks)
      if (w.energyKey === "wrapup") return "admin";
      if (["deep", "review", "comms", "admin", "physical"].includes(w.energyKey)) return w.energyKey as EnergyBucket;
    }
  }
  if (settings.earlyDeepWork) {
    const deepWin = windows.find(w => w.energyKey === "deep");
    if (deepWin && t >= tm(settings.earlyDeepWorkStart) && t < tm(deepWin.startTime)) return "deep";
  }
  return "none";
}

export function replan(targetDateStr: string): PlanResult {
  const targetDate = new Date(targetDateStr + "T00:00:00");
  const settings = storage.getSettings();
  const categories = storage.listCategories();
  const allWindows = storage.listCategoryTimeWindows();
  const routines = storage.listRoutines();
  const allTasks = storage.listTasks();
  const energyWins = storage.listEnergyWindows();

  // Workday window: optional 8:30 early, then 9:00–18:00
  const workdayStart = settings.earlyDeepWork
    ? parseHm(settings.earlyDeepWorkStart, targetDate)
    : parseHm(settings.workdayStart, targetDate);
  const workdayEnd = parseHm(settings.workdayEnd, targetDate);
  const lunchStart = parseHm(settings.lunchStart, targetDate);
  const lunchEnd = parseHm(settings.lunchEnd, targetDate);

  // Skip non-workdays — return an empty plan
  const dow = dayOfWeek(targetDate);
  const isWorkday = jsArray(settings.workdays).includes(dow);

  let free: Slot[] = isWorkday ? [{ start: new Date(workdayStart), end: new Date(workdayEnd) }] : [];
  if (isWorkday) free = subtractBusy(free, { start: lunchStart, end: lunchEnd, reason: "Lunch" });

  const busyBlocks: BusyBlock[] = isWorkday ? [{ start: lunchStart, end: lunchEnd, reason: "Lunch" }] : [];

  // Outlook events for the day (treat as busy)
  const dayStartIso = (() => { const d = new Date(targetDate); d.setHours(0,0,0,0); return d.toISOString(); })();
  const endOfDay = new Date(targetDate); endOfDay.setHours(23, 59, 59, 999);
  const outlookForDay = storage.listOutlookEventsBetween(dayStartIso, endOfDay.toISOString())
    .filter(e => ymd(new Date(e.startUtc)) === targetDateStr);
  for (const e of outlookForDay) {
    const s = new Date(e.startUtc);
    const en = new Date(e.endUtc);
    free = subtractBusy(free, { start: s, end: en, reason: `Outlook: ${e.subject}` });
    busyBlocks.push({ start: s, end: en, reason: `Outlook: ${e.subject}` });
  }

  // Recurring routines for this day-of-week
  const dayRoutines = routines.filter(r => jsArray(r.daysOfWeek).includes(dow));
  for (const r of dayRoutines) {
    const s = parseHm(r.preferredTime, targetDate);
    const e = new Date(s.getTime() + r.durationMinutes * 60000);
    free = subtractBusy(free, { start: s, end: e, reason: `Routine: ${r.title}` });
    busyBlocks.push({ start: s, end: e, reason: `Routine: ${r.title}` });
  }

  // Locked already-completed/in-progress tasks for today
  const existingScheduledToday = allTasks.filter(t =>
    t.scheduledStart && ymd(new Date(t.scheduledStart)) === targetDateStr &&
    (t.status === "done" || t.status === "in_progress")
  );
  for (const t of existingScheduledToday) {
    const s = new Date(t.scheduledStart!);
    const e = t.scheduledEnd ? new Date(t.scheduledEnd) : new Date(s.getTime() + t.estimatedMinutes * 60000);
    free = subtractBusy(free, { start: s, end: e, reason: `Locked: ${t.title}` });
    busyBlocks.push({ start: s, end: e, reason: `Locked: ${t.title}` });
  }

  // Candidates: tasks needing scheduling
  const lookahead = ymd(new Date(targetDate.getTime() + 86400000 * 7));
  const candidates = allTasks.filter(t => {
    if (!["todo", "scheduled", "snoozed"].includes(t.status)) return false;
    if (!t.dueDate) return t.priority <= 2; // High or Medium
    return t.dueDate <= targetDateStr || t.dueDate <= lookahead;
  });

  function urgencyScore(t: Task): number {
    if (!t.dueDate) return 0;
    const due = new Date(t.dueDate + "T00:00:00");
    const diffDays = Math.round((due.getTime() - targetDate.getTime()) / 86400000);
    if (diffDays < 0) return 50;
    if (diffDays === 0) return 40;
    if (diffDays === 1) return 30;
    if (diffDays <= 3) return 20;
    if (diffDays <= 7) return 10;
    return 5;
  }
  function categoryFor(t: Task): Category | undefined {
    if (!t.projectId) return undefined;
    const project = storage.getProject(t.projectId);
    if (!project) return undefined;
    return categories.find(c => c.id === project.categoryId);
  }
  // Priority on 1-3 scale: High=1 → 75, Medium=2 → 50, Low=3 → 25
  function priorityBonus(p: number): number { return (4 - Math.max(1, Math.min(3, p))) * 25; }
  function categoryPriorityBonus(p: number): number { return (4 - Math.max(1, Math.min(3, p))) * 15; }

  function score(t: Task): number {
    const cat = categoryFor(t);
    const catPriorityB = cat ? categoryPriorityBonus(cat.priority) : 0;
    return priorityBonus(t.priority) + catPriorityB + urgencyScore(t);
  }

  const sorted = [...candidates].sort((a, b) => score(b) - score(a));

  const focusMin = settings.pomodoroFocusMinutes;
  const shortBreak = settings.pomodoroShortBreak;
  const longBreak = settings.pomodoroLongBreak;
  const longEvery = settings.pomodoroLongBreakEvery;

  const placed: ScheduledTaskBlock[] = [];
  const unscheduled: number[] = [];
  let pomodoroCounter = 0;

  function findBestSlot(
    needMin: number,
    prefCatWindows: Slot[],
    energyLevel: string
  ): { slotIndex: number; startInSlot: Date; bonus: number } | null {
    const candidates: Array<{ slotIndex: number; startInSlot: Date; bonus: number }> = [];
    for (let i = 0; i < free.length; i++) {
      const s = free[i];
      const slotMin = minutesBetween(s.start, s.end);
      if (slotMin < needMin) continue;

      // Try multiple candidate start positions inside this slot:
      const starts: Date[] = [new Date(s.start)];
      for (const w of prefCatWindows) {
        if (intersects(s, w)) {
          starts.push(clamp(w.start, s.start, s.end));
        }
      }

      for (const startCandidate of starts) {
        const endCandidate = new Date(startCandidate.getTime() + needMin * 60000);
        if (endCandidate > s.end) continue;
        // bonuses
        let bonus = 0;
        // Cat window match: any overlap of [start,end] with any pref window
        const block = { start: startCandidate, end: endCandidate };
        if (prefCatWindows.some(w => intersects(block, w))) bonus += 25;
        // Energy match: bucket at startCandidate matches energyLevel
        const bucket = energyBucketAt(startCandidate, settings, energyWins);
        if (bucket === energyLevel) bonus += 30;
        candidates.push({ slotIndex: i, startInSlot: startCandidate, bonus });
      }
    }
    if (candidates.length === 0) return null;
    // pick the candidate with the highest bonus, breaking ties by earliest start
    candidates.sort((a, b) => b.bonus - a.bonus || a.startInSlot.getTime() - b.startInSlot.getTime());
    return candidates[0];
  }

  for (const task of sorted) {
    const cat = categoryFor(task);
    const prefCatWindows: Slot[] = cat ? getCategoryWindowsForDay(cat.id, targetDate, allWindows) : [];

    // Build pomodoro block timing
    const totalFocusBreaks: { type: "focus" | "break"; minutes: number }[] = [];
    let localPomCount = pomodoroCounter;
    for (let i = 0; i < task.pomodoros; i++) {
      totalFocusBreaks.push({ type: "focus", minutes: focusMin });
      if (i < task.pomodoros - 1) {
        localPomCount++;
        const isLong = localPomCount % longEvery === 0;
        totalFocusBreaks.push({ type: "break", minutes: isLong ? longBreak : shortBreak });
      }
    }
    const needMin = totalFocusBreaks.reduce((s, b) => s + b.minutes, 0);

    const fit = findBestSlot(needMin, prefCatWindows, task.energyLevel);
    if (!fit) {
      unscheduled.push(task.id);
      continue;
    }

    const { slotIndex, startInSlot } = fit;
    const blockStart = startInSlot;
    const blockEnd = new Date(blockStart.getTime() + needMin * 60000);

    const poms: ScheduledTaskBlock["pomodoros"] = [];
    const breaks: ScheduledTaskBlock["breaks"] = [];
    let cursor = new Date(blockStart);
    let pomIdx = 0;
    for (const seg of totalFocusBreaks) {
      const segEnd = new Date(cursor.getTime() + seg.minutes * 60000);
      if (seg.type === "focus") {
        poms.push({ start: new Date(cursor), end: segEnd, index: pomIdx++ });
      } else {
        breaks.push({ start: new Date(cursor), end: segEnd });
      }
      cursor = segEnd;
    }
    pomodoroCounter += task.pomodoros;

    placed.push({ taskId: task.id, start: blockStart, end: blockEnd, pomodoros: poms, breaks });
    free = subtractBusy(free, { start: blockStart, end: blockEnd, reason: `Task: ${task.title}` });
  }

  // Persist: clear old scheduled times for non-completed tasks for this date, then write new
  for (const t of allTasks) {
    if (t.status === "done" || t.status === "in_progress") continue;
    if (t.scheduledStart && ymd(new Date(t.scheduledStart)) === targetDateStr) {
      storage.updateTask(t.id, {
        scheduledStart: null,
        scheduledEnd: null,
        status: t.status === "scheduled" ? "todo" : t.status,
      });
    }
  }
  for (const block of placed) {
    storage.updateTask(block.taskId, {
      scheduledStart: block.start.toISOString(),
      scheduledEnd: block.end.toISOString(),
      status: "scheduled",
    });
  }

  storage.appendPlanHistory(targetDateStr, {
    placed: placed.map(p => ({ taskId: p.taskId, start: p.start.toISOString(), end: p.end.toISOString() })),
    unscheduled,
    busy: busyBlocks.map(b => ({ start: b.start.toISOString(), end: b.end.toISOString(), reason: b.reason })),
  });

  return {
    date: targetDateStr,
    scheduled: placed,
    unscheduled,
    busy: busyBlocks.map(b => ({ start: b.start.toISOString(), end: b.end.toISOString(), reason: b.reason })),
  };
}
