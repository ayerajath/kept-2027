"use client";

import { useState } from "react";
import { ChevronDown, Plus, SlidersHorizontal } from "lucide-react";
import {
  cooldown,
  formatHours,
  formatMoney,
  goalPercent,
  hoursOfWork,
  ownedSummary,
  totalResisted,
  yellowAllowanceStatus,
  yellowLeftLabel,
} from "@/lib/calculations";
import { TRIGGER_SHORT, type VaultItem } from "@/lib/types";
import { useStore } from "./StoreProvider";
import { Button, Card, Eyebrow, LightPill, ProgressBar, cx, inputCls, useNow } from "./ui";
import { TalkMeOutOfIt } from "./TalkMeOutOfIt";
import { MyRulesModal } from "./MyRulesModal";

const DEMO = { title: "Vitamin C serum", price: 68, category: "Beauty & Skincare" as const };

export function VaultTab() {
  const { state, saved, addVault, resolveVault, notify } = useStore();
  const pact = state.pact!;
  const [pause, setPause] = useState<{ url?: string } | null>(null);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [link, setLink] = useState("");
  const [showHistory, setShowHistory] = useState(false);
  const now = useNow();

  const active = state.vault.filter((v) => v.status === "active");
  const history = state.vault.filter((v) => v.status !== "active");
  const y = yellowAllowanceStatus(state.vault, state.rules, state.monthlyYellowLimit);
  const pct = goalPercent(saved, pact.goalTarget);

  const skip = (v: VaultItem) => {
    resolveVault(v.id, "skipped");
    notify(`Skipped it — ${formatMoney(v.price)} banked toward ${pact.goalName}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-3">
        <div>
          <Eyebrow>Vault</Eyebrow>
          <h1 className="display mt-1 text-4xl font-semibold leading-tight">Pause. Then decide.</h1>
        </div>
      </div>

      <Card className="space-y-4" data-testid="vault-summary">
        <div className="flex items-baseline justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">Banked toward {pact.goalName}</p>
            <p className="display num text-4xl font-semibold text-sage" data-testid="banked">{formatMoney(saved)}</p>
          </div>
          <p className="num text-sm font-semibold text-stone">{pct}% of {formatMoney(pact.goalTarget)}</p>
        </div>
        <ProgressBar value={pct} label={`${pact.goalName} progress`} />
        <div className="flex items-center justify-between gap-3">
          <p data-testid="yellow-meter" className="num text-sm font-semibold text-brass">{yellowLeftLabel(y)}</p>
          <Button variant="ghost" className="min-h-10 px-3" onClick={() => setRulesOpen(true)}>
            <SlidersHorizontal size={15} aria-hidden /> My Rules
          </Button>
        </div>
      </Card>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Button className="min-h-12 flex-1 text-base" onClick={() => setPause({})}>
          <Plus size={18} aria-hidden /> Pause an urge
        </Button>
        <input
          aria-label="Paste a shopping link"
          className={cx(inputCls, "min-h-12 sm:flex-1")}
          placeholder="…or paste a shopping link"
          value={link}
          onChange={(e) => setLink(e.target.value)}
          onPaste={(e) => {
            const t = e.clipboardData.getData("text").trim();
            if (/^https?:\/\//i.test(t)) {
              e.preventDefault();
              setLink("");
              setPause({ url: t });
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && /^https?:\/\//i.test(link.trim())) {
              setPause({ url: link.trim() });
              setLink("");
            }
          }}
        />
      </div>

      {active.length === 0 ? (
        <Card className="text-center">
          <p className="display text-2xl font-semibold">Nothing paused yet.</p>
          <p className="mx-auto mt-1 max-w-sm text-stone">Next time something tempts you, run it through Talk Me Out of It instead of your cart.</p>
          <div className="mt-4 flex flex-col justify-center gap-2 sm:flex-row">
            <Button
              variant="ghost"
              onClick={() => {
                addVault({ ...DEMO, status: "active", trigger: "Late-night scrolling" });
                notify("Demo temptation paused for 7 days.");
              }}
            >
              Try a demo temptation ($68 vitamin C serum)
            </Button>
            <Button onClick={() => setPause({})}>
              <Plus size={16} aria-hidden /> Pause an urge
            </Button>
          </div>
        </Card>
      ) : (
        <ul className="space-y-4" aria-label="Active vault items">
          {active.map((v) => {
            const cd = cooldown(v.createdAt, now);
            const owned = ownedSummary(state.used, v.category);
            return (
              <li key={v.id}>
                <Card className="space-y-3" data-testid="vault-card">
                  <div className="flex items-start gap-3">
                    {v.image && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={v.image} alt="" className="size-14 shrink-0 rounded-lg border border-line object-cover" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{v.title}</p>
                      <p className="text-xs text-muted">{v.category}{v.trigger ? ` · ${TRIGGER_SHORT[v.trigger]}` : ""}</p>
                    </div>
                    <p className="display num text-3xl font-semibold">{formatMoney(v.price)}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <LightPill light={state.rules[v.category]} />
                    {state.rules[v.category] === "yellow" && <span className="num text-xs font-semibold text-brass">{yellowLeftLabel(y)}</span>}
                    <span className="num text-xs text-stone">{formatHours(hoursOfWork(v.price, pact.hourlyRate))} of work</span>
                  </div>
                  {owned.count > 0 && (
                    <p className="rounded-xl bg-sage-tint px-3 py-2 text-sm text-sage">You already own {owned.count} {v.category} {owned.count === 1 ? "item" : "items"}.</p>
                  )}
                  <div>
                    <div className="num mb-1 flex justify-between text-xs font-semibold text-stone">
                      <span data-testid="countdown">{cd.expired ? "Cooled off — ready to decide" : cd.label}</span>
                    </div>
                    <ProgressBar value={cd.progress * 100} tone="oxblood" label={`Cooldown for ${v.title}`} />
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Button variant="sage" className="flex-1" onClick={() => skip(v)}>
                      Skipped it — bank {formatMoney(v.price)}
                    </Button>
                    <Button variant="ghost" className="flex-1 text-stone" onClick={() => { resolveVault(v.id, "bought"); notify("Logged honestly. No shame."); }}>
                      Still bought it
                    </Button>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      {history.length > 0 && (
        <section>
          <button
            type="button"
            aria-expanded={showHistory}
            onClick={() => setShowHistory(!showHistory)}
            className="flex min-h-11 w-full items-center justify-between text-left"
          >
            <span className="display text-2xl font-semibold">History</span>
            <span className="num flex items-center gap-2 text-sm font-semibold text-sage">
              {formatMoney(totalResisted(state.vault))} resisted
              <ChevronDown size={18} className={cx("transition-transform", showHistory && "rotate-180")} aria-hidden />
            </span>
          </button>
          {showHistory && (
            <ul className="mt-2 divide-y divide-line rounded-2xl border border-line bg-paper">
              {history.map((v) => (
                <li key={v.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <span className="min-w-0 truncate">{v.title}</span>
                  <span className="num flex shrink-0 items-center gap-2">
                    {formatMoney(v.price)}
                    <span className={cx("rounded-full px-2 py-0.5 text-xs font-semibold", v.status === "skipped" ? "bg-sage-tint text-sage" : "bg-linen text-stone")}>
                      {v.status === "skipped" ? "Skipped" : "Bought"}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {pause && <TalkMeOutOfIt initialUrl={pause.url} onClose={() => setPause(null)} />}
      {rulesOpen && <MyRulesModal onClose={() => setRulesOpen(false)} />}
    </div>
  );
}
