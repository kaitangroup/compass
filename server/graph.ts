// Microsoft Graph helpers — used server-side via the user's access token.
// We do not perform OAuth on the server; the frontend uses MSAL Browser to obtain
// an access token and passes it to these endpoints (or directly calls Graph from
// browser when CORS allows). These helpers exist for tasks where the backend
// orchestrates: pulling events for the scheduler, pushing scheduled tasks as events.

const GRAPH = "https://graph.microsoft.com/v1.0";

async function gFetch(token: string, url: string, init: RequestInit = {}) {
  const res = await fetch(GRAPH + url, {
    ...init,
    headers: {
      ...(init.headers || {}),
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json",
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Graph ${res.status}: ${text}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

export async function listCalendars(token: string) {
  return gFetch(token, "/me/calendars");
}

export async function getCalendarView(token: string, startIso: string, endIso: string, calendarId?: string) {
  const path = calendarId
    ? `/me/calendars/${calendarId}/calendarView`
    : `/me/calendar/calendarView`;
  return gFetch(token, `${path}?startDateTime=${encodeURIComponent(startIso)}&endDateTime=${encodeURIComponent(endIso)}&$top=200`);
}

export async function createEvent(token: string, payload: any, calendarId?: string) {
  const path = calendarId ? `/me/calendars/${calendarId}/events` : `/me/events`;
  return gFetch(token, path, { method: "POST", body: JSON.stringify(payload) });
}

export async function patchEvent(token: string, eventId: string, payload: any) {
  return gFetch(token, `/me/events/${eventId}`, { method: "PATCH", body: JSON.stringify(payload) });
}

export async function deleteEvent(token: string, eventId: string) {
  return gFetch(token, `/me/events/${eventId}`, { method: "DELETE" });
}

export async function getMe(token: string) {
  return gFetch(token, "/me");
}

export function buildTaskEventPayload(opts: {
  title: string;
  startIso: string;
  endIso: string;
  notes?: string;
  pomodoros?: number;
  projectName?: string;
  category?: string;
  timeZone?: string;
}) {
  const subj = `[Compass] ${opts.title}${opts.pomodoros ? ` (${opts.pomodoros} 🍅)` : ""}`;
  const tz = opts.timeZone || "UTC";
  const bodyLines = [
    opts.notes || "",
    "",
    opts.projectName ? `Project: ${opts.projectName}` : "",
    opts.category ? `Category: ${opts.category}` : "",
    opts.pomodoros ? `Pomodoros: ${opts.pomodoros}` : "",
  ].filter(Boolean);
  return {
    subject: subj,
    body: { contentType: "text", content: bodyLines.join("\n") },
    start: { dateTime: opts.startIso.replace("Z", ""), timeZone: tz },
    end: { dateTime: opts.endIso.replace("Z", ""), timeZone: tz },
    categories: ["Compass"],
    showAs: "busy",
  };
}
