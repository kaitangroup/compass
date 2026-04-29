import type { Express } from "express";
import { createServer } from "node:http";
import type { Server } from "node:http";
import { storage } from "./storage";
import { replan } from "./scheduler";
import * as graph from "./graph";
import {
  insertCategorySchema, insertCategoryTimeWindowSchema, insertProjectSchema,
  insertTaskSchema, insertRecurringRoutineSchema, insertFocusSessionSchema,
  insertEnergyWindowSchema,
} from "@shared/schema";
import { z } from "zod";
import { fullResetAndSeed } from "./seed";

const SERVER_START_TIME = Date.now();

function safeJSON<T>(text: string | null | undefined, fallback: T): T {
  if (!text) return fallback;
  try { return JSON.parse(text) as T; } catch { return fallback; }
}

export async function registerRoutes(httpServer: Server, app: Express): Promise<Server> {
  // ---------- categories ----------
  app.get("/api/categories", (_req, res) => {
    res.json(storage.listCategories());
  });
  app.post("/api/categories", (req, res) => {
    const data = insertCategorySchema.parse(req.body);
    res.json(storage.createCategory(data));
  });
  app.patch("/api/categories/:id", (req, res) => {
    const id = Number(req.params.id);
    const data = insertCategorySchema.partial().parse(req.body);
    const out = storage.updateCategory(id, data);
    if (!out) return res.status(404).end();
    res.json(out);
  });
  app.delete("/api/categories/:id", (req, res) => {
    storage.deleteCategory(Number(req.params.id));
    res.json({ ok: true });
  });

  // ---------- category time windows ----------
  app.get("/api/category-windows", (req, res) => {
    const catId = req.query.categoryId ? Number(req.query.categoryId) : undefined;
    res.json(storage.listCategoryTimeWindows(catId));
  });
  app.post("/api/category-windows", (req, res) => {
    const data = insertCategoryTimeWindowSchema.parse(req.body);
    res.json(storage.createCategoryTimeWindow(data));
  });
  app.patch("/api/category-windows/:id", (req, res) => {
    const id = Number(req.params.id);
    const data = insertCategoryTimeWindowSchema.partial().parse(req.body);
    const out = storage.updateCategoryTimeWindow(id, data);
    if (!out) return res.status(404).end();
    res.json(out);
  });
  app.delete("/api/category-windows/:id", (req, res) => {
    storage.deleteCategoryTimeWindow(Number(req.params.id));
    res.json({ ok: true });
  });

  // ---------- projects ----------
  app.get("/api/projects", (_req, res) => {
    res.json(storage.listProjects());
  });
  app.get("/api/projects/:id", (req, res) => {
    const p = storage.getProject(Number(req.params.id));
    if (!p) return res.status(404).end();
    res.json(p);
  });
  app.post("/api/projects", (req, res) => {
    const data = insertProjectSchema.parse(req.body);
    res.json(storage.createProject(data));
  });
  app.patch("/api/projects/:id", (req, res) => {
    const id = Number(req.params.id);
    const data = insertProjectSchema.partial().parse(req.body);
    const out = storage.updateProject(id, data);
    if (!out) return res.status(404).end();
    res.json(out);
  });
  app.delete("/api/projects/:id", (req, res) => {
    storage.deleteProject(Number(req.params.id));
    res.json({ ok: true });
  });

  // ---------- tasks ----------
  app.get("/api/tasks", (_req, res) => {
    res.json(storage.listTasks());
  });
  app.get("/api/tasks/:id", (req, res) => {
    const t = storage.getTask(Number(req.params.id));
    if (!t) return res.status(404).end();
    res.json(t);
  });
  app.post("/api/tasks", (req, res) => {
    const data = insertTaskSchema.parse(req.body);
    // compute estimated minutes from pomodoros
    const settings = storage.getSettings();
    const focusM = settings.pomodoroFocusMinutes;
    const shortM = settings.pomodoroShortBreak;
    const est = data.pomodoros * focusM + Math.max(0, data.pomodoros - 1) * shortM;
    res.json(storage.createTask({ ...data, estimatedMinutes: est }));
  });
  app.patch("/api/tasks/:id", (req, res) => {
    const id = Number(req.params.id);
    const data = insertTaskSchema.partial().parse(req.body);
    if (data.pomodoros) {
      const settings = storage.getSettings();
      data.estimatedMinutes = data.pomodoros * settings.pomodoroFocusMinutes
        + Math.max(0, data.pomodoros - 1) * settings.pomodoroShortBreak;
    }
    if (data.status === "done" && !data.completedAt) {
      data.completedAt = new Date().toISOString();
    }
    const out = storage.updateTask(id, data);
    if (!out) return res.status(404).end();
    res.json(out);
  });
  app.delete("/api/tasks/:id", (req, res) => {
    storage.deleteTask(Number(req.params.id));
    res.json({ ok: true });
  });

  // bulk task action
  app.post("/api/tasks/bulk", (req, res) => {
    const schema = z.object({
      ids: z.array(z.number()),
      action: z.enum(["delete", "mark_done", "mark_todo", "snooze"]),
    });
    const { ids, action } = schema.parse(req.body);
    const out: any[] = [];
    for (const id of ids) {
      if (action === "delete") storage.deleteTask(id);
      else if (action === "mark_done") out.push(storage.updateTask(id, { status: "done", completedAt: new Date().toISOString() }));
      else if (action === "mark_todo") out.push(storage.updateTask(id, { status: "todo" }));
      else if (action === "snooze") out.push(storage.updateTask(id, { status: "snoozed" }));
    }
    res.json({ ok: true, items: out });
  });

  // ---------- routines ----------
  app.get("/api/routines", (_req, res) => res.json(storage.listRoutines()));
  app.post("/api/routines", (req, res) => {
    const data = insertRecurringRoutineSchema.parse(req.body);
    res.json(storage.createRoutine(data));
  });
  app.patch("/api/routines/:id", (req, res) => {
    const id = Number(req.params.id);
    const data = insertRecurringRoutineSchema.partial().parse(req.body);
    const out = storage.updateRoutine(id, data);
    if (!out) return res.status(404).end();
    res.json(out);
  });
  app.delete("/api/routines/:id", (req, res) => {
    storage.deleteRoutine(Number(req.params.id));
    res.json({ ok: true });
  });

  // ---------- settings ----------
  app.get("/api/settings", (_req, res) => res.json(storage.getSettings()));
  app.patch("/api/settings", (req, res) => {
    // Validate fields opportunistically; reject unknown keys silently to keep client compatibility.
    const allowedKeys = [
      "workdayStart", "workdayEnd", "workdays",
      "deepWorkStart", "deepWorkEnd", "reviewStart", "reviewEnd",
      "commsStart", "commsEnd", "wrapupStart", "wrapupEnd",
      "earlyDeepWork", "earlyDeepWorkStart", "lunchStart", "lunchEnd",
      "pomodoroFocusMinutes", "pomodoroShortBreak", "pomodoroLongBreak", "pomodoroLongBreakEvery",
      "outlookConnected", "outlookAccessToken", "outlookRefreshToken", "outlookTokenExpiry",
      "outlookCalendarId", "outlookAccount", "azureClientId",
      "theme", "sidebarCollapsed", "defaultLandingPage",
    ];
    const filtered: Record<string, unknown> = {};
    for (const k of allowedKeys) if (k in (req.body ?? {})) filtered[k] = (req.body as any)[k];
    const out = storage.updateSettings(filtered);
    res.json(out);
  });

  // ---------- energy windows ----------
  app.get("/api/energy-windows", (_req, res) => res.json(storage.listEnergyWindows()));
  app.post("/api/energy-windows", (req, res) => {
    const data = insertEnergyWindowSchema.parse(req.body);
    res.json(storage.createEnergyWindow(data));
  });
  app.patch("/api/energy-windows/:id", (req, res) => {
    const id = Number(req.params.id);
    const data = insertEnergyWindowSchema.partial().parse(req.body);
    const out = storage.updateEnergyWindow(id, data);
    if (!out) return res.status(404).end();
    res.json(out);
  });
  app.delete("/api/energy-windows/:id", (req, res) => {
    storage.deleteEnergyWindow(Number(req.params.id));
    res.json({ ok: true });
  });

  // ---------- view state (persisted UI filters / nav) ----------
  app.get("/api/view-state", (_req, res) => {
    const v = storage.getViewState();
    res.json({
      tasksFilters: safeJSON(v.tasksFilters, {}),
      calendarState: safeJSON(v.calendarState, {}),
      reportsState: safeJSON(v.reportsState, {}),
      lastVisitedPath: v.lastVisitedPath,
    });
  });
  app.patch("/api/view-state", (req, res) => {
    const schema = z.object({
      tasksFilters: z.record(z.string(), z.any()).optional(),
      calendarState: z.record(z.string(), z.any()).optional(),
      reportsState: z.record(z.string(), z.any()).optional(),
      lastVisitedPath: z.string().optional(),
    });
    const body = schema.parse(req.body);
    const update: any = {};
    if (body.tasksFilters !== undefined) update.tasksFilters = JSON.stringify(body.tasksFilters);
    if (body.calendarState !== undefined) update.calendarState = JSON.stringify(body.calendarState);
    if (body.reportsState !== undefined) update.reportsState = JSON.stringify(body.reportsState);
    if (body.lastVisitedPath !== undefined) update.lastVisitedPath = body.lastVisitedPath;
    const out = storage.updateViewState(update);
    res.json({
      tasksFilters: safeJSON(out.tasksFilters, {}),
      calendarState: safeJSON(out.calendarState, {}),
      reportsState: safeJSON(out.reportsState, {}),
      lastVisitedPath: out.lastVisitedPath,
    });
  });

  // ---------- admin ----------
  app.post("/api/admin/reset-seed", (_req, res) => {
    fullResetAndSeed();
    res.json({ ok: true, counts: storage.counts() });
  });
  app.post("/api/admin/clear-data", (_req, res) => {
    storage.clearUserData();
    res.json({ ok: true, counts: storage.counts() });
  });

  // ---------- health ----------
  app.get("/api/health", (_req, res) => {
    let dbOk = true;
    try { storage.counts(); } catch { dbOk = false; }
    res.json({
      status: dbOk ? "ok" : "degraded",
      version: process.env.npm_package_version || "1.0.0",
      uptime: Math.round((Date.now() - SERVER_START_TIME) / 1000),
      dbOk,
    });
  });

  // ---------- focus sessions ----------
  app.get("/api/focus-sessions", (req, res) => {
    const start = req.query.start as string | undefined;
    const end = req.query.end as string | undefined;
    if (start && end) return res.json(storage.listFocusSessionsBetween(start, end));
    res.json(storage.listFocusSessions());
  });
  app.post("/api/focus-sessions", (req, res) => {
    const data = insertFocusSessionSchema.parse(req.body);
    res.json(storage.createFocusSession(data));
  });

  // ---------- plan / replan ----------
  app.post("/api/plan/replan", (req, res) => {
    const schema = z.object({ date: z.string() });
    const { date } = schema.parse(req.body);
    const result = replan(date);
    res.json(result);
  });

  // ---------- outlook events (cached / synced) ----------
  app.get("/api/outlook/events", (req, res) => {
    const start = req.query.start as string | undefined;
    const end = req.query.end as string | undefined;
    if (start && end) return res.json(storage.listOutlookEventsBetween(start, end));
    res.json(storage.listOutlookEvents());
  });
  // Save outlook events from frontend (after MSAL fetch). Frontend can just call Graph and POST results here.
  app.post("/api/outlook/sync", (req, res) => {
    const schema = z.object({
      events: z.array(z.object({
        id: z.string(),
        subject: z.string(),
        start: z.object({ dateTime: z.string(), timeZone: z.string().optional() }),
        end: z.object({ dateTime: z.string(), timeZone: z.string().optional() }),
        isAllDay: z.boolean().optional(),
      })),
      replace: z.boolean().optional(),
    });
    const data = schema.parse(req.body);
    if (data.replace) storage.clearOutlookEvents();
    for (const ev of data.events) {
      storage.upsertOutlookEvent({
        outlookId: ev.id,
        subject: ev.subject,
        startUtc: new Date(ev.start.dateTime + (ev.start.dateTime.endsWith("Z") ? "" : "Z")).toISOString(),
        endUtc: new Date(ev.end.dateTime + (ev.end.dateTime.endsWith("Z") ? "" : "Z")).toISOString(),
        isAllDay: !!ev.isAllDay,
      });
    }
    res.json({ ok: true, count: data.events.length });
  });
  app.post("/api/outlook/connection", (req, res) => {
    // frontend reports connection / account info post-MSAL
    const schema = z.object({
      connected: z.boolean(),
      account: z.string().optional(),
      calendarId: z.string().optional(),
    });
    const data = schema.parse(req.body);
    storage.updateSettings({
      outlookConnected: data.connected,
      outlookAccount: data.account || null,
      outlookCalendarId: data.calendarId || null,
    } as any);
    res.json({ ok: true });
  });
  app.post("/api/outlook/disconnect", (_req, res) => {
    storage.updateSettings({
      outlookConnected: false,
      outlookAccount: null,
      outlookAccessToken: null,
      outlookRefreshToken: null,
      outlookCalendarId: null,
    } as any);
    res.json({ ok: true });
  });

  // Server-side push of a task to Outlook (frontend supplies token)
  app.post("/api/outlook/push-task/:taskId", async (req, res) => {
    try {
      const taskId = Number(req.params.taskId);
      const { token, timeZone } = req.body as { token: string; timeZone?: string };
      const task = storage.getTask(taskId);
      if (!task || !task.scheduledStart || !task.scheduledEnd) {
        return res.status(400).json({ error: "Task is not scheduled" });
      }
      const project = task.projectId ? storage.getProject(task.projectId) : undefined;
      const cat = project ? storage.listCategories().find(c => c.id === project.categoryId) : undefined;
      const settings = storage.getSettings();
      const payload = graph.buildTaskEventPayload({
        title: task.title,
        startIso: task.scheduledStart,
        endIso: task.scheduledEnd,
        notes: task.notes ?? undefined,
        pomodoros: task.pomodoros,
        projectName: project?.name,
        category: cat?.name,
        timeZone,
      });
      let result;
      if (task.outlookEventId) {
        result = await graph.patchEvent(token, task.outlookEventId, payload);
      } else {
        result = await graph.createEvent(token, payload, settings.outlookCalendarId || undefined);
        if (result?.id) storage.updateTask(taskId, { outlookEventId: result.id });
      }
      res.json({ ok: true, event: result });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // ICS export per day
  app.get("/api/export/ics", (req, res) => {
    const date = (req.query.date as string) || new Date().toISOString().slice(0, 10);
    const allTasks = storage.listTasks().filter(t =>
      t.scheduledStart && t.scheduledStart.startsWith(date)
    );
    const projects = storage.listProjects();
    const categories = storage.listCategories();
    const lines: string[] = [];
    lines.push("BEGIN:VCALENDAR");
    lines.push("VERSION:2.0");
    lines.push("PRODID:-//Compass//EN");
    lines.push("CALSCALE:GREGORIAN");
    for (const t of allTasks) {
      const project = projects.find(p => p.id === t.projectId);
      const cat = project ? categories.find(c => c.id === project.categoryId) : undefined;
      const fmt = (iso: string) => iso.replace(/[-:]/g, "").replace(/\.\d+/, "");
      lines.push("BEGIN:VEVENT");
      lines.push(`UID:compass-task-${t.id}@compass.local`);
      lines.push(`DTSTART:${fmt(t.scheduledStart!)}`);
      lines.push(`DTEND:${fmt(t.scheduledEnd!)}`);
      lines.push(`SUMMARY:[Compass] ${t.title}${t.pomodoros > 1 ? ` (${t.pomodoros} pomodoros)` : ""}`);
      if (t.notes) lines.push(`DESCRIPTION:${t.notes.replace(/\n/g, "\\n")}`);
      if (cat) lines.push(`CATEGORIES:${cat.name}`);
      lines.push("END:VEVENT");
    }
    lines.push("END:VCALENDAR");
    const out = lines.join("\r\n");
    res.setHeader("Content-Type", "text/calendar; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="compass-${date}.ics"`);
    res.send(out);
  });

  return httpServer;
}
