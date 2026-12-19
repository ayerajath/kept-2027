import { TRIGGERS } from "./types";
import type { AppState, Category, CategoryRules, Light, Trigger, UsedItem, VaultItem } from "./types";

export const COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;
const HOUR = 60 * 60 * 1000;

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
  const totalHours = Math.ceil(ms / HOUR); // round up so a fresh 7-day pause reads "7d 0h left"
  if (totalHours >= 24) return `${Math.floor(totalHours / 24)}d ${totalHours % 24}h left`;
  const hours = Math.floor(ms / HOUR);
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

export interface OwnedSummary {
  count: number;
  items: { name: string; wears: number }[]; // up to 3, most worn first
}

/** What she already owns in a category (for the Talk Me Out of It reality check). */
export function ownedSummary(used: UsedItem[], category: Category): OwnedSummary {
  const m = matchingUsed(used, category).sort((a, b) => b.wearDates.length - a.wearDates.length);
  return { count: m.length, items: m.slice(0, 3).map((u) => ({ name: u.name, wears: u.wearDates.length })) };
}

// ---------------------------------------------------------------- money math

export const RETURN_RATE = 0.07;
export const APP_PRICE = 44;

/** Hours of take-home work a price costs. 0 when the rate is unusable. */
export function hoursOfWork(price: number, hourlyRate: number): number {
  if (!(price > 0) || !(hourlyRate > 0)) return 0;
  return price / hourlyRate;
}

export function formatHours(hours: number): string {
  const h = Math.round(hours * 10) / 10;
  return `${h.toFixed(1)} ${h === 1 ? "hr" : "hrs"}`;
}

/** Future value of a yearly contribution, compounded annually (end-of-year deposits). */
export function annuityFutureValue(annual: number, years: number, rate = RETURN_RATE): number {
  if (!(annual > 0) || !(years > 0)) return 0;
  if (rate === 0) return Math.round(annual * years);
  return Math.round((annual * (Math.pow(1 + rate, years) - 1)) / rate);
}

/** Future value of a one-off amount left invested. */
export function lumpFutureValue(amount: number, years: number, rate = RETURN_RATE): number {
  if (!(amount > 0) || !(years > 0)) return 0;
  return Math.round(amount * Math.pow(1 + rate, years));
}

/** 12-month savings and the 5-year opportunity cost at 7%. */
export function wealthGap(monthlySpend: number): { year1: number; fiveYear: number } {
  return { year1: projectedAnnual(monthlySpend), fiveYear: annuityFutureValue(projectedAnnual(monthlySpend), 5) };
}

/** Percentage (1 decimal) of the goal this price represents. */
export function goalDelayPercent(price: number, target: number): number {
  if (!(price > 0) || !(target > 0)) return 0;
  return Math.round((price / target) * 1000) / 10;
}

/** How many typical (≈ weekly) impulse buys it takes to cover the annual price. */
export function skipsToPayForApp(monthlySpend: number): number {
  const typical = monthlySpend / 4;
  if (!(typical > 0)) return 1;
  return Math.max(1, Math.ceil(APP_PRICE / typical));
}

// ------------------------------------------------------- green/yellow/red

export function classifyCategory(category: Category, rules: CategoryRules): Light {
  return rules[category] ?? "yellow";
}

export interface YellowStatus {
  used: number;
  limit: number;
  remaining: number;
}

/** Yellow buys actually made ("bought") in the current calendar month. */
export function yellowAllowanceStatus(
  vault: VaultItem[],
  rules: CategoryRules,
  monthlyYellowLimit: number,
  now: Date | number = new Date(),
): YellowStatus {
  const ref = new Date(typeof now === "number" ? now : now.getTime());
  const used = vault.filter((v) => {
    if (v.status !== "bought" || !v.resolvedAt) return false;
    if (classifyCategory(v.category, rules) !== "yellow") return false;
    const d = new Date(v.resolvedAt);
    return d.getFullYear() === ref.getFullYear() && d.getMonth() === ref.getMonth();
  }).length;
  const limit = Math.max(0, Math.round(monthlyYellowLimit));
  return { used, limit, remaining: Math.max(0, limit - used) };
}

export function yellowLeftLabel(y: YellowStatus): string {
  return `${y.remaining} of ${y.limit} Yellow ${y.limit === 1 ? "buy" : "buys"} left this month`;
}

export interface Verdict {
  light: Light;
  headline: string;
  detail: string;
}

export function verdictFor(category: Category, rules: CategoryRules, y: YellowStatus): Verdict {
  const light = classifyCategory(category, rules);
  if (light === "red")
    return { light, headline: `Red list — ${category} no-buy`, detail: "You put this category on pause for 2027. Skip it, or wait out the 7 days." };
  if (light === "green")
    return { light, headline: `Green list — ${category} is allowed`, detail: "Fits your rules. A 7-day pause still keeps it intentional." };
  if (y.remaining > 0)
    return {
      light,
      headline: `Yellow — uses ${y.used + 1} of ${y.limit} monthly slots`,
      detail: `${yellowLeftLabel(y)}. Spend a slot only if you will use it 10+ times.`,
    };
  return { light, headline: `Yellow — all ${y.limit} monthly slots used`, detail: "You have used every Yellow buy this month. Treat it as Red until next month." };
}

// ---------------------------------------------------------------- triggers

export interface TopTrigger {
  trigger: Trigger;
  count: number;
  source: "urges" | "quiz";
}

/** Most frequent tagged urge trigger; falls back to the quiz trigger when nothing is tagged. */
export function topTrigger(vault: VaultItem[], quizTriggers: readonly Trigger[] = []): TopTrigger | null {
  const counts = new Map<Trigger, number>();
  for (const v of vault) if (v.trigger) counts.set(v.trigger, (counts.get(v.trigger) ?? 0) + 1);
  let best: Trigger | null = null;
  for (const t of TRIGGERS) {
    const c = counts.get(t) ?? 0;
    if (c > 0 && (best === null || c > (counts.get(best) ?? 0))) best = t;
  }
  if (best) return { trigger: best, count: counts.get(best)!, source: "urges" };
  if (quizTriggers.length > 0) return { trigger: quizTriggers[0], count: 0, source: "quiz" };
  return null;
}

// --------------------------------------------------------------- archetype

export interface Archetype {
  id: "late-night" | "trend-feed" | "sale-fomo" | "stress-relief" | "aesthetic";
  name: string;
  line: string;
  diagnosis: string;
  tip: string;
}

function focusLabel(categories: readonly Category[]): string {
  if (categories.length === 0) return "impulse buys";
  if (categories.length === 1) return categories[0];
  return `${categories[0]} and ${categories.length - 1} more ${categories.length === 2 ? "category" : "categories"}`;
}

/** Deterministic archetype from the primary trigger (first pick) and categories. */
export function deriveArchetype(triggers: readonly Trigger[], categories: readonly Category[]): Archetype {
  const focus = focusLabel(categories);
  const first = categories[0] ?? "your top category";
  switch (triggers[0]) {
    case "Late-night scrolling":
      return {
        id: "late-night",
        name: "The Late-Night Scroll Buyer",
        line: "Midnight scrolling is costing you.",
        diagnosis: `Your ${focus} buys happen after dark, when willpower is lowest and the cart is one tap away.`,
        tip: `Make ${first} Red after 9 p.m.: save to the Vault, never check out.`,
      };
    case "TikTok / IG ads":
      return {
        id: "trend-feed",
        name: "The Trend-Feed Impulse Buyer",
        line: "Your feed sells; you buy.",
        diagnosis: `Your feed sells you ${focus} before you knew you wanted it.`,
        tip: `Paste every ad link into Talk Me Out of It first. If it is still on your mind in 7 days, revisit ${first}.`,
      };
    case "Sale / limited-drop FOMO":
      return {
        id: "sale-fomo",
        name: "The Sale FOMO Collector",
        line: "Every deal feels like a deadline.",
        diagnosis: `Countdown timers and “last chance” banners turn ${focus} into a deal you feel you must take.`,
        tip: `A sale price is still spending. Keep ${first} Red and check what you already own first.`,
      };
    case "Stress or bad day":
      return {
        id: "stress-relief",
        name: "The Stress-Relief Cart Filler",
        line: "Hard days end in checkout.",
        diagnosis: `A rough day sends you shopping for ${focus} as a quick reset, and the relief fades long before the package arrives.`,
        tip: `Pick a Green swap for hard days (a walk, a bath, a call) and put ${first} in the Vault instead.`,
      };
    default:
      return {
        id: "aesthetic",
        name: "The Aesthetic Replacer",
        line: "You replace things that still work.",
        diagnosis: `You buy ${focus} to refresh your space and style when things feel flat, often replacing things that still work.`,
        tip: `Use what you own first: log a wear each day and only replace ${first} once something is truly finished.`,
      };
  }
}
