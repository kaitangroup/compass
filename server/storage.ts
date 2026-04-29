import {
  categories, categoryTimeWindows, projects, tasks, settings, recurringRoutines,
  focusSessions, planHistory, outlookEvents, energyWindows, viewState,
  type Category, type CategoryTimeWindow, type Project, type Task, type Settings,
  type RecurringRoutine, type FocusSession, type PlanHistory, type OutlookEvent,
  type EnergyWindow, type ViewState,
  type InsertCategory, type InsertCategoryTimeWindow, type InsertProject, type InsertTask,
  type InsertRecurringRoutine, type InsertFocusSession, type InsertEnergyWindow,
} from "@shared/schema";
import { drizzle } from "drizzle-orm/better-sqlite3";
import Database from "better-sqlite3";
import { eq, and, sql, inArray, gte, lte, isNull } from "drizzle-orm";
import path from "node:path";
import fs from "node:fs";

// Resolve DB path from env, ensure parent directory exists.
const DB_PATH = process.env.DATABASE_URL || "data.db";
try {
  const dir = path.dirname(path.resolve(DB_PATH));
  if (dir && !fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
} catch { /* ignore — db open will surface errors */ }

const sqlite = new Database(DB_PATH);
// WAL is critical for concurrent reads/writes durability in production.
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("synchronous = NORMAL");
sqlite.pragma("foreign_keys = ON");

export const db = drizzle(sqlite);
export const rawDb = sqlite;

// Initialize tables (idempotent — Drizzle has no migrations runner; use raw DDL)
function ensureSchema() {
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      color TEXT NOT NULL,
      icon TEXT NOT NULL DEFAULT 'Folder',
      priority INTEGER NOT NULL DEFAULT 3,
      sort_order INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS category_time_windows (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      days_of_week TEXT NOT NULL DEFAULT '[1,2,3,4,5]'
    );
    CREATE TABLE IF NOT EXISTS projects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      priority INTEGER NOT NULL DEFAULT 3,
      status TEXT NOT NULL DEFAULT 'active',
      deadline TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS tasks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id INTEGER,
      title TEXT NOT NULL,
      notes TEXT DEFAULT '',
      priority INTEGER NOT NULL DEFAULT 3,
      pomodoros INTEGER NOT NULL DEFAULT 1,
      estimated_minutes INTEGER NOT NULL DEFAULT 25,
      energy_level TEXT NOT NULL DEFAULT 'shallow',
      status TEXT NOT NULL DEFAULT 'todo',
      due_date TEXT,
      scheduled_start TEXT,
      scheduled_end TEXT,
      outlook_event_id TEXT,
      push_to_outlook INTEGER NOT NULL DEFAULT 1,
      completed_at TEXT,
      actual_minutes INTEGER,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY,
      workday_start TEXT NOT NULL DEFAULT '09:00',
      workday_end TEXT NOT NULL DEFAULT '18:00',
      workdays TEXT NOT NULL DEFAULT '[1,2,3,4,5]',
      deep_work_start TEXT NOT NULL DEFAULT '09:00',
      deep_work_end TEXT NOT NULL DEFAULT '13:30',
      review_start TEXT NOT NULL DEFAULT '13:30',
      review_end TEXT NOT NULL DEFAULT '15:30',
      comms_start TEXT NOT NULL DEFAULT '15:30',
      comms_end TEXT NOT NULL DEFAULT '17:30',
      wrapup_start TEXT NOT NULL DEFAULT '17:30',
      wrapup_end TEXT NOT NULL DEFAULT '18:00',
      early_deep_work INTEGER NOT NULL DEFAULT 0,
      early_deep_work_start TEXT NOT NULL DEFAULT '08:30',
      lunch_start TEXT NOT NULL DEFAULT '13:00',
      lunch_end TEXT NOT NULL DEFAULT '13:30',
      pomodoro_focus_minutes INTEGER NOT NULL DEFAULT 25,
      pomodoro_short_break INTEGER NOT NULL DEFAULT 5,
      pomodoro_long_break INTEGER NOT NULL DEFAULT 15,
      pomodoro_long_break_every INTEGER NOT NULL DEFAULT 4,
      outlook_connected INTEGER NOT NULL DEFAULT 0,
      outlook_access_token TEXT,
      outlook_refresh_token TEXT,
      outlook_token_expiry TEXT,
      outlook_calendar_id TEXT,
      outlook_account TEXT,
      azure_client_id TEXT DEFAULT '',
      theme TEXT NOT NULL DEFAULT 'system',
      sidebar_collapsed INTEGER NOT NULL DEFAULT 0,
      default_landing_page TEXT NOT NULL DEFAULT '/'
    );
    CREATE TABLE IF NOT EXISTS recurring_routines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category_id INTEGER NOT NULL,
      energy_level TEXT NOT NULL DEFAULT 'physical',
      duration_minutes INTEGER NOT NULL DEFAULT 30,
      days_of_week TEXT NOT NULL DEFAULT '[1,2,3,4,5]',
      preferred_time TEXT NOT NULL DEFAULT '08:00'
    );
    CREATE TABLE IF NOT EXISTS focus_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      task_id INTEGER,
      category_id INTEGER,
      project_id INTEGER,
      started_at TEXT NOT NULL,
      ended_at TEXT NOT NULL,
      duration_seconds INTEGER NOT NULL,
      completed INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS plan_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      snapshot TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS outlook_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      outlook_id TEXT NOT NULL UNIQUE,
      subject TEXT NOT NULL,
      start_utc TEXT NOT NULL,
      end_utc TEXT NOT NULL,
      is_all_day INTEGER NOT NULL DEFAULT 0,
      fetched_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS energy_windows (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      energy_key TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT '#94A3B8',
      sort_order INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS view_state (
      id INTEGER PRIMARY KEY,
      tasks_filters TEXT NOT NULL DEFAULT '{}',
      calendar_state TEXT NOT NULL DEFAULT '{}',
      reports_state TEXT NOT NULL DEFAULT '{}',
      last_visited_path TEXT NOT NULL DEFAULT '/'
    );
  `);

  // Backfill new settings columns on existing DBs (idempotent).
  const ensureCol = (table: string, col: string, decl: string) => {
    const cols = sqlite.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
    if (!cols.some((c) => c.name === col)) {
      sqlite.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${decl}`);
    }
  };
  ensureCol("settings", "theme", "TEXT NOT NULL DEFAULT 'system'");
  ensureCol("settings", "sidebar_collapsed", "INTEGER NOT NULL DEFAULT 0");
  ensureCol("settings", "default_landing_page", "TEXT NOT NULL DEFAULT '/'");
}
ensureSchema();

// --------- helpers ---------
const nowIso = () => new Date().toISOString();

export const storage = {
  // categories
  listCategories: (): Category[] =>
    db.select().from(categories).orderBy(categories.sortOrder).all(),
  getCategory: (id: number): Category | undefined =>
    db.select().from(categories).where(eq(categories.id, id)).get(),
  createCategory: (data: InsertCategory): Category =>
    db.insert(categories).values(data).returning().get(),
  updateCategory: (id: number, data: Partial<InsertCategory>): Category | undefined =>
    db.update(categories).set(data).where(eq(categories.id, id)).returning().get(),
  deleteCategory: (id: number) => {
    db.delete(categoryTimeWindows).where(eq(categoryTimeWindows.categoryId, id)).run();
    return db.delete(categories).where(eq(categories.id, id)).run();
  },

  // category time windows
  listCategoryTimeWindows: (categoryId?: number): CategoryTimeWindow[] => {
    const q = db.select().from(categoryTimeWindows);
    return (categoryId !== undefined
      ? q.where(eq(categoryTimeWindows.categoryId, categoryId))
      : q
    ).all();
  },
  createCategoryTimeWindow: (data: InsertCategoryTimeWindow): CategoryTimeWindow =>
    db.insert(categoryTimeWindows).values(data).returning().get(),
  updateCategoryTimeWindow: (id: number, data: Partial<InsertCategoryTimeWindow>): CategoryTimeWindow | undefined =>
    db.update(categoryTimeWindows).set(data).where(eq(categoryTimeWindows.id, id)).returning().get(),
  deleteCategoryTimeWindow: (id: number) =>
    db.delete(categoryTimeWindows).where(eq(categoryTimeWindows.id, id)).run(),

  // energy windows
  listEnergyWindows: (): EnergyWindow[] =>
    db.select().from(energyWindows).orderBy(energyWindows.sortOrder).all(),
  createEnergyWindow: (data: InsertEnergyWindow): EnergyWindow =>
    db.insert(energyWindows).values(data).returning().get(),
  updateEnergyWindow: (id: number, data: Partial<InsertEnergyWindow>): EnergyWindow | undefined =>
    db.update(energyWindows).set(data).where(eq(energyWindows.id, id)).returning().get(),
  deleteEnergyWindow: (id: number) =>
    db.delete(energyWindows).where(eq(energyWindows.id, id)).run(),

  // projects
  listProjects: (): Project[] =>
    db.select().from(projects).orderBy(projects.priority).all(),
  getProject: (id: number): Project | undefined =>
    db.select().from(projects).where(eq(projects.id, id)).get(),
  createProject: (data: InsertProject): Project =>
    db.insert(projects).values({ ...data, createdAt: nowIso() }).returning().get(),
  updateProject: (id: number, data: Partial<InsertProject>): Project | undefined =>
    db.update(projects).set(data).where(eq(projects.id, id)).returning().get(),
  deleteProject: (id: number) =>
    db.delete(projects).where(eq(projects.id, id)).run(),

  // tasks
  listTasks: (): Task[] =>
    db.select().from(tasks).orderBy(tasks.priority).all(),
  getTask: (id: number): Task | undefined =>
    db.select().from(tasks).where(eq(tasks.id, id)).get(),
  createTask: (data: InsertTask): Task =>
    db.insert(tasks).values({ ...data, createdAt: nowIso() }).returning().get(),
  updateTask: (id: number, data: Partial<InsertTask>): Task | undefined =>
    db.update(tasks).set(data).where(eq(tasks.id, id)).returning().get(),
  deleteTask: (id: number) =>
    db.delete(tasks).where(eq(tasks.id, id)).run(),

  // settings
  getSettings: (): Settings => {
    const row = db.select().from(settings).where(eq(settings.id, 1)).get();
    if (row) return row;
    db.insert(settings).values({ id: 1 } as any).run();
    return db.select().from(settings).where(eq(settings.id, 1)).get()!;
  },
  updateSettings: (data: Partial<Settings>): Settings => {
    storage.getSettings();
    db.update(settings).set(data).where(eq(settings.id, 1)).run();
    return storage.getSettings();
  },

  // recurring
  listRoutines: (): RecurringRoutine[] => db.select().from(recurringRoutines).all(),
  createRoutine: (data: InsertRecurringRoutine): RecurringRoutine =>
    db.insert(recurringRoutines).values(data).returning().get(),
  updateRoutine: (id: number, data: Partial<InsertRecurringRoutine>): RecurringRoutine | undefined =>
    db.update(recurringRoutines).set(data).where(eq(recurringRoutines.id, id)).returning().get(),
  deleteRoutine: (id: number) =>
    db.delete(recurringRoutines).where(eq(recurringRoutines.id, id)).run(),

  // focus sessions
  listFocusSessions: (): FocusSession[] =>
    db.select().from(focusSessions).all(),
  listFocusSessionsBetween: (startIso: string, endIso: string): FocusSession[] =>
    db.select().from(focusSessions)
      .where(and(gte(focusSessions.startedAt, startIso), lte(focusSessions.startedAt, endIso)))
      .all(),
  createFocusSession: (data: InsertFocusSession): FocusSession =>
    db.insert(focusSessions).values(data).returning().get(),

  // outlook events
  listOutlookEvents: (): OutlookEvent[] => db.select().from(outlookEvents).all(),
  listOutlookEventsBetween: (startIso: string, endIso: string): OutlookEvent[] =>
    db.select().from(outlookEvents)
      .where(and(gte(outlookEvents.startUtc, startIso), lte(outlookEvents.startUtc, endIso)))
      .all(),
  upsertOutlookEvent: (e: { outlookId: string; subject: string; startUtc: string; endUtc: string; isAllDay: boolean; }) => {
    const existing = db.select().from(outlookEvents).where(eq(outlookEvents.outlookId, e.outlookId)).get();
    if (existing) {
      return db.update(outlookEvents)
        .set({ ...e, fetchedAt: nowIso() })
        .where(eq(outlookEvents.outlookId, e.outlookId))
        .returning().get();
    }
    return db.insert(outlookEvents).values({ ...e, fetchedAt: nowIso() }).returning().get();
  },
  clearOutlookEvents: () => db.delete(outlookEvents).run(),

  // plan history
  appendPlanHistory: (date: string, snapshot: any) =>
    db.insert(planHistory).values({ date, snapshot: JSON.stringify(snapshot), createdAt: nowIso() }).returning().get(),

  // view state (singleton)
  getViewState: (): ViewState => {
    const row = db.select().from(viewState).where(eq(viewState.id, 1)).get();
    if (row) return row;
    db.insert(viewState).values({ id: 1 } as any).run();
    return db.select().from(viewState).where(eq(viewState.id, 1)).get()!;
  },
  updateViewState: (data: Partial<ViewState>): ViewState => {
    storage.getViewState();
    db.update(viewState).set(data).where(eq(viewState.id, 1)).run();
    return storage.getViewState();
  },

  // counts (admin / health)
  counts: () => ({
    categories: db.select({ id: categories.id }).from(categories).all().length,
    projects: db.select({ id: projects.id }).from(projects).all().length,
    tasks: db.select({ id: tasks.id }).from(tasks).all().length,
    routines: db.select({ id: recurringRoutines.id }).from(recurringRoutines).all().length,
    energyWindows: db.select({ id: energyWindows.id }).from(energyWindows).all().length,
    focusSessions: db.select({ id: focusSessions.id }).from(focusSessions).all().length,
    categoryTimeWindows: db.select({ id: categoryTimeWindows.id }).from(categoryTimeWindows).all().length,
  }),

  // admin: clear user data (keeps categories, settings, routines, energy_windows)
  clearUserData: () => {
    db.delete(focusSessions).run();
    db.delete(tasks).run();
    db.delete(projects).run();
    db.delete(planHistory).run();
    db.delete(outlookEvents).run();
  },

  // admin: full reset (everything except settings.id row, which is re-initialised)
  fullReset: () => {
    db.delete(focusSessions).run();
    db.delete(tasks).run();
    db.delete(projects).run();
    db.delete(planHistory).run();
    db.delete(outlookEvents).run();
    db.delete(categoryTimeWindows).run();
    db.delete(categories).run();
    db.delete(recurringRoutines).run();
    db.delete(energyWindows).run();
    db.delete(viewState).run();
    // reset settings to defaults by deleting + recreating row 1
    db.delete(settings).run();
    storage.getSettings();
  },

  closeDb: () => {
    try { sqlite.close(); } catch { /* ignore */ }
  },
};
