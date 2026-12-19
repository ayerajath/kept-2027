"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { TRIGGER_SHORT } from "@/lib/types";
import { formatMoney, goalPercent, topTrigger, weekStart, weeklySummary } from "@/lib/calculations";
import { useStore } from "./StoreProvider";
import { Button, ProgressBar, cx, inputCls } from "./ui";
import { RulesEditor } from "./RulesEditor";

export function MoneyDateTab() {
  const { state, saved, completeMoneyDate, setRule, setYellowLimit, notify } = useStore();
  const pact = state.pact!;
  const [extra, setExtra] = useState("");

  const ws = weekStart();
  const sum = weeklySummary(state.vault, state.used);
  const doneThisWeek = state.moneyDates.some((d) => new Date(d.completedAt).getTime() >= ws.getTime());
  const extraNum = Number(extra) > 0 ? Number(extra) : 0;
  const pct = goalPercent(saved, pact.goalTarget);
  const lastDone = state.moneyDates.at(-1);
  const top = topTrigger(state.vault, pact.triggers);

  return (
    <div className="space-y-10">
      <section className="space-y-4">
        <p className="num text-xs font-semibold text-muted">
          Week · {state.moneyDates.length} done{lastDone && ` · ${new Date(lastDone.completedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`}
        </p>
        <p className="display num text-7xl font-semibold leading-none text-sage" data-testid="week-resisted">{formatMoney(sum.resisted)}</p>
        <div className="num flex gap-6 text-sm text-stone">
          <span><strong className="text-ink" data-testid="week-skipped">{sum.skippedCount}</strong> skipped</span>
          <span><strong className="text-ink">{sum.empties}</strong> pan {sum.empties === 1 ? "win" : "wins"}</span>
        </div>
        <p data-testid="top-trigger" className="text-sm text-stone">
          Top trigger · {top ? <span className="font-semibold text-ink">{TRIGGER_SHORT[top.trigger]}{top.source === "urges" && <span className="num font-normal text-muted"> ×{top.count}</span>}</span> : "—"}
        </p>
      </section>

      <section className="space-y-4">
        <div>
          <div className="num mb-2 flex justify-between text-sm font-semibold">
            <span>{pact.goalName}</span>
            <span>{formatMoney(saved)} / {formatMoney(pact.goalTarget)}</span>
          </div>
          <ProgressBar value={pct} label={`${pact.goalName} progress`} />
        </div>
        <p className="num text-sm text-muted" data-testid="sweep-note">
          {sum.unsweptCount > 0 ? `${formatMoney(sum.unsweptAmount)} ready` : "Nothing to sweep"}
        </p>
        <input aria-label="Extra sweep ($, optional)" placeholder="Extra $ (optional)" className={cx(inputCls, "num")} inputMode="decimal" value={extra} onChange={(e) => setExtra(e.target.value.replace(/[^0-9.]/g, ""))} />
        <Button
          variant="sage"
          className="min-h-12 w-full text-base"
          onClick={() => {
            completeMoneyDate({ resisted: sum.resisted, extra: extraNum, weekStart: ws.toISOString() });
            setExtra("");
            notify(`Swept ${formatMoney(sum.unsweptAmount + extraNum)}`);
          }}
        >
          Sweep &amp; complete
        </Button>
        {doneThisWeek && (
          <p className="flex items-center justify-center gap-1.5 text-sm font-semibold text-sage">
            <Check size={16} aria-hidden /> Done this week
          </p>
        )}
      </section>

      <section className="space-y-3">
        <RulesEditor rules={state.rules} limit={state.monthlyYellowLimit} onRule={setRule} onLimit={setYellowLimit} />
      </section>
    </div>
  );
}
