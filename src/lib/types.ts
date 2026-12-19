export const CATEGORIES = ["Clothes", "Beauty & Skincare", "Home & Lifestyle"] as const;
export type Category = (typeof CATEGORIES)[number];

export const IMPULSE_OPTIONS = [...CATEGORIES, "All of the above"] as const;
export type ImpulseFocus = (typeof IMPULSE_OPTIONS)[number];

export type RuleStyle = "strict" | "low-buy" | "replacement";

export const RULES: { id: RuleStyle; label: string; blurb: string }[] = [
  {
    id: "strict",
    label: "Strict No-Buy",
    blurb: "Zero non-essential purchases in your chosen categories.",
  },
  {
    id: "low-buy",
    label: "Low-Buy Allowance",
    blurb: "A fixed monthly allowance for intentional buys only.",
  },
  {
    id: "replacement",
    label: "Replacement-Only",
    blurb: "Buy only when you completely finish what you own.",
  },
];

export const GOAL_KINDS = ["Trip", "Debt Payoff", "Emergency Fund", "Big Treat"] as const;
export type GoalKind = (typeof GOAL_KINDS)[number];

export interface Pact {
  name: string;
  signatureMode: "typed" | "drawn";
  signatureImage?: string; // PNG data URL when drawn
  signedAt: string; // ISO
  impulse: ImpulseFocus;
  monthlySpend: number;
  rule: RuleStyle;
  goalKind: GoalKind;
  goalName: string;
  goalTarget: number;
}

export type VaultStatus = "active" | "skipped" | "bought";

export interface VaultItem {
  id: string;
  title: string;
  price: number;
  category: Category;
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
  version: 1;
  pact: Pact | null;
  vault: VaultItem[];
  used: UsedItem[];
  extras: ExtraSweep[];
  moneyDates: MoneyDateRecord[];
  weeklyAllowance: number;
  plan: "trial-preview" | "free-preview" | null;
}

export const STORAGE_KEY = "kept_2027_state_v1";

export function emptyState(): AppState {
  return {
    version: 1,
    pact: null,
    vault: [],
    used: [],
    extras: [],
    moneyDates: [],
    weeklyAllowance: 0,
    plan: null,
  };
}
