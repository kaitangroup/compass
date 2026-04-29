import { useEffect, useState } from "react";
import {
  useSettings, useUpdateSettings, useCategories, useCreateCategory, useUpdateCategory, useDeleteCategory,
  useRoutines, useCreateRoutine, useDeleteRoutine, useCategoryWindows, useCreateCategoryWindow, useDeleteCategoryWindow,
  useEnergyWindows, useCreateEnergyWindow, useUpdateEnergyWindow, useDeleteEnergyWindow,
  useResetSeed, useClearData, useHealth,
} from "@/lib/api";
import { CATEGORY_PALETTE } from "@/lib/colors";
import { CategoryDot } from "@/components/CategoryDot";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Plus, Trash2, Link as LinkIcon, Unlink, RefreshCw, Info, Save } from "lucide-react";
import { connectOutlook, syncOutlookNow, disconnectOutlook } from "@/lib/outlook";
import { useToast } from "@/hooks/use-toast";
import type { Settings, Category, EnergyWindow } from "@/lib/types";
import { useTheme } from "@/lib/theme";

export default function SettingsPage() {
  return (
    <div className="px-4 md:px-8 py-6 md:py-8 max-w-[1100px] mx-auto">
      <div className="mb-5">
        <div className="text-xs uppercase tracking-[0.14em] text-muted-foreground mb-1">Configuration</div>
        <h1 className="text-xl font-semibold tracking-tight">Settings</h1>
      </div>

      <Tabs defaultValue="rhythm" className="space-y-5">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="rhythm" data-testid="tab-rhythm">Daily rhythm</TabsTrigger>
          <TabsTrigger value="categories" data-testid="tab-categories">Categories</TabsTrigger>
          <TabsTrigger value="pomodoro" data-testid="tab-pomodoro">Pomodoro</TabsTrigger>
          <TabsTrigger value="routines" data-testid="tab-routines">Routines</TabsTrigger>
          <TabsTrigger value="outlook" data-testid="tab-outlook">Outlook</TabsTrigger>
          <TabsTrigger value="appearance" data-testid="tab-appearance">Appearance</TabsTrigger>
          <TabsTrigger value="advanced" data-testid="tab-advanced">Advanced</TabsTrigger>
        </TabsList>

        <TabsContent value="rhythm"><RhythmSection /></TabsContent>
        <TabsContent value="categories"><CategoriesSection /></TabsContent>
        <TabsContent value="pomodoro"><PomodoroSection /></TabsContent>
        <TabsContent value="routines"><RoutinesSection /></TabsContent>
        <TabsContent value="outlook"><OutlookSection /></TabsContent>
        <TabsContent value="appearance"><AppearanceSection /></TabsContent>
        <TabsContent value="advanced"><AdvancedSection /></TabsContent>
      </Tabs>
    </div>
  );
}

function RhythmSection() {
  const { data: settings } = useSettings();
  const update = useUpdateSettings();
  const { data: energyWindows = [] } = useEnergyWindows();
  const createWin = useCreateEnergyWindow();
  const updateWin = useUpdateEnergyWindow();
  const deleteWin = useDeleteEnergyWindow();
  const { toast } = useToast();
  const [draft, setDraft] = useState<Partial<Settings>>({});
  const [winDrafts, setWinDrafts] = useState<Record<number, Partial<EnergyWindow>>>({});
  const [adding, setAdding] = useState(false);
  const [newWin, setNewWin] = useState<Partial<EnergyWindow>>({
    name: "", energyKey: "deep", startTime: "09:00", endTime: "10:30", color: "#3B82F6", sortOrder: energyWindows.length,
  });

  useEffect(() => { setDraft({}); }, [settings?.id]);
  const v = (k: keyof Settings) => (draft[k] !== undefined ? draft[k] : (settings as any)?.[k]) as any;
  const set = (k: keyof Settings, val: any) => setDraft(s => ({ ...s, [k]: val }));

  if (!settings) return <Card className="p-5">Loading…</Card>;

  async function save() {
    if (Object.keys(draft).length === 0) { toast({ title: "Nothing to save" }); return; }
    await update.mutateAsync(draft);
    setDraft({});
    toast({ title: "Rhythm saved" });
  }

  function setWinField(id: number, field: keyof EnergyWindow, val: any) {
    setWinDrafts(s => ({ ...s, [id]: { ...(s[id] ?? {}), [field]: val } }));
  }
  async function saveWin(w: EnergyWindow) {
    const d = winDrafts[w.id];
    if (!d) return;
    await updateWin.mutateAsync({ id: w.id, data: d });
    setWinDrafts(s => { const next = { ...s }; delete next[w.id]; return next; });
    toast({ title: "Window saved" });
  }
  async function addWin() {
    if (!newWin.name?.trim()) { toast({ title: "Name required", variant: "destructive" }); return; }
    await createWin.mutateAsync({ ...newWin, sortOrder: energyWindows.length });
    setNewWin({ name: "", energyKey: "deep", startTime: "09:00", endTime: "10:30", color: "#3B82F6", sortOrder: 0 });
    setAdding(false);
    toast({ title: "Window added" });
  }

  const sorted = [...energyWindows].sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wider mb-1">Working hours</h2>
        <p className="text-xs text-muted-foreground mb-4">Mon – Fri only. Weekends are off.</p>
        <div className="grid grid-cols-2 gap-3 max-w-md">
          <div><Label>Start</Label><Input type="time" value={v("workdayStart")} onChange={(e) => set("workdayStart", e.target.value)} data-testid="input-workday-start" /></div>
          <div><Label>End</Label><Input type="time" value={v("workdayEnd")} onChange={(e) => set("workdayEnd", e.target.value)} data-testid="input-workday-end" /></div>
        </div>
        <div className="mt-5 pt-5 border-t border-border space-y-3">
          <div className="flex items-center gap-3">
            <Switch checked={!!v("earlyDeepWork")} onCheckedChange={(b) => set("earlyDeepWork", b)} data-testid="switch-early-deep" />
            <div>
              <Label className="cursor-pointer">Allow early deep-work start</Label>
              <p className="text-xs text-muted-foreground">When on, deep-work tasks may be scheduled from {v("earlyDeepWorkStart")} on weekdays.</p>
            </div>
          </div>
          {v("earlyDeepWork") && (
            <div className="max-w-[160px]">
              <Label>Earliest start</Label>
              <Input type="time" value={v("earlyDeepWorkStart")} onChange={(e) => set("earlyDeepWorkStart", e.target.value)} />
            </div>
          )}
        </div>
        <div className="mt-5 pt-5 border-t border-border">
          <h3 className="text-sm font-medium mb-2">Lunch break</h3>
          <div className="grid grid-cols-2 gap-3 max-w-md">
            <Input type="time" value={v("lunchStart")} onChange={(e) => set("lunchStart", e.target.value)} />
            <Input type="time" value={v("lunchEnd")} onChange={(e) => set("lunchEnd", e.target.value)} />
          </div>
        </div>
        <div className="mt-5 flex justify-end">
          <Button onClick={save} disabled={Object.keys(draft).length === 0 || update.isPending} data-testid="button-save-rhythm">
            <Save className="size-4 mr-1" /> Save
          </Button>
        </div>
      </Card>

      <Card className="p-5">
        <div className="flex items-center justify-between mb-1">
          <h2 className="text-sm font-semibold uppercase tracking-wider">Energy windows</h2>
          <Button size="sm" onClick={() => setAdding(true)} data-testid="button-add-energy-window">
            <Plus className="size-4 mr-1" /> Add window
          </Button>
        </div>
        <p className="text-xs text-muted-foreground mb-4">Tasks are matched to windows by energy level (deep / review / comms / admin / wrapup). Order = sortOrder.</p>

        <div className="space-y-3">
          {sorted.length === 0 && !adding && (
            <p className="text-sm text-muted-foreground italic">No energy windows. Add one to define when your focus types happen.</p>
          )}
          {sorted.map(w => {
            const e = { ...w, ...(winDrafts[w.id] ?? {}) } as EnergyWindow;
            const dirty = !!winDrafts[w.id];
            return (
              <div key={w.id} className="rounded-md border border-border p-3 grid grid-cols-1 md:grid-cols-[1fr_120px_110px_110px_120px_auto] gap-2 items-end" data-testid={`energy-window-${w.id}`}>
                <div>
                  <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">Name</Label>
                  <Input value={e.name} onChange={(ev) => setWinField(w.id, "name", ev.target.value)} />
                </div>
                <div>
                  <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">Energy</Label>
                  <Select value={e.energyKey} onValueChange={(val) => setWinField(w.id, "energyKey", val)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="deep">Deep</SelectItem>
                      <SelectItem value="review">Review</SelectItem>
                      <SelectItem value="comms">Comms</SelectItem>
                      <SelectItem value="admin">Admin</SelectItem>
                      <SelectItem value="wrapup">Wrap-up</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">Start</Label>
                  <Input type="time" value={e.startTime} onChange={(ev) => setWinField(w.id, "startTime", ev.target.value)} />
                </div>
                <div>
                  <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">End</Label>
                  <Input type="time" value={e.endTime} onChange={(ev) => setWinField(w.id, "endTime", ev.target.value)} />
                </div>
                <div>
                  <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">Color</Label>
                  <div className="flex items-center gap-1.5">
                    <span className="size-6 rounded ring-1 ring-black/10 dark:ring-white/15" style={{ background: e.color }} />
                    <Input value={e.color} onChange={(ev) => setWinField(w.id, "color", ev.target.value)} className="font-mono text-xs" />
                  </div>
                </div>
                <div className="flex flex-col gap-1">
                  <Button size="sm" disabled={!dirty} onClick={() => saveWin(w)} data-testid={`button-save-window-${w.id}`}>Save</Button>
                  <Button size="sm" variant="ghost" className="text-destructive" onClick={() => {
                    if (confirm(`Delete window "${w.name}"?`)) { deleteWin.mutate(w.id); toast({ title: "Window deleted" }); }
                  }} data-testid={`button-delete-window-${w.id}`}>
                    <Trash2 className="size-3.5 mr-1" /> Delete
                  </Button>
                </div>
              </div>
            );
          })}

          {adding && (
            <div className="rounded-md border-2 border-dashed border-border p-3 grid grid-cols-1 md:grid-cols-[1fr_120px_110px_110px_120px_auto] gap-2 items-end anim-slide-up">
              <div>
                <Label>Name</Label>
                <Input value={newWin.name} onChange={(ev) => setNewWin(s => ({ ...s, name: ev.target.value }))} placeholder="e.g. Deep work" autoFocus />
              </div>
              <div>
                <Label>Energy</Label>
                <Select value={newWin.energyKey} onValueChange={(val) => setNewWin(s => ({ ...s, energyKey: val }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="deep">Deep</SelectItem>
                    <SelectItem value="review">Review</SelectItem>
                    <SelectItem value="comms">Comms</SelectItem>
                    <SelectItem value="admin">Admin</SelectItem>
                    <SelectItem value="wrapup">Wrap-up</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div><Label>Start</Label><Input type="time" value={newWin.startTime} onChange={(ev) => setNewWin(s => ({ ...s, startTime: ev.target.value }))} /></div>
              <div><Label>End</Label><Input type="time" value={newWin.endTime} onChange={(ev) => setNewWin(s => ({ ...s, endTime: ev.target.value }))} /></div>
              <div><Label>Color</Label><Input value={newWin.color} onChange={(ev) => setNewWin(s => ({ ...s, color: ev.target.value }))} className="font-mono text-xs" /></div>
              <div className="flex gap-1">
                <Button size="sm" onClick={addWin}>Add</Button>
                <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>Cancel</Button>
              </div>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}

function AppearanceSection() {
  const { preference, setPreference } = useTheme();
  const { data: settings } = useSettings();
  const update = useUpdateSettings();
  const { toast } = useToast();
  if (!settings) return <Card className="p-5">Loading…</Card>;

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wider mb-3">Theme</h2>
        <div className="max-w-xs">
          <Select value={preference} onValueChange={(v) => setPreference(v as any)}>
            <SelectTrigger data-testid="select-theme"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="light">Light</SelectItem>
              <SelectItem value="dark">Dark</SelectItem>
              <SelectItem value="system">Follow system</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </Card>
      <Card className="p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wider mb-3">Sidebar</h2>
        <div className="flex items-center gap-3">
          <Switch checked={!!settings.sidebarCollapsed} onCheckedChange={(b) => {
            update.mutate({ sidebarCollapsed: b } as any);
            toast({ title: b ? "Sidebar collapsed by default" : "Sidebar expanded by default" });
          }} data-testid="switch-sidebar-collapsed" />
          <Label>Collapse sidebar by default</Label>
        </div>
      </Card>
      <Card className="p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wider mb-3">Default landing page</h2>
        <div className="max-w-xs">
          <Select value={settings.defaultLandingPage || "/"} onValueChange={(v) => {
            update.mutate({ defaultLandingPage: v } as any);
            toast({ title: "Landing page updated" });
          }}>
            <SelectTrigger data-testid="select-landing"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="/">Today</SelectItem>
              <SelectItem value="/projects">Projects</SelectItem>
              <SelectItem value="/tasks">Tasks</SelectItem>
              <SelectItem value="/calendar">Calendar</SelectItem>
              <SelectItem value="/reports">Reports</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </Card>
    </div>
  );
}

function AdvancedSection() {
  const reset = useResetSeed();
  const clear = useClearData();
  const { data: health } = useHealth();
  const { toast } = useToast();

  async function doReset() {
    if (!confirm("Reset to sample data? This wipes all your data and seeds the original sample categories, projects, and tasks.")) return;
    try {
      const res = await reset.mutateAsync();
      toast({ title: "Database reset", description: `Seeded ${JSON.stringify(res.counts)}` });
    } catch (e: any) {
      toast({ title: "Reset failed", description: String(e.message || e), variant: "destructive" });
    }
  }
  async function doClear() {
    if (!confirm("Clear ALL data? This wipes everything (including settings and energy windows). The app will be empty until you add things back.")) return;
    try {
      const res = await clear.mutateAsync();
      toast({ title: "Data cleared", description: `Removed ${JSON.stringify(res.removed)}` });
    } catch (e: any) {
      toast({ title: "Clear failed", description: String(e.message || e), variant: "destructive" });
    }
  }

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wider mb-3">Server status</h2>
        {health ? (
          <div className="text-sm space-y-1 font-mono">
            <div>Status: <span className={health.status === "ok" ? "text-emerald-500" : "text-destructive"}>{health.status}</span></div>
            <div>Version: {health.version}</div>
            <div>Uptime: {Math.floor(health.uptime / 60)}m {Math.floor(health.uptime % 60)}s</div>
            <div>DB: {health.dbOk ? "healthy" : "unreachable"}</div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Checking…</p>
        )}
      </Card>

      <Card className="p-5 border-destructive/30">
        <h2 className="text-sm font-semibold uppercase tracking-wider mb-1 text-destructive">Danger zone</h2>
        <p className="text-xs text-muted-foreground mb-4">These actions modify your database and cannot be undone.</p>
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3 rounded border border-border p-3">
            <div>
              <div className="text-sm font-medium">Reset to sample data</div>
              <p className="text-xs text-muted-foreground">Wipes all data and re-seeds the original demo categories, projects, tasks, and energy windows.</p>
            </div>
            <Button variant="outline" onClick={doReset} disabled={reset.isPending} data-testid="button-reset-seed">
              <RefreshCw className={`size-4 mr-1 ${reset.isPending ? "animate-spin" : ""}`} /> Reset
            </Button>
          </div>
          <div className="flex items-center justify-between gap-3 rounded border border-border p-3">
            <div>
              <div className="text-sm font-medium">Clear all data</div>
              <p className="text-xs text-muted-foreground">Removes everything, including settings. The app starts completely empty.</p>
            </div>
            <Button variant="destructive" onClick={doClear} disabled={clear.isPending} data-testid="button-clear-data">
              <Trash2 className="size-4 mr-1" /> Clear
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}

function CategoriesSection() {
  const { data: categories = [] } = useCategories();
  const { data: windows = [] } = useCategoryWindows();
  const create = useCreateCategory();
  const update = useUpdateCategory();
  const del = useDeleteCategory();
  const createWin = useCreateCategoryWindow();
  const delWin = useDeleteCategoryWindow();
  const { toast } = useToast();

  const [editing, setEditing] = useState<Record<number, Partial<Category>>>({});
  const [adding, setAdding] = useState(false);
  const [newCat, setNewCat] = useState<Partial<Category>>({ name: "", color: CATEGORY_PALETTE[0], priority: 2 });

  function getEdited(c: Category) { return { ...c, ...editing[c.id] } as Category; }
  function setField(id: number, field: keyof Category, val: any) {
    setEditing(s => ({ ...s, [id]: { ...(s[id] ?? {}), [field]: val } }));
  }
  async function saveCat(c: Category) {
    if (!editing[c.id]) return;
    await update.mutateAsync({ id: c.id, data: editing[c.id] });
    setEditing(s => { const next = { ...s }; delete next[c.id]; return next; });
    toast({ title: "Category saved" });
  }
  async function addCat() {
    if (!newCat.name?.trim()) return;
    await create.mutateAsync(newCat);
    setNewCat({ name: "", color: CATEGORY_PALETTE[0], priority: 2 });
    setAdding(false);
    toast({ title: "Category added" });
  }

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wider">Categories</h2>
            <p className="text-xs text-muted-foreground">Edit, recolor, set priority. Add time windows to bias scheduling.</p>
          </div>
          <Button size="sm" onClick={() => setAdding(true)} data-testid="button-add-category">
            <Plus className="size-4 mr-1" /> Add
          </Button>
        </div>

        <div className="space-y-3">
          {categories.map(c => {
            const e = getEdited(c);
            const dirty = !!editing[c.id];
            const myWindows = windows.filter(w => w.categoryId === c.id);
            return (
              <div key={c.id} className="rounded-md border border-border p-3" data-testid={`category-row-${c.id}`}>
                <div className="grid grid-cols-1 md:grid-cols-[1fr_140px_120px_auto] gap-2 items-start">
                  <div>
                    <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">Name</Label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        title="Pick color"
                        className="size-6 rounded-full ring-1 ring-black/10 dark:ring-white/15"
                        style={{ background: e.color }}
                        onClick={() => {
                          const idx = CATEGORY_PALETTE.indexOf(e.color);
                          const next = CATEGORY_PALETTE[(idx + 1) % CATEGORY_PALETTE.length];
                          setField(c.id, "color", next);
                        }}
                      />
                      <Input value={e.name} onChange={(ev) => setField(c.id, "name", ev.target.value)} />
                    </div>
                    <div className="mt-2 flex flex-wrap gap-1">
                      {CATEGORY_PALETTE.map(col => (
                        <button key={col} type="button"
                          onClick={() => setField(c.id, "color", col)}
                          className={`size-5 rounded-full ring-1 ring-black/10 dark:ring-white/15 ${e.color === col ? "ring-2 ring-foreground" : ""}`}
                          style={{ background: col }}
                          aria-label={col}
                        />
                      ))}
                    </div>
                  </div>
                  <div>
                    <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">Priority</Label>
                    <Select value={String(e.priority)} onValueChange={(v) => setField(c.id, "priority", Number(v))}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">1 — High</SelectItem>
                        <SelectItem value="2">2 — Medium</SelectItem>
                        <SelectItem value="3">3 — Low</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">Color hex</Label>
                    <Input value={e.color} onChange={(ev) => setField(c.id, "color", ev.target.value)} className="font-mono text-xs" />
                  </div>
                  <div className="flex flex-col gap-1 md:items-end pt-5">
                    <Button size="sm" disabled={!dirty} onClick={() => saveCat(c)} data-testid={`button-save-category-${c.id}`}>Save</Button>
                    <Button size="sm" variant="ghost" className="text-destructive" onClick={() => {
                      if (confirm(`Delete category "${c.name}"? Projects will need re-categorization.`)) {
                        del.mutate(c.id); toast({ title: "Category deleted" });
                      }
                    }}>
                      <Trash2 className="size-3.5 mr-1" /> Delete
                    </Button>
                  </div>
                </div>

                {/* Time windows */}
                <div className="mt-3 pt-3 border-t border-border">
                  <div className="flex items-center justify-between mb-2">
                    <Label className="text-[10px] uppercase tracking-wider text-muted-foreground">Preferred time windows</Label>
                    <AddWindowButton categoryId={c.id} onCreate={async (data) => {
                      await createWin.mutateAsync(data);
                      toast({ title: "Window added" });
                    }} />
                  </div>
                  {myWindows.length === 0 ? (
                    <p className="text-xs text-muted-foreground italic">No windows. Tasks won't get a category-window bonus during scheduling.</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {myWindows.map(w => (
                        <Badge key={w.id} variant="outline" className="gap-1 pr-1">
                          <span className="font-mono text-[10px]">{w.startTime} – {w.endTime}</span>
                          <button onClick={() => delWin.mutate(w.id)} className="hover:bg-destructive/20 rounded-full p-0.5">
                            <Trash2 className="size-2.5" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {adding && (
            <div className="rounded-md border-2 border-dashed border-border p-3 anim-slide-up">
              <div className="grid grid-cols-1 md:grid-cols-[1fr_140px_auto] gap-2 items-end">
                <div>
                  <Label>Name</Label>
                  <Input value={newCat.name} onChange={(e) => setNewCat(s => ({ ...s, name: e.target.value }))} placeholder="e.g. New Category" autoFocus />
                  <div className="mt-2 flex flex-wrap gap-1">
                    {CATEGORY_PALETTE.map(col => (
                      <button key={col} type="button"
                        onClick={() => setNewCat(s => ({ ...s, color: col }))}
                        className={`size-5 rounded-full ring-1 ring-black/10 dark:ring-white/15 ${newCat.color === col ? "ring-2 ring-foreground" : ""}`}
                        style={{ background: col }}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <Label>Priority</Label>
                  <Select value={String(newCat.priority)} onValueChange={(v) => setNewCat(s => ({ ...s, priority: Number(v) }))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">1 — High</SelectItem>
                      <SelectItem value="2">2 — Medium</SelectItem>
                      <SelectItem value="3">3 — Low</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex gap-1">
                  <Button size="sm" onClick={addCat} disabled={!newCat.name?.trim()}>Add</Button>
                  <Button size="sm" variant="ghost" onClick={() => setAdding(false)}>Cancel</Button>
                </div>
              </div>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}

function AddWindowButton({ categoryId, onCreate }: { categoryId: number; onCreate: (data: any) => void }) {
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("13:30");
  const [days, setDays] = useState("[1,2,3,4,5]");

  if (!open) {
    return <Button variant="ghost" size="sm" onClick={() => setOpen(true)}><Plus className="size-3 mr-1" /> Add window</Button>;
  }
  return (
    <div className="flex items-end gap-1.5">
      <div><Label className="text-[10px]">Start</Label><Input type="time" value={start} onChange={(e) => setStart(e.target.value)} className="w-[110px]" /></div>
      <div><Label className="text-[10px]">End</Label><Input type="time" value={end} onChange={(e) => setEnd(e.target.value)} className="w-[110px]" /></div>
      <Button size="sm" onClick={() => {
        onCreate({ categoryId, startTime: start, endTime: end, daysOfWeek: days });
        setOpen(false);
      }}>Add</Button>
      <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
    </div>
  );
}

function PomodoroSection() {
  const { data: settings } = useSettings();
  const update = useUpdateSettings();
  const { toast } = useToast();
  const [draft, setDraft] = useState<Partial<Settings>>({});
  if (!settings) return <Card className="p-5">Loading…</Card>;
  const v = (k: keyof Settings) => (draft[k] !== undefined ? draft[k] : (settings as any)?.[k]) as any;
  const set = (k: keyof Settings, val: any) => setDraft(s => ({ ...s, [k]: val }));
  async function save() {
    await update.mutateAsync(draft);
    setDraft({});
    toast({ title: "Pomodoro defaults saved" });
  }

  return (
    <Card className="p-5">
      <h2 className="text-sm font-semibold uppercase tracking-wider mb-1">Pomodoro defaults</h2>
      <p className="text-xs text-muted-foreground mb-4">Used by the timer + scheduler.</p>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div><Label>Focus (min)</Label><Input type="number" min={5} max={90} value={v("pomodoroFocusMinutes")} onChange={(e) => set("pomodoroFocusMinutes", Number(e.target.value))} data-testid="input-focus-min" /></div>
        <div><Label>Short break</Label><Input type="number" min={1} max={30} value={v("pomodoroShortBreak")} onChange={(e) => set("pomodoroShortBreak", Number(e.target.value))} /></div>
        <div><Label>Long break</Label><Input type="number" min={5} max={45} value={v("pomodoroLongBreak")} onChange={(e) => set("pomodoroLongBreak", Number(e.target.value))} /></div>
        <div><Label>Long every</Label><Input type="number" min={2} max={8} value={v("pomodoroLongBreakEvery")} onChange={(e) => set("pomodoroLongBreakEvery", Number(e.target.value))} /></div>
      </div>
      <div className="mt-4">
        <Button onClick={save} disabled={Object.keys(draft).length === 0 || update.isPending}><Save className="size-4 mr-1" /> Save</Button>
      </div>
    </Card>
  );
}

function RoutinesSection() {
  const { data: routines = [] } = useRoutines();
  const { data: categories = [] } = useCategories();
  const create = useCreateRoutine();
  const del = useDeleteRoutine();
  const { toast } = useToast();
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<any>({
    title: "", categoryId: categories[0]?.id ?? 1, energyLevel: "physical",
    durationMinutes: 30, daysOfWeek: "[1,2,3,4,5]", preferredTime: "07:00",
  });

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider">Recurring routines</h2>
          <p className="text-xs text-muted-foreground">Held as busy blocks during scheduling — gym, walks, inbox triage, etc.</p>
        </div>
        <Button size="sm" onClick={() => setAdding(true)}><Plus className="size-4 mr-1" /> Add</Button>
      </div>
      <div className="space-y-2">
        {routines.length === 0 && !adding && <p className="text-sm text-muted-foreground italic">No routines yet.</p>}
        {routines.map(r => (
          <div key={r.id} className="rounded-md border border-border p-3 flex items-center gap-3">
            <div className="flex-1">
              <div className="text-sm font-medium">{r.title}</div>
              <div className="text-xs text-muted-foreground">{r.preferredTime} · {r.durationMinutes}min · {r.energyLevel}</div>
            </div>
            <Button variant="ghost" size="icon" onClick={() => { del.mutate(r.id); toast({ title: "Routine removed" }); }}>
              <Trash2 className="size-4" />
            </Button>
          </div>
        ))}
        {adding && (
          <div className="rounded-md border-2 border-dashed border-border p-3 anim-slide-up grid grid-cols-1 md:grid-cols-2 gap-2">
            <div><Label>Title</Label><Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="e.g. Gym session" /></div>
            <div>
              <Label>Category</Label>
              <Select value={String(draft.categoryId)} onValueChange={(v) => setDraft({ ...draft, categoryId: Number(v) })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{categories.map(c => <SelectItem key={c.id} value={String(c.id)}>{c.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>Time</Label><Input type="time" value={draft.preferredTime} onChange={(e) => setDraft({ ...draft, preferredTime: e.target.value })} /></div>
            <div><Label>Duration (min)</Label><Input type="number" value={draft.durationMinutes} onChange={(e) => setDraft({ ...draft, durationMinutes: Number(e.target.value) })} /></div>
            <div className="md:col-span-2 flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setAdding(false)}>Cancel</Button>
              <Button size="sm" onClick={async () => {
                if (!draft.title.trim()) return;
                await create.mutateAsync(draft);
                setDraft({ ...draft, title: "" });
                setAdding(false);
                toast({ title: "Routine added" });
              }}>Add</Button>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}

function OutlookSection() {
  const { data: settings } = useSettings();
  const update = useUpdateSettings();
  const { toast } = useToast();
  const [clientId, setClientId] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (settings?.azureClientId) setClientId(settings.azureClientId);
  }, [settings?.azureClientId]);

  if (!settings) return <Card className="p-5">Loading…</Card>;

  async function saveClientId() {
    await update.mutateAsync({ azureClientId: clientId });
    toast({ title: "Azure Client ID saved" });
  }

  async function connect() {
    if (!clientId) { toast({ title: "Set Azure Client ID first", variant: "destructive" }); return; }
    setBusy(true);
    try {
      const res = await connectOutlook(clientId);
      toast({ title: "Outlook connected", description: res.account });
      // refresh settings
      window.location.reload();
    } catch (e: any) {
      toast({ title: "Connection failed", description: String(e.message || e), variant: "destructive" });
    } finally { setBusy(false); }
  }

  async function syncNow() {
    setBusy(true);
    try {
      await syncOutlookNow(clientId);
      toast({ title: "Calendar synced" });
    } catch (e: any) {
      toast({ title: "Sync failed", description: String(e.message || e), variant: "destructive" });
    } finally { setBusy(false); }
  }

  async function disconnect() {
    setBusy(true);
    try {
      await disconnectOutlook();
      toast({ title: "Disconnected" });
      window.location.reload();
    } catch (e: any) {
      toast({ title: "Disconnect failed", description: String(e.message || e), variant: "destructive" });
    } finally { setBusy(false); }
  }

  return (
    <div className="space-y-4">
      <Card className="p-5 bg-accent/10 border-accent/30">
        <div className="flex items-start gap-3">
          <Info className="size-5 text-accent shrink-0 mt-0.5" />
          <div className="text-sm">
            <h3 className="font-semibold mb-1">Setting up Microsoft Outlook</h3>
            <p className="text-muted-foreground mb-2">Compass uses MSAL Browser PKCE to connect to your Outlook calendar.</p>
            <ol className="list-decimal pl-5 space-y-1 text-muted-foreground">
              <li>Go to <a className="underline" href="https://portal.azure.com" target="_blank" rel="noreferrer">portal.azure.com</a> → Microsoft Entra ID → App registrations → <b>New registration</b>.</li>
              <li>Set platform to <b>Single-page application</b>. Add redirect URI = current page URL <span className="font-mono text-xs">{typeof window !== "undefined" ? window.location.origin + window.location.pathname : ""}</span></li>
              <li>Under <b>API permissions</b>, add delegated <code>User.Read</code>, <code>Calendars.ReadWrite</code>, <code>offline_access</code>.</li>
              <li>Copy the <b>Application (client) ID</b> and paste below.</li>
            </ol>
          </div>
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wider mb-3">Connection</h2>
        <div className="space-y-3 max-w-xl">
          <div>
            <Label>Azure Application (client) ID</Label>
            <div className="flex gap-2">
              <Input value={clientId} onChange={(e) => setClientId(e.target.value)} placeholder="00000000-0000-0000-0000-000000000000" data-testid="input-azure-client-id" />
              <Button variant="outline" onClick={saveClientId}>Save</Button>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-md border border-border p-3">
            <div>
              <div className="text-sm font-medium">
                {settings.outlookConnected ? <><span className="inline-block size-2 rounded-full bg-emerald-500 mr-2" /> Connected</> : "Not connected"}
              </div>
              {settings.outlookAccount && <div className="text-xs text-muted-foreground">{settings.outlookAccount}</div>}
            </div>
            {settings.outlookConnected ? (
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={syncNow} disabled={busy} data-testid="button-sync-outlook">
                  <RefreshCw className={`size-4 mr-1 ${busy ? "animate-spin" : ""}`} /> Sync now
                </Button>
                <Button variant="ghost" size="sm" onClick={disconnect} disabled={busy}>
                  <Unlink className="size-4 mr-1" /> Disconnect
                </Button>
              </div>
            ) : (
              <Button size="sm" onClick={connect} disabled={busy || !clientId} data-testid="button-connect-outlook">
                <LinkIcon className="size-4 mr-1" /> Connect
              </Button>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
