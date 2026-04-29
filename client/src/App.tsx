import { Switch, Route, Router } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/lib/theme";
import { PomodoroProvider } from "@/lib/pomodoro";
import { AppLayout } from "@/components/AppLayout";
import NotFound from "@/pages/not-found";
import TodayPage from "@/pages/today";
import ProjectsPage from "@/pages/projects";
import TasksPage from "@/pages/tasks";
import CalendarPage from "@/pages/calendar";
import ReportsPage from "@/pages/reports";
import SettingsPage from "@/pages/settings";

function AppRouter() {
  return (
    <Switch>
      <Route path="/" component={TodayPage} />
      <Route path="/projects" component={ProjectsPage} />
      <Route path="/tasks" component={TasksPage} />
      <Route path="/calendar" component={CalendarPage} />
      <Route path="/reports" component={ReportsPage} />
      <Route path="/settings" component={SettingsPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <PomodoroProvider>
          <TooltipProvider>
            <Toaster />
            <Router hook={useHashLocation}>
              <AppLayout>
                <AppRouter />
              </AppLayout>
            </Router>
          </TooltipProvider>
        </PomodoroProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
