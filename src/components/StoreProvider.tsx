"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { loadState, saveState, clearState, uid, parseState } from "@/lib/storage";
import { goalSaved } from "@/lib/calculations";
import { classifyCategory } from "@/lib/calculations";
import {
  MAX_YELLOW,
  emptyState,
  type AppState,
  type Category,
  type CategoryRules,
  type Light,
  type Pact,
  type Trigger,
  type VaultItem,
} from "@/lib/types";

export interface NewVault {
  title: string;
  price: number;
  category: Category;
  url?: string;
  image?: string;
  trigger?: Trigger;
  usesTenPlus?: boolean;
  /** "skipped" banks it straight away; default is an active 7-day cooldown. */
  status?: "active" | "skipped";
}
export interface NewUsed {
  name: string;
  category: Category;
  price?: number;
  emptied?: boolean;
}

interface Store {
  state: AppState;
  hydrated: boolean;
  saved: number;
  toast: string | null;
  notify: (msg: string) => void;
  signPact: (p: Pact, rules: CategoryRules, monthlyYellowLimit: number) => void;
  setPlan: (p: "trial-preview" | "free-preview") => void;
  addVault: (v: NewVault) => VaultItem;
  resolveVault: (id: string, status: "skipped" | "bought") => void;
  addUsed: (u: NewUsed) => void;
  logWear: (id: string) => void;
  markEmptied: (id: string) => void;
  addExtra: (amount: number) => void;
  completeMoneyDate: (args: { resisted: number; extra: number; weekStart: string }) => void;
  setRule: (category: Category, light: Light) => void;
  setYellowLimit: (n: number) => void;
  importJson: (json: string) => boolean;
  reset: () => void;
}

const Ctx = createContext<Store | null>(null);

export function useStore(): Store {
  const s = useContext(Ctx);
  if (!s) throw new Error("useStore outside StoreProvider");
  return s;
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(emptyState);
  const [hydrated, setHydrated] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setState(loadState());
    setHydrated(true);
  }, []);
  useEffect(() => {
    if (hydrated) saveState(state);
  }, [state, hydrated]);

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 3800);
  }, []);

  const store = useMemo<Store>(() => {
    const now = () => new Date().toISOString();
    return {
      state,
      hydrated,
      saved: goalSaved(state),
      toast,
      notify,
      signPact: (pact, rules, monthlyYellowLimit) => setState((s) => ({ ...s, pact, rules, monthlyYellowLimit })),
      setPlan: (plan) => setState((s) => ({ ...s, plan })),
      addVault: (v) => {
        const t = now();
        const { status = "active", ...rest } = v;
        const item: VaultItem = {
          ...rest,
          id: uid(),
          createdAt: t,
          status,
          resolvedAt: status === "skipped" ? t : undefined,
          light: classifyCategory(v.category, state.rules),
        };
        setState((s) => ({ ...s, vault: [item, ...s.vault] }));
        return item;
      },
      resolveVault: (id, status) =>
        setState((s) => ({
          ...s,
          vault: s.vault.map((v) => (v.id === id ? { ...v, status, resolvedAt: now() } : v)),
        })),
      addUsed: (u) =>
        setState((s) => {
          const t = now();
          const existing = s.used.find(
            (x) => x.name.toLowerCase() === u.name.toLowerCase() && x.category === u.category,
          );
          if (existing) {
            return {
              ...s,
              used: s.used.map((x) =>
                x === existing
                  ? {
                      ...x,
                      price: x.price ?? u.price,
                      wearDates: u.emptied ? x.wearDates : [...x.wearDates, t],
                      emptiedAt: u.emptied ? t : x.emptiedAt,
                    }
                  : x,
              ),
            };
          }
          return {
            ...s,
            used: [
              {
                id: uid(),
                name: u.name,
                category: u.category,
                price: u.price,
                createdAt: t,
                wearDates: u.emptied ? [] : [t],
                emptiedAt: u.emptied ? t : undefined,
              },
              ...s.used,
            ],
          };
        }),
      logWear: (id) =>
        setState((s) => ({
          ...s,
          used: s.used.map((u) => (u.id === id ? { ...u, wearDates: [...u.wearDates, now()] } : u)),
        })),
      markEmptied: (id) =>
        setState((s) => ({
          ...s,
          used: s.used.map((u) => (u.id === id ? { ...u, emptiedAt: now() } : u)),
        })),
      addExtra: (amount) =>
        setState((s) => ({ ...s, extras: [...s.extras, { id: uid(), at: now(), amount }] })),
      completeMoneyDate: ({ resisted, extra, weekStart }) =>
        setState((s) => {
          const t = now();
          const unswept = s.vault.filter((v) => v.status === "skipped" && !v.sweptAt);
          return {
            ...s,
            vault: s.vault.map((v) => (v.status === "skipped" && !v.sweptAt ? { ...v, sweptAt: t } : v)),
            extras: extra > 0 ? [...s.extras, { id: uid(), at: t, amount: extra, note: "Money Date" }] : s.extras,
            moneyDates: [
              ...s.moneyDates,
              { id: uid(), completedAt: t, weekStart, resisted, sweptItems: unswept.length, extra },
            ],
          };
        }),
      setRule: (category, light) => setState((s) => ({ ...s, rules: { ...s.rules, [category]: light } })),
      setYellowLimit: (n) =>
        setState((s) => ({ ...s, monthlyYellowLimit: Math.max(0, Math.min(MAX_YELLOW, Math.round(n))) })),
      importJson: (json) => {
        const parsed = parseState(json);
        if (!parsed) return false;
        setState(parsed);
        return true;
      },
      reset: () => {
        clearState();
        setState(emptyState());
      },
    };
  }, [state, hydrated, toast, notify]);

  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}
