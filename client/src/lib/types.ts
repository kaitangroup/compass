export type Category = {
  id: number;
  name: string;
  color: string;
  icon: string;
  priority: number;
  sortOrder: number;
};

export type CategoryTimeWindow = {
  id: number;
  categoryId: number;
  startTime: string;
  endTime: string;
  daysOfWeek: string;
};

export type Project = {
  id: number;
  categoryId: number;
  name: string;
  description: string | null;
  priority: number;
  status: "active" | "on_hold" | "done" | "archived";
  deadline: string | null;
  createdAt: string;
};

export type Task = {
  id: number;
  projectId: number | null;
  title: string;
  notes: string | null;
  priority: number;
  pomodoros: number;
  estimatedMinutes: number;
  energyLevel: "deep" | "review" | "comms" | "admin" | "physical";
  status: "todo" | "scheduled" | "in_progress" | "done" | "skipped" | "snoozed";
  dueDate: string | null;
  scheduledStart: string | null;
  scheduledEnd: string | null;
  outlookEventId: string | null;
  pushToOutlook: boolean;
  completedAt: string | null;
  actualMinutes: number | null;
  createdAt: string;
};

export type Settings = {
  id: number;
  workdayStart: string;
  workdayEnd: string;
  workdays: string;
  deepWorkStart: string;
  deepWorkEnd: string;
  reviewStart: string;
  reviewEnd: string;
  commsStart: string;
  commsEnd: string;
  wrapupStart: string;
  wrapupEnd: string;
  earlyDeepWork: boolean;
  earlyDeepWorkStart: string;
  lunchStart: string;
  lunchEnd: string;
  pomodoroFocusMinutes: number;
  pomodoroShortBreak: number;
  pomodoroLongBreak: number;
  pomodoroLongBreakEvery: number;
  outlookConnected: boolean;
  outlookAccessToken: string | null;
  outlookRefreshToken: string | null;
  outlookTokenExpiry: string | null;
  outlookCalendarId: string | null;
  outlookAccount: string | null;
  azureClientId: string | null;
  theme: "light" | "dark" | "system";
  sidebarCollapsed: boolean;
  defaultLandingPage: string;
};

export type EnergyWindow = {
  id: number;
  name: string;
  energyKey: "deep" | "review" | "comms" | "admin" | "wrapup" | string;
  startTime: string;
  endTime: string;
  color: string;
  sortOrder: number;
};

export type ViewState = {
  tasksFilters: { search?: string; status?: string; category?: string; project?: string; priority?: string };
  calendarState: { view?: "week" | "month"; anchorDate?: string };
  reportsState: { rangeStart?: string; rangeEnd?: string };
  lastVisitedPath: string;
};

export type RecurringRoutine = {
  id: number;
  title: string;
  categoryId: number;
  energyLevel: string;
  durationMinutes: number;
  daysOfWeek: string;
  preferredTime: string;
};

export type FocusSession = {
  id: number;
  taskId: number | null;
  categoryId: number | null;
  projectId: number | null;
  startedAt: string;
  endedAt: string;
  durationSeconds: number;
  completed: boolean;
};

export type OutlookEvent = {
  id: number;
  outlookId: string;
  subject: string;
  startUtc: string;
  endUtc: string;
  isAllDay: boolean;
  fetchedAt: string;
};
