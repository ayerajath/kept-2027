"use client";

import { useState } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { cooldown, formatMoney, goalPercent, totalResisted, yellowAllowanceStatus } from "@/lib/calculations";
import type { VaultItem } from "@/lib/types";
import { useStore } from "./StoreProvider";
import { Button, LightPill, ProgressBar, cx, inputCls, useNow } from "./ui";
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
    notify(`Banked ${formatMoney(v.price)}`);
  };

  return (
    <div className="space-y-10">
      <section data-testid="vault-summary" className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <p className="display num text-6xl font-semibold leading-none text-sage" data-testid="banked">{formatMoney(saved)}</p>
          <button
            type="button"
            data-testid="yellow-meter"
            aria-label="My Rules"
            onClick={() => setRulesOpen(true)}
            className="num min-h-11 shrink-0 rounded-full bg-brass-tint px-3.5 text-xs font-semibold text-brass"
          >
            {y.used}/{y.limit} yellow
          </button>
        </div>
        <ProgressBar value={pct} label={`${pact.goalName} progress`} />
        <p className="num text-sm text-muted">{formatMoney(saved)} / {formatMoney(pact.goalTarget)}</p>
      </section>

      <div className="flex flex-col gap-2 sm:flex-row">
        <Button className="min-h-12 flex-1 text-base" onClick={() => setPause({})}>
          <Plus size={18} aria-hidden /> Pause an urge
        </Button>
        <input
          aria-label="Paste a shopping link"
          className={cx(inputCls, "min-h-12 sm:flex-1")}
          placeholder="Paste link"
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
        <div className="space-y-3 text-center">
          <p className="display text-2xl font-semibold text-stone">Nothing paused.</p>
          <Button
            variant="quiet"
            onClick={() => {
              addVault({ ...DEMO, status: "active", trigger: "Late-night scrolling" });
              notify("Demo paused");
            }}
          >
            Try a demo
          </Button>
        </div>
      ) : (
        <ul className="divide-y divide-line" aria-label="Active vault items">
          {active.map((v) => {
            const cd = cooldown(v.createdAt, now);
            return (
              <li key={v.id} className="space-y-3 py-5" data-testid="vault-card">
                <div className="flex items-center gap-3">
                  {v.image && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={v.image} alt="" className="size-10 shrink-0 rounded-lg object-cover" />
                  )}
                  <p className="min-w-0 flex-1 truncate font-semibold">{v.title}</p>
                  <p className="display num text-2xl font-semibold">{formatMoney(v.price)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <LightPill light={state.rules[v.category]} />
                  <span data-testid="countdown" className="num rounded-full bg-linen px-2.5 py-1 text-xs font-semibold text-stone">
                    {cd.expired ? "Ready" : cd.label.replace(" left", "")}
                  </span>
                  <div className="ml-auto flex gap-2">
                    <Button variant="sage" className="px-4" onClick={() => skip(v)}>
                      Skip · {formatMoney(v.price)}
                    </Button>
                    <Button variant="quiet" className="px-2" onClick={() => { resolveVault(v.id, "bought"); notify("Logged"); }}>
                      Bought
                    </Button>
                  </div>
                </div>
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
            <span className="text-sm font-semibold text-muted">History</span>
            <span className="num flex items-center gap-2 text-sm font-semibold text-sage">
              {formatMoney(totalResisted(state.vault))}
              <ChevronDown size={18} className={cx("transition-transform", showHistory && "rotate-180")} aria-hidden />
            </span>
          </button>
          {showHistory && (
            <ul className="mt-1 divide-y divide-line">
              {history.map((v) => (
                <li key={v.id} className="flex items-center justify-between gap-3 py-3 text-sm">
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
