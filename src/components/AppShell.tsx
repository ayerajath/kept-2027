"use client";

import { useState } from "react";
import { Settings, SlidersHorizontal, Vault as VaultIcon, Shirt, CalendarCheck } from "lucide-react";
import { formatMoney, goalPercent } from "@/lib/calculations";
import { useStore } from "./StoreProvider";
import { cx } from "./ui";
import { VaultTab } from "./Vault";
import { UsedTab } from "./Used";
import { MoneyDateTab } from "./MoneyDate";
import { SettingsModal } from "./SettingsModal";
import { MyRulesModal } from "./MyRulesModal";

const TABS = [
  { id: "vault", label: "Vault", icon: VaultIcon },
  { id: "used", label: "Used", icon: Shirt },
  { id: "money", label: "Money Date", icon: CalendarCheck },
] as const;
type TabId = (typeof TABS)[number]["id"];

export function AppShell() {
  const { state, saved, toast } = useStore();
  const [tab, setTab] = useState<TabId>("vault");
  const [settings, setSettings] = useState(false);
  const [rules, setRules] = useState(false);
  const pact = state.pact!;

  return (
    <div className="mx-auto min-h-dvh w-full max-w-4xl pb-24 md:pb-12">
      <header className="sticky top-0 z-30 border-b border-line bg-white/95 backdrop-blur">
        <div className="flex items-center gap-3 px-4 py-3 md:px-6">
          <span className="display text-3xl font-semibold tracking-tight">Kept</span>
          <nav className="ml-6 hidden gap-1 md:flex" aria-label="Main">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                aria-current={tab === t.id ? "page" : undefined}
                className={cx(
                  "min-h-11 rounded-full px-4 text-sm font-semibold",
                  tab === t.id ? "bg-ink text-white" : "text-stone hover:text-ink",
                )}
              >
                {t.label}
              </button>
            ))}
          </nav>
          <div className="ml-auto flex min-w-0 items-center gap-2">
            <span
              data-testid="goal-pill"
              title={`${pact.goalName}: ${goalPercent(saved, pact.goalTarget)}%`}
              className="num truncate rounded-full bg-sage-tint px-3 py-1.5 text-xs font-semibold text-sage"
            >
              {formatMoney(saved)} / {formatMoney(pact.goalTarget)}
            </span>
            <button
              type="button"
              aria-label="My Rules"
              onClick={() => setRules(true)}
              className="flex size-11 shrink-0 items-center justify-center rounded-full text-stone hover:bg-linen hover:text-ink"
            >
              <SlidersHorizontal size={20} aria-hidden />
            </button>
            <button
              type="button"
              aria-label="Settings"
              onClick={() => setSettings(true)}
              className="flex size-11 shrink-0 items-center justify-center rounded-full text-stone hover:bg-linen hover:text-ink"
            >
              <Settings size={20} aria-hidden />
            </button>
          </div>
        </div>
      </header>

      <main className="px-4 pt-6 md:px-6">
        {tab === "vault" && <VaultTab />}
        {tab === "used" && <UsedTab />}
        {tab === "money" && <MoneyDateTab />}
      </main>

      <nav
        aria-label="Tabs"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-line bg-paper pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            aria-current={tab === id ? "page" : undefined}
            className={cx(
              "flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold",
              tab === id ? "text-oxblood" : "text-stone",
            )}
          >
            <Icon size={20} aria-hidden />
            {label}
          </button>
        ))}
      </nav>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="rise fixed inset-x-4 top-3 z-[60] mx-auto max-w-md rounded-2xl bg-ink px-4 py-3 text-center text-sm font-semibold text-white"
        >
          {toast}
        </div>
      )}
      {settings && <SettingsModal onClose={() => setSettings(false)} />}
      {rules && <MyRulesModal onClose={() => setRules(false)} />}
    </div>
  );
}
