import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "./queryClient";
import type { Category, CategoryTimeWindow, Project, Task, Settings, RecurringRoutine, FocusSession, OutlookEvent, EnergyWindow, ViewState } from "./types";

export function useCategories() {
  return useQuery<Category[]>({ queryKey: ["/api/categories"] });
}
export function useProjects() {
  return useQuery<Project[]>({ queryKey: ["/api/projects"] });
}
export function useTasks() {
  return useQuery<Task[]>({ queryKey: ["/api/tasks"] });
}
export function useSettings() {
  return useQuery<Settings>({ queryKey: ["/api/settings"] });
}
export function useRoutines() {
  return useQuery<RecurringRoutine[]>({ queryKey: ["/api/routines"] });
}
export function useCategoryWindows() {
  return useQuery<CategoryTimeWindow[]>({ queryKey: ["/api/category-windows"] });
}
export function useFocusSessions(start?: string, end?: string) {
  const key = start && end ? ["/api/focus-sessions", `?start=${start}&end=${end}`] : ["/api/focus-sessions"];
  return useQuery<FocusSession[]>({
    queryKey: key,
    queryFn: async () => {
      const url = start && end
        ? `/api/focus-sessions?start=${encodeURIComponent(start)}&end=${encodeURIComponent(end)}`
        : "/api/focus-sessions";
      const res = await apiRequest("GET", url);
      return res.json();
    },
  });
}
export function useOutlookEvents() {
  return useQuery<OutlookEvent[]>({ queryKey: ["/api/outlook/events"] });
}

export function useUpdateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<Task> }) => {
      const res = await apiRequest("PATCH", `/api/tasks/${id}`, data);
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/tasks"] }),
  });
}

export function useCreateTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: Partial<Task>) => {
      const res = await apiRequest("POST", "/api/tasks", data);
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/tasks"] }),
  });
}

export function useDeleteTask() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/tasks/${id}`);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/tasks"] }),
  });
}

export function useReplan() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (date: string) => {
      const res = await apiRequest("POST", "/api/plan/replan", { date });
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/tasks"] }),
  });
}

export function useUpdateSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: Partial<Settings>) => {
      const res = await apiRequest("PATCH", "/api/settings", data);
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/settings"] }),
  });
}

export function useCreateProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: Partial<Project>) => {
      const res = await apiRequest("POST", "/api/projects", data);
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/projects"] }),
  });
}
export function useUpdateProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<Project> }) => {
      const res = await apiRequest("PATCH", `/api/projects/${id}`, data);
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/projects"] }),
  });
}
export function useDeleteProject() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => { await apiRequest("DELETE", `/api/projects/${id}`); },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/projects"] }),
  });
}

export function useCreateCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: Partial<Category>) => {
      const res = await apiRequest("POST", "/api/categories", data);
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/categories"] }),
  });
}
export function useUpdateCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<Category> }) => {
      const res = await apiRequest("PATCH", `/api/categories/${id}`, data);
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/categories"] }),
  });
}
export function useDeleteCategory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => { await apiRequest("DELETE", `/api/categories/${id}`); },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["/api/categories"] });
      qc.invalidateQueries({ queryKey: ["/api/category-windows"] });
    },
  });
}

export function useCreateCategoryWindow() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: Partial<CategoryTimeWindow>) => {
      const res = await apiRequest("POST", "/api/category-windows", data);
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/category-windows"] }),
  });
}
export function useDeleteCategoryWindow() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => { await apiRequest("DELETE", `/api/category-windows/${id}`); },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/category-windows"] }),
  });
}

export function useCreateRoutine() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: Partial<RecurringRoutine>) => {
      const res = await apiRequest("POST", "/api/routines", data);
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/routines"] }),
  });
}
export function useDeleteRoutine() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => { await apiRequest("DELETE", `/api/routines/${id}`); },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/routines"] }),
  });
}

export function useLogFocusSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: Partial<FocusSession>) => {
      const res = await apiRequest("POST", "/api/focus-sessions", data);
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/focus-sessions"] }),
  });
}

// ---------------- energy windows ----------------
export function useEnergyWindows() {
  return useQuery<EnergyWindow[]>({ queryKey: ["/api/energy-windows"] });
}
export function useCreateEnergyWindow() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: Partial<EnergyWindow>) => {
      const res = await apiRequest("POST", "/api/energy-windows", data);
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/energy-windows"] }),
  });
}
export function useUpdateEnergyWindow() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<EnergyWindow> }) => {
      const res = await apiRequest("PATCH", `/api/energy-windows/${id}`, data);
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/energy-windows"] }),
  });
}
export function useDeleteEnergyWindow() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) => { await apiRequest("DELETE", `/api/energy-windows/${id}`); },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["/api/energy-windows"] }),
  });
}

// ---------------- view state (persisted UI filters) ----------------
export function useViewState() {
  return useQuery<ViewState>({ queryKey: ["/api/view-state"] });
}
export function useUpdateViewState() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (data: Partial<ViewState>) => {
      const res = await apiRequest("PATCH", "/api/view-state", data);
      return res.json();
    },
    onSuccess: (data) => {
      qc.setQueryData(["/api/view-state"], data);
    },
  });
}

// ---------------- admin ----------------
export function useResetSeed() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/admin/reset-seed");
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries(),
  });
}
export function useClearData() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/admin/clear-data");
      return res.json();
    },
    onSuccess: () => qc.invalidateQueries(),
  });
}

export function useHealth() {
  return useQuery<{ status: string; version: string; uptime: number; dbOk: boolean }>({
    queryKey: ["/api/health"],
    staleTime: 30_000,
  });
}
