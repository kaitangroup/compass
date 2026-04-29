/**
 * Compass smoke test — exercises every public API endpoint against a running server.
 *
 * Usage:
 *   tsx scripts/smoke-test.ts            # Defaults to http://localhost:5000
 *   BASE_URL=http://x:5000 tsx scripts/smoke-test.ts
 *
 * Exits 0 on success, 1 on any failure.
 */
const BASE = process.env.BASE_URL ?? "http://localhost:5000";

let pass = 0;
let fail = 0;
const failures: string[] = [];

async function req(method: string, path: string, body?: any): Promise<any> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    throw new Error(`${method} ${path} → ${res.status}: ${typeof data === "string" ? data : JSON.stringify(data)}`);
  }
  return data;
}

async function step(name: string, fn: () => Promise<void>) {
  try {
    await fn();
    console.log(`  \x1b[32m✓\x1b[0m ${name}`);
    pass++;
  } catch (e: any) {
    console.log(`  \x1b[31m✗\x1b[0m ${name}: ${e.message}`);
    failures.push(`${name}: ${e.message}`);
    fail++;
  }
}

async function main() {
  console.log(`\nCompass smoke test → ${BASE}\n`);

  // --- Health check ---
  await step("GET /api/health", async () => {
    const h = await req("GET", "/api/health");
    if (h.status !== "ok") throw new Error(`Status was '${h.status}'`);
    if (typeof h.uptime !== "number") throw new Error("No uptime");
    if (!h.dbOk) throw new Error("DB not OK");
  });

  // --- Read endpoints ---
  await step("GET /api/categories", async () => {
    const cats = await req("GET", "/api/categories");
    if (!Array.isArray(cats)) throw new Error("Not array");
  });
  await step("GET /api/projects", async () => {
    const ps = await req("GET", "/api/projects");
    if (!Array.isArray(ps)) throw new Error("Not array");
  });
  await step("GET /api/tasks", async () => {
    const ts = await req("GET", "/api/tasks");
    if (!Array.isArray(ts)) throw new Error("Not array");
  });
  await step("GET /api/settings", async () => {
    const s = await req("GET", "/api/settings");
    if (!s || typeof s.workdayStart !== "string") throw new Error("Missing settings");
  });
  await step("GET /api/routines", async () => {
    const rs = await req("GET", "/api/routines");
    if (!Array.isArray(rs)) throw new Error("Not array");
  });
  await step("GET /api/category-windows", async () => {
    const ws = await req("GET", "/api/category-windows");
    if (!Array.isArray(ws)) throw new Error("Not array");
  });
  await step("GET /api/focus-sessions", async () => {
    const fs = await req("GET", "/api/focus-sessions");
    if (!Array.isArray(fs)) throw new Error("Not array");
  });
  await step("GET /api/energy-windows", async () => {
    const es = await req("GET", "/api/energy-windows");
    if (!Array.isArray(es)) throw new Error("Not array");
  });
  await step("GET /api/view-state", async () => {
    const v = await req("GET", "/api/view-state");
    if (!v) throw new Error("Empty view state");
  });
  await step("GET /api/outlook/events", async () => {
    const e = await req("GET", "/api/outlook/events");
    if (!Array.isArray(e)) throw new Error("Not array");
  });

  // --- CRUD: category ---
  let testCategoryId: number | null = null;
  await step("POST /api/categories (create)", async () => {
    const c = await req("POST", "/api/categories", {
      name: "Smoke Test Category",
      color: "#ff0000",
      icon: "test",
      priority: 2,
      sortOrder: 99,
    });
    if (!c?.id) throw new Error("No id");
    testCategoryId = c.id;
  });
  await step("PATCH /api/categories/:id", async () => {
    if (!testCategoryId) throw new Error("Need category");
    const c = await req("PATCH", `/api/categories/${testCategoryId}`, { name: "Smoke Test (updated)" });
    if (c.name !== "Smoke Test (updated)") throw new Error("Update did not stick");
  });

  // --- CRUD: project ---
  let testProjectId: number | null = null;
  await step("POST /api/projects (create)", async () => {
    if (!testCategoryId) throw new Error("Need category");
    const p = await req("POST", "/api/projects", {
      name: "Smoke Test Project",
      categoryId: testCategoryId,
      priority: 2,
      status: "active",
    });
    if (!p?.id) throw new Error("No id");
    testProjectId = p.id;
  });

  // --- CRUD: task ---
  let testTaskId: number | null = null;
  await step("POST /api/tasks (create)", async () => {
    if (!testProjectId) throw new Error("Need project");
    const t = await req("POST", "/api/tasks", {
      title: "Smoke test task",
      projectId: testProjectId,
      priority: 1,
      pomodoros: 1,
      estimatedMinutes: 25,
      energyLevel: "deep",
      status: "todo",
    });
    if (!t?.id) throw new Error("No id");
    testTaskId = t.id;
  });
  await step("PATCH /api/tasks/:id", async () => {
    if (!testTaskId) throw new Error("Need task");
    const t = await req("PATCH", `/api/tasks/${testTaskId}`, { title: "Smoke test task (updated)" });
    if (t.title !== "Smoke test task (updated)") throw new Error("Update did not stick");
  });

  // --- Energy window CRUD ---
  let testWindowId: number | null = null;
  await step("POST /api/energy-windows", async () => {
    const w = await req("POST", "/api/energy-windows", {
      name: "Smoke Window",
      energyKey: "deep",
      startTime: "09:00",
      endTime: "10:00",
      color: "#00ff00",
      sortOrder: 99,
    });
    if (!w?.id) throw new Error("No id");
    testWindowId = w.id;
  });
  await step("PATCH /api/energy-windows/:id", async () => {
    if (!testWindowId) throw new Error("Need window");
    const w = await req("PATCH", `/api/energy-windows/${testWindowId}`, { name: "Smoke Window (updated)" });
    if (w.name !== "Smoke Window (updated)") throw new Error("Update did not stick");
  });

  // --- View state PATCH ---
  await step("PATCH /api/view-state", async () => {
    const v = await req("PATCH", "/api/view-state", {
      tasksFilters: { search: "smoke", status: "open" },
      lastVisitedPath: "/tasks",
    });
    if (v.lastVisitedPath !== "/tasks") throw new Error("Update did not stick");
  });

  // --- Settings PATCH (should accept theme, sidebarCollapsed) ---
  await step("PATCH /api/settings (theme)", async () => {
    const s = await req("PATCH", "/api/settings", { theme: "dark" });
    if (s.theme !== "dark") throw new Error(`theme is '${s.theme}'`);
  });

  // --- Focus session create ---
  await step("POST /api/focus-sessions", async () => {
    const now = new Date();
    const start = new Date(now.getTime() - 25 * 60 * 1000).toISOString();
    const end = now.toISOString();
    const fs = await req("POST", "/api/focus-sessions", {
      taskId: testTaskId,
      categoryId: testCategoryId,
      projectId: testProjectId,
      startedAt: start,
      endedAt: end,
      durationSeconds: 1500,
      completed: true,
    });
    if (!fs?.id) throw new Error("No id");
  });

  // --- Replan ---
  await step("POST /api/plan/replan", async () => {
    const today = new Date().toISOString().slice(0, 10);
    const r = await req("POST", "/api/plan/replan", { date: today });
    if (!Array.isArray(r.scheduled) || !Array.isArray(r.unscheduled)) throw new Error("Bad replan response");
  });

  // --- Cleanup ---
  await step("DELETE /api/tasks/:id", async () => {
    if (!testTaskId) throw new Error("Need task");
    await req("DELETE", `/api/tasks/${testTaskId}`);
  });
  await step("DELETE /api/projects/:id", async () => {
    if (!testProjectId) throw new Error("Need project");
    await req("DELETE", `/api/projects/${testProjectId}`);
  });
  await step("DELETE /api/categories/:id", async () => {
    if (!testCategoryId) throw new Error("Need category");
    await req("DELETE", `/api/categories/${testCategoryId}`);
  });
  await step("DELETE /api/energy-windows/:id", async () => {
    if (!testWindowId) throw new Error("Need window");
    await req("DELETE", `/api/energy-windows/${testWindowId}`);
  });

  // --- Summary ---
  console.log(`\n  ${pass} passed, ${fail} failed.\n`);
  if (fail > 0) {
    console.log("Failures:");
    for (const f of failures) console.log("  -", f);
    process.exit(1);
  }
}

main().catch((e) => {
  console.error("Smoke test crashed:", e);
  process.exit(1);
});
