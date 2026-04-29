import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// ---------------- categories ----------------
export const categories = sqliteTable("categories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  color: text("color").notNull(), // hex
  icon: text("icon").notNull().default("Folder"),
  priority: integer("priority").notNull().default(3), // 1-5 category weight
  sortOrder: integer("sort_order").notNull().default(0),
});
export const insertCategorySchema = createInsertSchema(categories).omit({ id: true });
export type Category = typeof categories.$inferSelect;
export type InsertCategory = z.infer<typeof insertCategorySchema>;

// ---------------- category time windows ----------------
export const categoryTimeWindows = sqliteTable("category_time_windows", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  categoryId: integer("category_id").notNull(),
  startTime: text("start_time").notNull(), // HH:MM
  endTime: text("end_time").notNull(),     // HH:MM
  daysOfWeek: text("days_of_week").notNull().default("[1,2,3,4,5]"), // JSON array
});
export const insertCategoryTimeWindowSchema = createInsertSchema(categoryTimeWindows).omit({ id: true });
export type CategoryTimeWindow = typeof categoryTimeWindows.$inferSelect;
export type InsertCategoryTimeWindow = z.infer<typeof insertCategoryTimeWindowSchema>;

// ---------------- projects ----------------
export const projects = sqliteTable("projects", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  categoryId: integer("category_id").notNull(),
  name: text("name").notNull(),
  description: text("description").default(""),
  priority: integer("priority").notNull().default(3),
  status: text("status").notNull().default("active"), // active|on_hold|done|archived
  deadline: text("deadline"), // ISO date string nullable
  createdAt: text("created_at").notNull(),
});
export const insertProjectSchema = createInsertSchema(projects).omit({ id: true, createdAt: true });
export type Project = typeof projects.$inferSelect;
export type InsertProject = z.infer<typeof insertProjectSchema>;

// ---------------- tasks ----------------
export const tasks = sqliteTable("tasks", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  projectId: integer("project_id"),
  title: text("title").notNull(),
  notes: text("notes").default(""),
  priority: integer("priority").notNull().default(3),
  pomodoros: integer("pomodoros").notNull().default(1),
  estimatedMinutes: integer("estimated_minutes").notNull().default(25),
  energyLevel: text("energy_level").notNull().default("shallow"), // deep|shallow|admin|physical
  status: text("status").notNull().default("todo"), // todo|scheduled|in_progress|done|skipped|snoozed
  dueDate: text("due_date"),
  scheduledStart: text("scheduled_start"),
  scheduledEnd: text("scheduled_end"),
  outlookEventId: text("outlook_event_id"),
  pushToOutlook: integer("push_to_outlook", { mode: "boolean" }).notNull().default(true),
  completedAt: text("completed_at"),
  actualMinutes: integer("actual_minutes"),
  createdAt: text("created_at").notNull(),
});
export const insertTaskSchema = createInsertSchema(tasks).omit({ id: true, createdAt: true });
export type Task = typeof tasks.$inferSelect;
export type InsertTask = z.infer<typeof insertTaskSchema>;

// ---------------- settings (singleton row id=1) ----------------
export const settings = sqliteTable("settings", {
  id: integer("id").primaryKey(),
  workdayStart: text("workday_start").notNull().default("09:00"),
  workdayEnd: text("workday_end").notNull().default("18:00"),
  workdays: text("workdays").notNull().default("[1,2,3,4,5]"),
  // Energy windows (the user's daily rhythm)
  deepWorkStart: text("deep_work_start").notNull().default("09:00"),
  deepWorkEnd: text("deep_work_end").notNull().default("13:30"),
  reviewStart: text("review_start").notNull().default("13:30"),
  reviewEnd: text("review_end").notNull().default("15:30"),
  commsStart: text("comms_start").notNull().default("15:30"),
  commsEnd: text("comms_end").notNull().default("17:30"),
  wrapupStart: text("wrapup_start").notNull().default("17:30"),
  wrapupEnd: text("wrapup_end").notNull().default("18:00"),
  earlyDeepWork: integer("early_deep_work", { mode: "boolean" }).notNull().default(false),
  earlyDeepWorkStart: text("early_deep_work_start").notNull().default("08:30"),
  lunchStart: text("lunch_start").notNull().default("13:00"),
  lunchEnd: text("lunch_end").notNull().default("13:30"),
  pomodoroFocusMinutes: integer("pomodoro_focus_minutes").notNull().default(25),
  pomodoroShortBreak: integer("pomodoro_short_break").notNull().default(5),
  pomodoroLongBreak: integer("pomodoro_long_break").notNull().default(15),
  pomodoroLongBreakEvery: integer("pomodoro_long_break_every").notNull().default(4),
  outlookConnected: integer("outlook_connected", { mode: "boolean" }).notNull().default(false),
  outlookAccessToken: text("outlook_access_token"),
  outlookRefreshToken: text("outlook_refresh_token"),
  outlookTokenExpiry: text("outlook_token_expiry"),
  outlookCalendarId: text("outlook_calendar_id"),
  outlookAccount: text("outlook_account"),
  azureClientId: text("azure_client_id").default(""),
  // UI preferences (persisted)
  theme: text("theme").notNull().default("system"), // light|dark|system
  sidebarCollapsed: integer("sidebar_collapsed", { mode: "boolean" }).notNull().default(false),
  defaultLandingPage: text("default_landing_page").notNull().default("/"),
});
export const insertSettingsSchema = createInsertSchema(settings);
export type Settings = typeof settings.$inferSelect;

// ---------------- energy windows (daily rhythm bands) ----------------
export const energyWindows = sqliteTable("energy_windows", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  energyKey: text("energy_key").notNull(), // deep|review|comms|admin|wrapup
  startTime: text("start_time").notNull(),
  endTime: text("end_time").notNull(),
  color: text("color").notNull().default("#94A3B8"),
  sortOrder: integer("sort_order").notNull().default(0),
});
export const insertEnergyWindowSchema = createInsertSchema(energyWindows).omit({ id: true });
export type EnergyWindow = typeof energyWindows.$inferSelect;
export type InsertEnergyWindow = z.infer<typeof insertEnergyWindowSchema>;

// ---------------- view state (persisted UI filter / nav state) ----------------
// Singleton row id=1 — JSON columns per page so we can evolve without migrations.
export const viewState = sqliteTable("view_state", {
  id: integer("id").primaryKey(),
  tasksFilters: text("tasks_filters").notNull().default("{}"),    // {search,status,category,project,priority}
  calendarState: text("calendar_state").notNull().default("{}"),  // {view,anchorDate}
  reportsState: text("reports_state").notNull().default("{}"),    // {rangeStart,rangeEnd}
  lastVisitedPath: text("last_visited_path").notNull().default("/"),
});
export type ViewState = typeof viewState.$inferSelect;

// ---------------- recurring routines ----------------
export const recurringRoutines = sqliteTable("recurring_routines", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  categoryId: integer("category_id").notNull(),
  energyLevel: text("energy_level").notNull().default("physical"),
  durationMinutes: integer("duration_minutes").notNull().default(30),
  daysOfWeek: text("days_of_week").notNull().default("[1,2,3,4,5]"),
  preferredTime: text("preferred_time").notNull().default("08:00"),
});
export const insertRecurringRoutineSchema = createInsertSchema(recurringRoutines).omit({ id: true });
export type RecurringRoutine = typeof recurringRoutines.$inferSelect;
export type InsertRecurringRoutine = z.infer<typeof insertRecurringRoutineSchema>;

// ---------------- focus sessions ----------------
export const focusSessions = sqliteTable("focus_sessions", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  taskId: integer("task_id"),
  categoryId: integer("category_id"),
  projectId: integer("project_id"),
  startedAt: text("started_at").notNull(),
  endedAt: text("ended_at").notNull(),
  durationSeconds: integer("duration_seconds").notNull(),
  completed: integer("completed", { mode: "boolean" }).notNull().default(true),
});
export const insertFocusSessionSchema = createInsertSchema(focusSessions).omit({ id: true });
export type FocusSession = typeof focusSessions.$inferSelect;
export type InsertFocusSession = z.infer<typeof insertFocusSessionSchema>;

// ---------------- plan history ----------------
export const planHistory = sqliteTable("plan_history", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  date: text("date").notNull(), // YYYY-MM-DD
  snapshot: text("snapshot").notNull(),
  createdAt: text("created_at").notNull(),
});
export type PlanHistory = typeof planHistory.$inferSelect;

// ---------------- outlook events cache ----------------
export const outlookEvents = sqliteTable("outlook_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  outlookId: text("outlook_id").notNull().unique(),
  subject: text("subject").notNull(),
  startUtc: text("start_utc").notNull(),
  endUtc: text("end_utc").notNull(),
  isAllDay: integer("is_all_day", { mode: "boolean" }).notNull().default(false),
  fetchedAt: text("fetched_at").notNull(),
});
export type OutlookEvent = typeof outlookEvents.$inferSelect;
