import { CATEGORIES, GOAL_KINDS, MAX_YELLOW, STORAGE_KEY, TRIGGERS, emptyState, defaultRules } from "./types";
import type { AppState, Category, CategoryRules, Light, Pact, UsedItem, VaultItem } from "./types";

const isCategory = (c: unknown): c is Category => CATEGORIES.includes(c as Category);
const isLight = (l: unknown): l is Light => l === "green" || l === "yellow" || l === "red";
const num = (n: unknown, d = 0) => (typeof n === "number" && Number.isFinite(n) ? n : d);

function normalizeRules(raw: unknown): CategoryRules {
  const base = defaultRules();
  if (raw && typeof raw === "object") {
    for (const c of CATEGORIES) {
      const l = (raw as Record<string, unknown>)[c];
      if (isLight(l)) base[c] = l;
    }
  }
  return base;
}

function normalizePact(raw: unknown): Pact | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as Partial<Pact>;
  if (typeof p.name !== "string" || typeof p.signedAt !== "string") return null;
  if (!Array.isArray(p.categories) || !Array.isArray(p.triggers)) return null;
  if (!(num(p.monthlySpend) > 0) || !GOAL_KINDS.includes(p.goalKind as never)) return null;
  return {
    name: p.name,
    signatureMode: p.signatureMode === "drawn" ? "drawn" : "typed",
    signatureImage: typeof p.signatureImage === "string" ? p.signatureImage : undefined,
    signedAt: p.signedAt,
    categories: p.categories.filter(isCategory),
    triggers: p.triggers.filter((t) => TRIGGERS.includes(t)),
    monthlySpend: num(p.monthlySpend),
    hourlyRate: num(p.hourlyRate, 35) > 0 ? num(p.hourlyRate, 35) : 35,
    goalKind: p.goalKind!,
    goalName: typeof p.goalName === "string" ? p.goalName : "My 2027 goal",
    goalTarget: num(p.goalTarget, 1000),
    archetype: typeof p.archetype === "string" ? p.archetype : "",
  };
}

/** Defensive merge so older/partial/hand-edited JSON never crashes the app. */
export function normalizeState(raw: unknown): AppState | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Partial<AppState>;
  if (r.version !== 2) return null;
  const base = emptyState();
  const vault = (Array.isArray(r.vault) ? r.vault : []).filter(
    (v): v is VaultItem => !!v && isCategory(v.category) && num(v.price) > 0,
  );
  const rules = normalizeRules(r.rules);
  return {
    ...base,
    version: 2,
    pact: normalizePact(r.pact),
    vault: vault.map((v) => ({ ...v, light: isLight(v.light) ? v.light : rules[v.category] })),
    used: (Array.isArray(r.used) ? r.used : [])
      .filter((u): u is UsedItem => !!u && isCategory(u.category))
      .map((u) => ({ ...u, wearDates: Array.isArray(u.wearDates) ? u.wearDates : [] })),
    extras: Array.isArray(r.extras) ? r.extras : [],
    moneyDates: Array.isArray(r.moneyDates) ? r.moneyDates : [],
    rules,
    monthlyYellowLimit: Math.max(0, Math.min(MAX_YELLOW, Math.round(num(r.monthlyYellowLimit, 2)))),
    plan: r.plan === "trial-preview" || r.plan === "free-preview" ? r.plan : null,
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
