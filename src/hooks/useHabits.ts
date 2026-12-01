/**
 * useHabits.ts — remembers your habits ACROSS games, in this browser.
 *
 * WHERE IT'S KEPT: localStorage, a small key-value store every browser gives
 * a website. It survives closing the tab, but it's per browser and per
 * device (it never leaves your computer) — fine for a personal tracker.
 * If storage is unavailable (private window, blocked), the tracker simply
 * starts empty; every read and write is wrapped in try/catch.
 *
 * WHAT'S STORED: one entry per (habit, move), e.g.
 *   { habit: "hanging", key: "<visit>:<game>:<move index>:<move>", san: "Ba6" }
 * The key makes recording idempotent: re-rendering, or seeing the same move
 * again after Undo, never counts it twice. <visit> is a random id made the
 * first time something is saved during this page visit (in an effect, never
 * during rendering: Next.js pre-renders pages on the server, and a random
 * value there would be baked into the HTML). It is NOT saved, so every
 * visit's games count separately.
 *
 * WHY useSyncExternalStore
 * localStorage only exists in the browser, but Next.js first renders the page
 * on the server. useSyncExternalStore lets the server render "no habits" and
 * the browser then switch to the saved ones, without React complaining that
 * the two renders differ.
 */
"use client";

import { useMemo, useSyncExternalStore } from "react";
import { HABITS, type HabitId } from "@/lib/chess/habits";

export type HabitOccurrence = { habit: HabitId; key: string; game: string; san: string };
type Saved = { occurrences: HabitOccurrence[]; games: string[]; visit?: string };
/** What the page reports: a key/game that are unique within this visit. */
export type FoundHabit = { habit: HabitId; localKey: string; localGame: string; san: string };

const STORAGE_KEY = "movesense.habits.v1";
const EMPTY: Saved = { occurrences: [], games: [] };
const MAX_OCCURRENCES = 300; // keep the newest; plenty for a personal history

// ---- a tiny store around localStorage ----
let cache: Saved | null = null;
let visit: string | null = null; // made on the first save of this visit
const listeners = new Set<() => void>();

function read(): Saved {
  if (cache) return cache;
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    cache = parsed && Array.isArray(parsed.occurrences) && Array.isArray(parsed.games) ? parsed : EMPTY;
  } catch {
    cache = EMPTY;
  }
  return cache!;
}

function write(next: Saved) {
  cache = { ...next, visit: visit ?? undefined };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ occurrences: next.occurrences, games: next.games }));
  } catch {
    // storage full or blocked: keep it in memory for this visit
  }
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Add occurrences we haven't seen yet (same habit + key = already counted). Call from an effect. */
export function recordHabits(found: FoundHabit[]) {
  if (found.length === 0) return;
  visit ??= Math.random().toString(36).slice(2, 10);
  const saved = read();
  const full: HabitOccurrence[] = found.map((f) => ({
    habit: f.habit,
    key: `${visit}:${f.localKey}`,
    game: `${visit}-${f.localGame}`,
    san: f.san,
  }));
  const fresh = full.filter((f) => !saved.occurrences.some((o) => o.habit === f.habit && o.key === f.key));
  if (fresh.length === 0) return;
  const games = [...new Set([...saved.games, ...fresh.map((f) => f.game)])].slice(-200);
  write({ occurrences: [...saved.occurrences, ...fresh].slice(-MAX_OCCURRENCES), games });
}

export function clearHabits() {
  write(EMPTY);
}

export type HabitSummary = { id: HabitId; title: string; tip: string; times: number }[];

export function useHabits() {
  const saved = useSyncExternalStore(subscribe, read, () => EMPTY);
  // Recount only when the saved data changes (it's a new object after each write).
  const summary = useMemo<HabitSummary>(() => {
    const counts = new Map<HabitId, number>();
    for (const o of saved.occurrences) counts.set(o.habit, (counts.get(o.habit) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([id, times]) => ({ id, ...HABITS[id], times }));
  }, [saved]);
  return {
    summary,
    occurrences: saved.occurrences,
    games: saved.games.length,
    /** The stored key for a local key, or null if nothing was saved this visit yet. */
    visitKey: saved.visit ?? null,
  };
}
