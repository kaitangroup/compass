import { storage } from "./storage";
import type { InsertTask } from "@shared/schema";

// Each seeder is independent: it runs only when its own table is empty.
// This guarantees that user-deleted data is never re-created on restart.

const DEFAULT_CATEGORIES = [
  { name: "Case Review — Law Firm", color: "#3949AB", icon: "Gavel", priority: 1, sortOrder: 0 },
  { name: "Law Firm", color: "#1E3A5F", icon: "Scale", priority: 1, sortOrder: 1 },
  { name: "Marketing", color: "#D81B60", icon: "Megaphone", priority: 2, sortOrder: 2 },
  { name: "Personal Financial", color: "#059669", icon: "Wallet", priority: 2, sortOrder: 3 },
  { name: "Creating Videos", color: "#7C3AED", icon: "Video", priority: 2, sortOrder: 4 },
  { name: "Administrative", color: "#64748B", icon: "FileText", priority: 3, sortOrder: 5 },
  { name: "Personal", color: "#F59E0B", icon: "Heart", priority: 3, sortOrder: 6 },
  { name: "Mindset Gurus Website", color: "#0D9488", icon: "Globe", priority: 2, sortOrder: 7 },
  { name: "New Business", color: "#EA580C", icon: "Sparkles", priority: 1, sortOrder: 8 },
];

const DEFAULT_ENERGY_WINDOWS = [
  { name: "Deep work", energyKey: "deep", startTime: "09:00", endTime: "13:30", color: "#3B82F6", sortOrder: 0 },
  { name: "Review", energyKey: "review", startTime: "13:30", endTime: "15:30", color: "#8B5CF6", sortOrder: 1 },
  { name: "Communications", energyKey: "comms", startTime: "15:30", endTime: "17:30", color: "#F59E0B", sortOrder: 2 },
  { name: "Wrap-up", energyKey: "wrapup", startTime: "17:30", endTime: "18:00", color: "#94A3B8", sortOrder: 3 },
];

export function seedCategoriesIfEmpty(): boolean {
  const existing = storage.listCategories();
  if (existing.length > 0) return false;

  const cats = DEFAULT_CATEGORIES.map(c => storage.createCategory(c));
  const [caseReview, lawFirm, marketing, personalFin, videos, admin, personal, mindset, newBiz] = cats;

  // Per-category default time windows aligned to the daily rhythm.
  const wkd = "[1,2,3,4,5]";
  const seedWin = (categoryId: number, startTime: string, endTime: string, daysOfWeek = wkd) =>
    storage.createCategoryTimeWindow({ categoryId, startTime, endTime, daysOfWeek });

  seedWin(caseReview.id, "13:30", "15:30");
  seedWin(lawFirm.id, "09:00", "13:30");
  seedWin(marketing.id, "09:00", "13:30");
  seedWin(marketing.id, "15:30", "17:30");
  seedWin(personalFin.id, "13:30", "15:30");
  seedWin(videos.id, "09:00", "13:30");
  seedWin(admin.id, "17:30", "18:00");
  seedWin(admin.id, "15:30", "17:30");
  seedWin(mindset.id, "09:00", "13:30");
  seedWin(newBiz.id, "09:00", "13:30");
  seedWin(personal.id, "06:30", "08:30", "[0,1,2,3,4,5,6]");
  seedWin(personal.id, "18:00", "20:30", "[0,1,2,3,4,5,6]");
  return true;
}

export function seedEnergyWindowsIfEmpty(): boolean {
  const existing = storage.listEnergyWindows();
  if (existing.length > 0) return false;
  for (const w of DEFAULT_ENERGY_WINDOWS) storage.createEnergyWindow(w);
  return true;
}

export function seedRoutinesIfEmpty(): boolean {
  const existing = storage.listRoutines();
  if (existing.length > 0) return false;
  const cats = storage.listCategories();
  const personal = cats.find(c => c.name === "Personal");
  const admin = cats.find(c => c.name === "Administrative");
  if (!personal || !admin) return false;

  storage.createRoutine({ title: "Gym session", categoryId: personal.id, energyLevel: "physical", durationMinutes: 60, daysOfWeek: "[1,3,5]", preferredTime: "07:00" });
  storage.createRoutine({ title: "2-mile walk", categoryId: personal.id, energyLevel: "physical", durationMinutes: 30, daysOfWeek: "[0,1,2,3,4,5,6]", preferredTime: "17:30" });
  storage.createRoutine({ title: "End-of-day inbox triage", categoryId: admin.id, energyLevel: "admin", durationMinutes: 30, daysOfWeek: "[1,2,3,4,5]", preferredTime: "17:30" });
  return true;
}

export function seedSettingsDefaults() {
  // Settings is a singleton; only set energy/workday defaults if not yet customised.
  const s = storage.getSettings();
  // Heuristic: if workdayStart is the bare default and earlyDeepWorkStart is default, settings was never touched.
  const looksFresh = s.workdayStart === "09:00" && s.workdayEnd === "18:00";
  if (looksFresh) {
    storage.updateSettings({
      workdays: "[1,2,3,4,5]",
      lunchStart: "13:00",
      lunchEnd: "13:30",
    } as any);
  }
}

export function seedProjectsAndTasksIfEmpty(): boolean {
  const existingProjects = storage.listProjects();
  const existingTasks = storage.listTasks();
  // Only seed when BOTH are empty — a user with their own projects but no tasks is a real state.
  if (existingProjects.length > 0 || existingTasks.length > 0) return false;

  const cats = storage.listCategories();
  if (cats.length === 0) return false;
  const byName = (n: string) => cats.find(c => c.name === n);
  const caseReview = byName("Case Review — Law Firm")!;
  const lawFirm = byName("Law Firm")!;
  const marketing = byName("Marketing")!;
  const personalFin = byName("Personal Financial")!;
  const videos = byName("Creating Videos")!;
  const admin = byName("Administrative")!;
  const mindset = byName("Mindset Gurus Website")!;
  const newBiz = byName("New Business")!;

  const today = new Date();
  const addDays = (n: number) => {
    const d = new Date(today); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10);
  };

  const projSmithReview = storage.createProject({ categoryId: caseReview.id, name: "Smith avoidance action review", description: "Adversary complaint review — Ch. 7 trustee, S.D. Fla.", priority: 1, status: "active", deadline: addDays(12) });
  const projActiveMatters = storage.createProject({ categoryId: lawFirm.id, name: "Active matters", description: "Day-to-day active client matters", priority: 1, status: "active", deadline: null });
  const projLinkedIn = storage.createProject({ categoryId: marketing.id, name: "LinkedIn thought-leadership", description: "Weekly articles on commercial workout & distressed lending", priority: 2, status: "active", deadline: null });
  const projPodcast = storage.createProject({ categoryId: videos.id, name: "Distressed Lending Podcast", description: "Weekly episodes — recording, editing, publishing", priority: 2, status: "active", deadline: null });
  const projHollyProp = storage.createProject({ categoryId: personalFin.id, name: "Hollywood property — Q2 financials", description: "401 N Federal — rent roll, P&L, treasury", priority: 1, status: "active", deadline: addDays(8) });
  const projMindset = storage.createProject({ categoryId: mindset.id, name: "Mindset Gurus Website launch", description: "New venture — content site featuring leading mindset coaches", priority: 1, status: "active", deadline: addDays(45) });
  const projConcept = storage.createProject({ categoryId: newBiz.id, name: "New venture concept", description: "Early-stage exploration: distressed-asset advisory subsidiary", priority: 1, status: "active", deadline: addDays(20) });
  const projAdmin = storage.createProject({ categoryId: admin.id, name: "Firm administration", description: "Inbox, timesheets, billing, compliance", priority: 3, status: "active", deadline: null });

  const taskSeed: Array<Partial<InsertTask> & { title: string; pomodoros: number; energyLevel: string; priority: number; }> = [
    { title: "Smith avoidance action — review complaint", projectId: projSmithReview.id, pomodoros: 3, priority: 1, energyLevel: "review", dueDate: addDays(2), notes: "Flag any statute of limitations issues." },
    { title: "Smith avoidance action — review exhibits", projectId: projSmithReview.id, pomodoros: 2, priority: 1, energyLevel: "review", dueDate: addDays(4) },
    { title: "Call opposing counsel — Jones matter", projectId: projActiveMatters.id, pomodoros: 1, priority: 2, energyLevel: "comms", dueDate: addDays(1) },
    { title: "Draft motion to dismiss — Acme workout", projectId: projActiveMatters.id, pomodoros: 4, priority: 1, energyLevel: "deep", dueDate: addDays(3) },
    { title: "Draft forbearance amendment markup", projectId: projActiveMatters.id, pomodoros: 2, priority: 1, energyLevel: "deep", dueDate: addDays(2) },
    { title: "Outline LinkedIn article on factoring", projectId: projLinkedIn.id, pomodoros: 2, priority: 2, energyLevel: "deep", dueDate: addDays(5) },
    { title: "Schedule week of social posts", projectId: projLinkedIn.id, pomodoros: 1, priority: 3, energyLevel: "comms", dueDate: addDays(6) },
    { title: "Review treasury ladder", projectId: projHollyProp.id, pomodoros: 2, priority: 2, energyLevel: "review", dueDate: addDays(4) },
    { title: "Update Q2 P&L for properties", projectId: projHollyProp.id, pomodoros: 3, priority: 1, energyLevel: "review", dueDate: addDays(7) },
    { title: "Record podcast intro — distressed lending ep", projectId: projPodcast.id, pomodoros: 2, priority: 2, energyLevel: "deep", dueDate: addDays(3) },
    { title: "Edit episode 12 rough cut", projectId: projPodcast.id, pomodoros: 3, priority: 2, energyLevel: "deep", dueDate: addDays(5) },
    { title: "Inbox triage", projectId: projAdmin.id, pomodoros: 1, priority: 3, energyLevel: "comms", dueDate: addDays(1) },
    { title: "Review staff timesheets", projectId: projAdmin.id, pomodoros: 1, priority: 2, energyLevel: "admin", dueDate: addDays(2) },
    { title: "Wireframe homepage hero", projectId: projMindset.id, pomodoros: 2, priority: 1, energyLevel: "deep", dueDate: addDays(6) },
    { title: "Outline first 3 guru profiles", projectId: projMindset.id, pomodoros: 2, priority: 2, energyLevel: "deep", dueDate: addDays(9) },
    { title: "Draft one-page concept memo", projectId: projConcept.id, pomodoros: 3, priority: 1, energyLevel: "deep", dueDate: addDays(7) },
    { title: "Refill prescription", projectId: null as any, pomodoros: 1, priority: 3, energyLevel: "admin", dueDate: addDays(4) },
    { title: "Renew Florida Bar dues", projectId: projAdmin.id, pomodoros: 1, priority: 2, energyLevel: "admin", dueDate: addDays(9) },
  ];

  for (const t of taskSeed) {
    storage.createTask({
      projectId: t.projectId ?? null,
      title: t.title,
      notes: t.notes ?? "",
      priority: t.priority,
      pomodoros: t.pomodoros,
      estimatedMinutes: t.pomodoros * 25 + Math.max(0, t.pomodoros - 1) * 5,
      energyLevel: t.energyLevel,
      status: "todo",
      dueDate: t.dueDate ?? null,
      scheduledStart: null,
      scheduledEnd: null,
      outlookEventId: null,
      pushToOutlook: true,
      completedAt: null,
      actualMinutes: null,
    } as InsertTask);
  }
  return true;
}

export function seedFocusSessionsIfEmpty(): boolean {
  const existing = storage.listFocusSessions();
  if (existing.length > 0) return false;
  const cats = storage.listCategories();
  if (cats.length === 0) return false;
  const projects = storage.listProjects();
  const caseReview = cats.find(c => c.name === "Case Review — Law Firm");

  const weekdayCats = cats.filter(c => c.name !== "Personal");

  let collected = 0;
  let offset = 1;
  while (collected < 7 && offset < 14) {
    const dt = new Date();
    dt.setDate(dt.getDate() - offset);
    offset++;
    const dow = dt.getDay();
    if (dow === 0 || dow === 6) continue;
    const sessionsToday = 1 + (collected % 2);
    for (let i = 0; i < sessionsToday; i++) {
      const cat = weekdayCats[(collected * 2 + i) % weekdayCats.length];
      const start = new Date(dt);
      start.setHours(9 + i * 2, 0, 0, 0);
      const end = new Date(start);
      end.setMinutes(end.getMinutes() + 25);
      storage.createFocusSession({
        taskId: null,
        categoryId: cat.id,
        projectId: null,
        startedAt: start.toISOString(),
        endedAt: end.toISOString(),
        durationSeconds: 25 * 60,
        completed: true,
      });
    }
    collected++;
  }
  // one completed session from earlier today, if it's a weekday
  const now = new Date();
  if (now.getDay() !== 0 && now.getDay() !== 6 && now.getHours() >= 10 && caseReview) {
    const todayStart = new Date(); todayStart.setHours(9, 0, 0, 0);
    const todayEnd = new Date(todayStart); todayEnd.setMinutes(25);
    const projSmith = projects.find(p => p.categoryId === caseReview.id);
    storage.createFocusSession({
      taskId: null,
      categoryId: caseReview.id,
      projectId: projSmith?.id ?? null,
      startedAt: todayStart.toISOString(),
      endedAt: todayEnd.toISOString(),
      durationSeconds: 25 * 60,
      completed: true,
    });
  }
  return true;
}

/**
 * Run all seeders. Each independently checks if its table is empty.
 * Safe to call on every server start.
 */
export function seedAll(): { categories: boolean; energyWindows: boolean; routines: boolean; projectsTasks: boolean; focusSessions: boolean } {
  const categoriesSeeded = seedCategoriesIfEmpty();
  const energyWindowsSeeded = seedEnergyWindowsIfEmpty();
  seedSettingsDefaults();
  const routinesSeeded = seedRoutinesIfEmpty();
  const projectsTasksSeeded = seedProjectsAndTasksIfEmpty();
  const focusSessionsSeeded = seedFocusSessionsIfEmpty();
  return {
    categories: categoriesSeeded,
    energyWindows: energyWindowsSeeded,
    routines: routinesSeeded,
    projectsTasks: projectsTasksSeeded,
    focusSessions: focusSessionsSeeded,
  };
}

/** Used by /api/admin/reset-seed: wipe everything then re-seed. */
export function fullResetAndSeed() {
  storage.fullReset();
  seedAll();
}
