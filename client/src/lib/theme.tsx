import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import { useSettings, useUpdateSettings } from "./api";

export type ThemePref = "light" | "dark" | "system";
type ResolvedTheme = "light" | "dark";

interface ThemeContextValue {
  theme: ResolvedTheme;            // resolved (system → light/dark)
  preference: ThemePref;           // raw user preference from DB
  setPreference: (p: ThemePref) => void;
  toggle: () => void;              // light ↔ dark (sets preference, never "system")
  isLoaded: boolean;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function systemPrefersDark(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

function resolveTheme(pref: ThemePref): ResolvedTheme {
  if (pref === "system") return systemPrefersDark() ? "dark" : "light";
  return pref;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { data: settings, isLoading } = useSettings();
  const update = useUpdateSettings();

  const preference: ThemePref = (settings?.theme as ThemePref) ?? "system";
  const theme = resolveTheme(preference);

  // Apply class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") root.classList.add("dark");
    else root.classList.remove("dark");
  }, [theme]);

  // React to system theme change when preference is "system"
  useEffect(() => {
    if (preference !== "system" || typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      const next = mq.matches ? "dark" : "light";
      const root = document.documentElement;
      if (next === "dark") root.classList.add("dark");
      else root.classList.remove("dark");
    };
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, [preference]);

  const value = useMemo<ThemeContextValue>(() => ({
    theme,
    preference,
    isLoaded: !isLoading && !!settings,
    setPreference: (p: ThemePref) => {
      update.mutate({ theme: p } as any);
    },
    toggle: () => {
      const next: ThemePref = theme === "dark" ? "light" : "dark";
      update.mutate({ theme: next } as any);
    },
  }), [theme, preference, isLoading, settings, update]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error("useTheme must be used within ThemeProvider");
  return ctx;
}
