export const CATEGORIES = ["Clothes", "Beauty & Skincare", "Footwear & Bags", "Home & Lifestyle"] as const;
export type Category = (typeof CATEGORIES)[number];

export const TRIGGERS = [
  "Late-night scrolling",
  "TikTok / IG ads",
  "Sale / limited-drop FOMO",
  "Stress or bad day",
  "Boredom",
] as const;
export type Trigger = (typeof TRIGGERS)[number];

/** Compact labels for the TMO quick-tag pills. */
export const TRIGGER_SHORT: Record<Trigger, string> = {
  "Late-night scrolling": "Late-night scrolling",
  "TikTok / IG ads": "TikTok / IG ads",
  "Sale / limited-drop FOMO": "Sale / FOMO",
  "Stress or bad day": "Stress",
  Boredom: "Boredom",
};

export type Light = "green" | "yellow" | "red";
export type CategoryRules = Record<Category, Light>;
export const LIGHTS: Light[] = ["red", "yellow", "green"];
export const LIGHT_LABEL: Record<Light, string> = {
  red: "Red · No-Buy",
  yellow: "Yellow · Limited",
  green: "Green · Allowed",
};

export const GOAL_KINDS = ["Trip", "Debt Payoff", "Emergency Fund", "Big Treat"] as const;
export type GoalKind = (typeof GOAL_KINDS)[number];

export interface Pact {
  name: string;
  signatureMode: "typed" | "drawn";
  signatureImage?: string; // PNG data URL when drawn
  signedAt: string; // ISO
  categories: Category[]; // primary impulse categories
  triggers: Trigger[];
  monthlySpend: number;
  hourlyRate: number;
  goalKind: GoalKind;
  goalName: string;
  goalTarget: number;
  archetype: string; // archetype display name at signing time
}

export type VaultStatus = "active" | "skipped" | "bought";

export interface VaultItem {
  id: string;
  title: string;
  price: number;
  category: Category;
  light: Light;
  trigger?: Trigger;
  usesTenPlus?: boolean;
  url?: string;
  image?: string;
  createdAt: string;
  status: VaultStatus;
  resolvedAt?: string;
  sweptAt?: string;
}

export interface UsedItem {
  id: string;
  name: string;
  category: Category;
  price?: number;
  createdAt: string;
  wearDates: string[]; // ISO timestamps, one per log
  emptiedAt?: string;
}

export interface ExtraSweep {
  id: string;
  at: string;
  amount: number;
  note?: string;
}

export interface MoneyDateRecord {
  id: string;
  completedAt: string;
  weekStart: string; // ISO
  resisted: number;
  sweptItems: number;
  extra: number;
}

export interface AppState {
  version: 2;
  pact: Pact | null;
  vault: VaultItem[];
  used: UsedItem[];
  extras: ExtraSweep[];
  moneyDates: MoneyDateRecord[];
  rules: CategoryRules;
  monthlyYellowLimit: number;
  plan: "trial-preview" | "free-preview" | null;
}

export const STORAGE_KEY = "kept_2027_state_v2";
export const MAX_YELLOW = 6;

export function defaultRules(selected: readonly Category[] = []): CategoryRules {
  const out = {} as CategoryRules;
  for (const c of CATEGORIES) out[c] = selected.includes(c) ? "red" : "yellow";
  return out;
}

export function emptyState(): AppState {
  return {
    version: 2,
    pact: null,
    vault: [],
    used: [],
    extras: [],
    moneyDates: [],
    rules: defaultRules(),
    monthlyYellowLimit: 2,
    plan: null,
  };
}
