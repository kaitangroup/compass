import { type ReactNode, useEffect } from "react";
import { Link, useLocation } from "wouter";
import { Logo } from "./Logo";
import {
  CalendarClock, ListTodo, FolderKanban, CalendarDays,
  Settings as SettingsIcon, BarChart3, Sun, Moon, Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { QuickAddDialog } from "./QuickAddDialog";
import { useState } from "react";

const NAV = [
  { href: "/", label: "Today", icon: CalendarClock, testid: "nav-today" },
  { href: "/projects", label: "Projects", icon: FolderKanban, testid: "nav-projects" },
  { href: "/tasks", label: "Tasks", icon: ListTodo, testid: "nav-tasks" },
  { href: "/calendar", label: "Calendar", icon: CalendarDays, testid: "nav-calendar" },
  { href: "/reports", label: "Reports", icon: BarChart3, testid: "nav-reports" },
  { href: "/settings", label: "Settings", icon: SettingsIcon, testid: "nav-settings" },
];

export function AppLayout({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const { theme, toggle } = useTheme();
  const [quickAddOpen, setQuickAddOpen] = useState(false);

  // Keyboard shortcuts
  useEffect(() => {
    let lastG = 0;
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || (e.target as HTMLElement)?.isContentEditable) return;
      if (e.key === "g") { lastG = Date.now(); return; }
      if (Date.now() - lastG < 700) {
        if (e.key === "t") { window.location.hash = "#/"; lastG = 0; return; }
        if (e.key === "p") { window.location.hash = "#/projects"; lastG = 0; return; }
        if (e.key === "k") { window.location.hash = "#/tasks"; lastG = 0; return; }
        if (e.key === "c") { window.location.hash = "#/calendar"; lastG = 0; return; }
        if (e.key === "r") { window.location.hash = "#/reports"; lastG = 0; return; }
        if (e.key === "s") { window.location.hash = "#/settings"; lastG = 0; return; }
      }
      if (e.key === "n" && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setQuickAddOpen(true);
      }
      if (e.key === "?" && e.shiftKey) {
        e.preventDefault();
        alert(`Compass shortcuts:
G then T — Today
G then P — Projects
G then K — Tasks
G then C — Calendar
G then R — Reports
G then S — Settings
N — New task
R — Re-plan today (on Today page)`);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const isActive = (href: string) => location === href || (href !== "/" && location.startsWith(href));

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-background text-foreground">
      {/* Sidebar (desktop) */}
      <aside className="hidden md:flex md:w-60 lg:w-64 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground sticky top-0 h-screen">
        <div className="px-5 pt-6 pb-4 flex items-center gap-2.5">
          <span className="text-primary"><Logo size={28} /></span>
          <div>
            <div className="text-base font-semibold tracking-tight">Compass</div>
            <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Plan · Focus · Sync</div>
          </div>
        </div>
        <div className="px-3">
          <Button
            data-testid="button-quickadd-sidebar"
            onClick={() => setQuickAddOpen(true)}
            className="w-full justify-start gap-2 bg-primary text-primary-foreground hover:bg-primary/90"
          >
            <Plus className="size-4" /> Quick add task
            <span className="ml-auto text-xs opacity-70 font-mono">N</span>
          </Button>
        </div>
        <nav className="px-2 pt-4 flex-1 space-y-0.5">
          {NAV.map(item => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                data-testid={item.testid}
                className={cn(
                  "group relative flex items-center gap-3 rounded-md px-3 py-2 text-sm hover-elevate",
                  active
                    ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                    : "text-sidebar-foreground/85"
                )}
              >
                {active && (
                  <span className="absolute left-0 top-2 bottom-2 w-0.5 rounded-r bg-primary" />
                )}
                <Icon className="size-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="p-3 border-t border-sidebar-border flex items-center gap-2">
          <Button
            variant="ghost" size="sm"
            data-testid="button-toggle-theme"
            onClick={toggle}
            className="gap-2"
          >
            {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
            <span className="text-xs">{theme === "dark" ? "Light" : "Dark"} mode</span>
          </Button>
        </div>
      </aside>

      {/* Mobile top header */}
      <header className="md:hidden flex items-center justify-between px-4 py-3 border-b border-border bg-sidebar sticky top-0 z-30">
        <div className="flex items-center gap-2 text-primary">
          <Logo size={22} />
          <span className="font-semibold text-foreground">Compass</span>
        </div>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" onClick={toggle} data-testid="button-toggle-theme-mobile">
            {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
          </Button>
          <Button size="icon" onClick={() => setQuickAddOpen(true)} data-testid="button-quickadd-mobile">
            <Plus className="size-4" />
          </Button>
        </div>
      </header>

      <main className="flex-1 min-w-0 pb-20 md:pb-0">
        {children}
      </main>

      {/* Mobile bottom tab bar */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-border bg-sidebar/95 backdrop-blur">
        <div className="grid grid-cols-6">
          {NAV.map(item => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                data-testid={`mob-${item.testid}`}
                className={cn(
                  "flex flex-col items-center gap-0.5 py-2 text-[10px]",
                  active ? "text-primary" : "text-muted-foreground"
                )}
              >
                <Icon className="size-5" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      <QuickAddDialog open={quickAddOpen} onOpenChange={setQuickAddOpen} />
    </div>
  );
}
