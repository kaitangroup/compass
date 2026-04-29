import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { Task, Settings } from "./types";
import { apiRequest } from "./queryClient";
import { useQueryClient } from "@tanstack/react-query";

type Phase = "idle" | "focus" | "short_break" | "long_break";

interface PomState {
  phase: Phase;
  task: Task | null;
  pomodorosCompleted: number; // for current task in this session
  pomodorosTotal: number;
  remainingSec: number;
  paused: boolean;
}

interface PomCtx extends PomState {
  start: (task: Task, settings: Settings) => void;
  pause: () => void;
  resume: () => void;
  skipBreak: () => void;
  stop: () => void;
  markTaskComplete: () => Promise<void>;
}

const Ctx = createContext<PomCtx | null>(null);

// Web Audio bell
function playBell(freq = 880, duration = 0.4) {
  try {
    const Ctor = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!Ctor) return;
    const ac = new Ctor();
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.18, ac.currentTime + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + duration);
    osc.connect(gain).connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + duration + 0.05);
  } catch {}
}

export function PomodoroProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [state, setState] = useState<PomState>({
    phase: "idle", task: null, pomodorosCompleted: 0, pomodorosTotal: 0, remainingSec: 0, paused: false,
  });
  const settingsRef = useRef<Settings | null>(null);
  const startedAtRef = useRef<Date | null>(null);
  const tickRef = useRef<number | null>(null);

  function clearTick() {
    if (tickRef.current) { window.clearInterval(tickRef.current); tickRef.current = null; }
  }
  function tick() {
    setState(s => {
      if (s.paused || s.phase === "idle") return s;
      const next = s.remainingSec - 1;
      if (next > 0) return { ...s, remainingSec: next };
      // phase complete
      if (s.phase === "focus") {
        playBell(880);
        // log focus session
        if (s.task && startedAtRef.current && settingsRef.current) {
          const focusSec = settingsRef.current.pomodoroFocusMinutes * 60;
          const startedAt = startedAtRef.current.toISOString();
          const endedAt = new Date().toISOString();
          apiRequest("POST", "/api/focus-sessions", {
            taskId: s.task.id,
            categoryId: null,
            projectId: s.task.projectId,
            startedAt,
            endedAt,
            durationSeconds: focusSec,
            completed: true,
          }).catch(() => {});
        }
        const completed = s.pomodorosCompleted + 1;
        if (completed >= s.pomodorosTotal) {
          // all done
          playBell(660, 0.5);
          qc.invalidateQueries({ queryKey: ["/api/focus-sessions"] });
          return { phase: "idle", task: null, pomodorosCompleted: 0, pomodorosTotal: 0, remainingSec: 0, paused: false };
        }
        const settings = settingsRef.current!;
        const isLong = completed % settings.pomodoroLongBreakEvery === 0;
        const breakSec = (isLong ? settings.pomodoroLongBreak : settings.pomodoroShortBreak) * 60;
        startedAtRef.current = new Date();
        qc.invalidateQueries({ queryKey: ["/api/focus-sessions"] });
        return { ...s, phase: isLong ? "long_break" : "short_break", remainingSec: breakSec, pomodorosCompleted: completed };
      } else {
        // break done → next focus
        playBell(990);
        const settings = settingsRef.current!;
        startedAtRef.current = new Date();
        return { ...s, phase: "focus", remainingSec: settings.pomodoroFocusMinutes * 60 };
      }
    });
  }
  useEffect(() => {
    if (state.phase !== "idle" && !state.paused && tickRef.current === null) {
      tickRef.current = window.setInterval(tick, 1000);
    } else if ((state.phase === "idle" || state.paused) && tickRef.current !== null) {
      clearTick();
    }
    return () => clearTick();
  }, [state.phase, state.paused]);

  const api: PomCtx = {
    ...state,
    start: (task, settings) => {
      settingsRef.current = settings;
      startedAtRef.current = new Date();
      setState({
        phase: "focus",
        task,
        pomodorosCompleted: 0,
        pomodorosTotal: task.pomodoros,
        remainingSec: settings.pomodoroFocusMinutes * 60,
        paused: false,
      });
      // mark task in_progress
      apiRequest("PATCH", `/api/tasks/${task.id}`, { status: "in_progress" })
        .then(() => qc.invalidateQueries({ queryKey: ["/api/tasks"] }))
        .catch(() => {});
    },
    pause: () => setState(s => ({ ...s, paused: true })),
    resume: () => setState(s => ({ ...s, paused: false })),
    skipBreak: () => setState(s => {
      if (s.phase !== "short_break" && s.phase !== "long_break") return s;
      const settings = settingsRef.current!;
      startedAtRef.current = new Date();
      return { ...s, phase: "focus", remainingSec: settings.pomodoroFocusMinutes * 60 };
    }),
    stop: () => {
      // Log a partial session if we were mid-focus
      setState(s => {
        if (s.phase === "focus" && s.task && startedAtRef.current && settingsRef.current) {
          const elapsed = settingsRef.current.pomodoroFocusMinutes * 60 - s.remainingSec;
          if (elapsed > 30) {
            apiRequest("POST", "/api/focus-sessions", {
              taskId: s.task.id,
              categoryId: null,
              projectId: s.task.projectId,
              startedAt: startedAtRef.current.toISOString(),
              endedAt: new Date().toISOString(),
              durationSeconds: elapsed,
              completed: false,
            }).catch(() => {});
            qc.invalidateQueries({ queryKey: ["/api/focus-sessions"] });
          }
        }
        if (s.task) {
          apiRequest("PATCH", `/api/tasks/${s.task.id}`, { status: "scheduled" })
            .then(() => qc.invalidateQueries({ queryKey: ["/api/tasks"] }))
            .catch(() => {});
        }
        return { phase: "idle", task: null, pomodorosCompleted: 0, pomodorosTotal: 0, remainingSec: 0, paused: false };
      });
    },
    markTaskComplete: async () => {
      const t = state.task;
      if (!t) return;
      await apiRequest("PATCH", `/api/tasks/${t.id}`, { status: "done", completedAt: new Date().toISOString() });
      qc.invalidateQueries({ queryKey: ["/api/tasks"] });
      setState({ phase: "idle", task: null, pomodorosCompleted: 0, pomodorosTotal: 0, remainingSec: 0, paused: false });
    },
  };

  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

export function usePomodoro() {
  const v = useContext(Ctx);
  if (!v) throw new Error("usePomodoro must be inside PomodoroProvider");
  return v;
}
