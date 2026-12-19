"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { TRIGGER_SHORT } from "@/lib/types";
import { formatMoney, goalPercent, topTrigger, weekStart, weeklySummary, yellowAllowanceStatus, yellowLeftLabel } from "@/lib/calculations";
import { useStore } from "./StoreProvider";
import { Button, Card, Eyebrow, Field, ProgressBar, cx, inputCls } from "./ui";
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
  const y = yellowAllowanceStatus(state.vault, state.rules, state.monthlyYellowLimit);

  return (
    <div className="space-y-6">
      <div>
        <Eyebrow>Sunday ritual</Eyebrow>
        <h1 className="display mt-1 text-4xl font-semibold leading-tight">Money Date</h1>
        <p className="num mt-1 text-sm text-muted">
          {state.moneyDates.length} completed{lastDone && ` · last ${new Date(lastDone.completedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`}
        </p>
      </div>

      <Card className="space-y-4">
        <StepLabel n={1} t="Weekly recap" />
        <p className="display num text-6xl font-semibold text-sage" data-testid="week-resisted">{formatMoney(sum.resisted)}</p>
        <p className="-mt-3 text-sm text-stone">resisted this week</p>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-xl bg-linen p-3">
            <p className="display num text-3xl font-semibold" data-testid="week-skipped">{sum.skippedCount}</p>
            <p className="text-stone">{sum.skippedCount === 1 ? "urge skipped" : "urges skipped"}</p>
          </div>
          <div className="rounded-xl bg-sage-tint p-3">
            <p className="display num text-3xl font-semibold text-sage">{sum.empties}</p>
            <p className="text-stone">{sum.empties === 1 ? "Project Pan win" : "Project Pan wins"}</p>
          </div>
        </div>
        <div className="rounded-xl bg-brass-tint p-3" data-testid="top-trigger">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-brass">Top trigger</p>
          {top ? (
            <p className="mt-0.5 text-sm font-semibold text-ink">
              {TRIGGER_SHORT[top.trigger]}
              <span className="num font-normal text-stone">
                {top.source === "urges" ? ` · ${top.count} tagged ${top.count === 1 ? "urge" : "urges"}` : " · from your quiz"}
              </span>
            </p>
          ) : (
            <p className="mt-0.5 text-sm text-stone">Tag a trigger when you pause an urge to see your pattern.</p>
          )}
        </div>
      </Card>

      <Card className="space-y-4">
        <StepLabel n={2} t="Sweep to your 2027 goal" />
        <div>
          <div className="num mb-1 flex justify-between text-sm font-semibold">
            <span>{pact.goalName}</span>
            <span>{formatMoney(saved)} / {formatMoney(pact.goalTarget)} · {pct}%</span>
          </div>
          <ProgressBar value={pct} label={`${pact.goalName} progress`} />
        </div>
        <p className="text-sm text-stone" data-testid="sweep-note">
          {sum.unsweptCount > 0
            ? `${formatMoney(sum.unsweptAmount)} from ${sum.unsweptCount} skipped ${sum.unsweptCount === 1 ? "urge" : "urges"} is ready to sweep.`
            : "Nothing new to sweep. You can still add extra savings."}
        </p>
        <Field label="Extra sweep ($, optional)" htmlFor="m-extra">
          <input id="m-extra" className={cx(inputCls, "num")} inputMode="decimal" value={extra} onChange={(e) => setExtra(e.target.value.replace(/[^0-9.]/g, ""))} />
        </Field>
        <Button
          variant="sage"
          className="w-full"
          onClick={() => {
            completeMoneyDate({ resisted: sum.resisted, extra: extraNum, weekStart: ws.toISOString() });
            setExtra("");
            notify(`Money Date complete — ${formatMoney(sum.unsweptAmount + extraNum)} swept into ${pact.goalName}`);
          }}
        >
          Sweep &amp; complete Money Date
        </Button>
        {doneThisWeek && (
          <p className="flex items-center gap-1.5 text-sm font-semibold text-sage">
            <Check size={16} aria-hidden /> Money Date done this week
          </p>
        )}
      </Card>

      <Card className="space-y-4">
        <StepLabel n={3} t="Rules review" />
        <RulesEditor rules={state.rules} limit={state.monthlyYellowLimit} onRule={setRule} onLimit={setYellowLimit} />
        <p className="num text-sm font-semibold text-brass">{yellowLeftLabel(y)}</p>
      </Card>
    </div>
  );
}

function StepLabel({ n, t }: { n: number; t: string }) {
  return (
    <h2 className="display flex items-center gap-3 text-2xl font-semibold">
      <span className="num flex size-7 items-center justify-center rounded-full bg-ink text-sm font-bold text-white">{n}</span>
      {t}
    </h2>
  );
}
