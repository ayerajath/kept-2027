import type { AppState, Category, UsedItem, VaultItem } from "./types";

export const COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

const usd0 = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const usd2 = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** `$2,640` for whole amounts, `$14.50` otherwise. */
export function formatMoney(n: number): string {
  if (!Number.isFinite(n)) return "$0";
  return Number.isInteger(n) ? usd0.format(n) : usd2.format(n);
}

export function projectedAnnual(monthly: number): number {
  return Math.max(0, Math.round(monthly)) * 12;
}

/** Cost per wear, or null when price is missing/invalid or there are no wears. */
export function costPerWear(price: number | undefined, wears: number): number | null {
  if (price === undefined || !Number.isFinite(price) || price <= 0) return null;
  if (!Number.isFinite(wears) || wears <= 0) return null;
  return price / wears;
}

export function formatCostPerWear(price: number | undefined, wears: number): string | null {
  const c = costPerWear(price, wears);
  return c === null ? null : `${usd2.format(c)} / wear`;
}

export interface Cooldown {
  remainingMs: number;
  expired: boolean;
  /** 0..1 fraction of the 7 days elapsed */
  progress: number;
  label: string;
}

export function formatRemaining(ms: number): string {
  if (ms <= 0) return "Cooled off";
  const days = Math.floor(ms / DAY);
  const hours = Math.floor((ms % DAY) / HOUR);
  if (days > 0) return `${days}d ${hours}h left`;
  const minutes = Math.floor((ms % HOUR) / 60000);
  if (hours > 0) return `${hours}h ${minutes}m left`;
  return `${Math.max(1, minutes)}m left`;
}

export function cooldown(createdAtIso: string, now: number | Date = Date.now()): Cooldown {
  const nowMs = typeof now === "number" ? now : now.getTime();
  const start = new Date(createdAtIso).getTime();
  const elapsed = Math.max(0, nowMs - (Number.isFinite(start) ? start : nowMs));
  const remainingMs = Math.max(0, COOLDOWN_MS - elapsed);
  return {
    remainingMs,
    expired: remainingMs === 0,
    progress: Math.min(1, elapsed / COOLDOWN_MS),
    label: formatRemaining(remainingMs),
  };
}

/** Local-time YYYY-MM-DD key. */
export function dayKey(d: Date | string): string {
  const date = typeof d === "string" ? new Date(d) : d;
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${m}-${day}`;
}

/** Monday 00:00 local of the week containing `now`. */
export function weekStart(now: Date | number = new Date()): Date {
  const d = new Date(typeof now === "number" ? now : now.getTime());
  d.setHours(0, 0, 0, 0);
  const offset = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - offset);
  return d;
}

function inWeek(iso: string | undefined, start: Date): boolean {
  if (!iso) return false;
  const t = new Date(iso).getTime();
  const s = start.getTime();
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  return t >= s && t < end.getTime();
}

export interface WeeklySummary {
  resisted: number;
  skippedCount: number;
  empties: number;
  unsweptCount: number;
  unsweptAmount: number;
}

export function weeklySummary(
  vault: VaultItem[],
  used: UsedItem[],
  now: Date | number = new Date(),
): WeeklySummary {
  const start = weekStart(now);
  const skipped = vault.filter((v) => v.status === "skipped" && inWeek(v.resolvedAt, start));
  const unswept = vault.filter((v) => v.status === "skipped" && !v.sweptAt);
  return {
    resisted: round2(skipped.reduce((s, v) => s + v.price, 0)),
    skippedCount: skipped.length,
    empties: used.filter((u) => inWeek(u.emptiedAt, start)).length,
    unsweptCount: unswept.length,
    unsweptAmount: round2(unswept.reduce((s, v) => s + v.price, 0)),
  };
}

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function totalResisted(vault: VaultItem[]): number {
  return round2(vault.filter((v) => v.status === "skipped").reduce((s, v) => s + v.price, 0));
}

/** Banked toward the goal: every skipped item plus manual extra sweeps. */
export function goalSaved(state: Pick<AppState, "vault" | "extras">): number {
  return round2(totalResisted(state.vault) + state.extras.reduce((s, e) => s + e.amount, 0));
}

export function goalPercent(saved: number, target: number): number {
  if (!(target > 0)) return 0;
  return Math.max(0, Math.min(100, Math.round((saved / target) * 100)));
}

/** Consecutive days with any log, ending today (or yesterday if nothing logged yet today). */
export function dailyStreak(used: UsedItem[], now: Date | number = new Date()): number {
  const days = new Set<string>();
  for (const u of used) {
    u.wearDates.forEach((w) => days.add(dayKey(w)));
    if (u.emptiedAt) days.add(dayKey(u.emptiedAt));
  }
  const cursor = new Date(typeof now === "number" ? now : now.getTime());
  cursor.setHours(12, 0, 0, 0);
  if (!days.has(dayKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  let streak = 0;
  while (days.has(dayKey(cursor))) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function usedMetrics(used: UsedItem[], now: Date | number = new Date()) {
  return {
    streak: dailyStreak(used, now),
    empties: used.filter((u) => u.emptiedAt).length,
    inRotation: used.filter((u) => !u.emptiedAt).length,
  };
}

/** Items she already uses in the same category (not yet emptied). */
export function matchingUsed(used: UsedItem[], category: Category): UsedItem[] {
  return used.filter((u) => u.category === category && !u.emptiedAt);
}

export function matchSentence(category: Category, matches: UsedItem[]): string | null {
  if (matches.length === 0) return null;
  const names = matches.slice(0, 4).map((m) => m.name);
  const more = matches.length > 4 ? ` and ${matches.length - 4} more` : "";
  const noun = matches.length === 1 ? "item" : "items";
  return `You already have ${matches.length} ${category} ${noun} in rotation: ${names.join(", ")}${more}`;
}
