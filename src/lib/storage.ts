import { AppState, STORAGE_KEY, emptyState } from "./types";

/** Defensive merge so older/partial/hand-edited JSON never crashes the app. */
export function normalizeState(raw: unknown): AppState | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Partial<AppState>;
  if (r.version !== 1) return null;
  const base = emptyState();
  return {
    ...base,
    ...r,
    version: 1,
    pact: r.pact && typeof r.pact === "object" ? r.pact : null,
    vault: Array.isArray(r.vault) ? r.vault : [],
    used: Array.isArray(r.used)
      ? r.used.map((u) => ({ ...u, wearDates: Array.isArray(u.wearDates) ? u.wearDates : [] }))
      : [],
    extras: Array.isArray(r.extras) ? r.extras : [],
    moneyDates: Array.isArray(r.moneyDates) ? r.moneyDates : [],
    weeklyAllowance: typeof r.weeklyAllowance === "number" ? r.weeklyAllowance : 0,
  };
}

export function parseState(json: string): AppState | null {
  try {
    return normalizeState(JSON.parse(json));
  } catch {
    return null;
  }
}

export function loadState(): AppState {
  if (typeof window === "undefined") return emptyState();
  try {
    const s = window.localStorage.getItem(STORAGE_KEY);
    return (s && parseState(s)) || emptyState();
  } catch {
    return emptyState();
  }
}

export function saveState(state: AppState): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function clearState(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}
