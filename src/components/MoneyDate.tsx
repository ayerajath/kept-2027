"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { RULES, type RuleStyle } from "@/lib/types";
import { formatMoney, goalPercent, weekStart, weeklySummary } from "@/lib/calculations";
import { useStore } from "./StoreProvider";
import { Button, Card, Eyebrow, Field, ProgressBar, cx, inputCls } from "./ui";

export function MoneyDateTab() {
  const { state, saved, completeMoneyDate, setRule, notify } = useStore();
  const pact = state.pact!;
  const [extra, setExtra] = useState("");
  const [rule, setRuleState] = useState<RuleStyle>(pact.rule);
  const [allowance, setAllowance] = useState(String(state.weeklyAllowance || ""));
  const [confirmed, setConfirmed] = useState(false);

  const ws = weekStart();
  const sum = weeklySummary(state.vault, state.used);
  const doneThisWeek = state.moneyDates.some((d) => new Date(d.completedAt).getTime() >= ws.getTime());
  const extraNum = Number(extra) > 0 ? Number(extra) : 0;
  const pct = goalPercent(saved, pact.goalTarget);
  const lastDone = state.moneyDates.at(-1);

  return (
    <div className="space-y-6">
      <div>
        <Eyebrow>Weekly 10-minute ritual</Eyebrow>
        <h1 className="display mt-1 text-4xl font-semibold leading-tight">Money Date</h1>
        <p className="num mt-1 text-sm text-stone">
          {state.moneyDates.length} completed{lastDone && ` · last ${new Date(lastDone.completedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`}
        </p>
      </div>

      <Card className="space-y-4">
        <StepLabel n={1} t="This week's resisted spend" />
        <p className="display num text-6xl font-semibold text-sage" data-testid="week-resisted">{formatMoney(sum.resisted)}</p>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-xl bg-linen p-3">
            <p className="display num text-3xl font-semibold">{sum.skippedCount}</p>
            <p className="text-stone">{sum.skippedCount === 1 ? "item skipped" : "items skipped"}</p>
          </div>
          <div className="rounded-xl bg-sage-tint p-3">
            <p className="display num text-3xl font-semibold text-sage">{sum.empties}</p>
            <p className="text-stone">{sum.empties === 1 ? "empty finished" : "empties finished"}</p>
          </div>
        </div>
      </Card>

      <Card className="space-y-4">
        <StepLabel n={2} t="Sweep into your 2027 Goal" />
        <div>
          <div className="num mb-1 flex justify-between text-sm font-semibold">
            <span>{pact.goalName}</span>
            <span>{formatMoney(saved)} / {formatMoney(pact.goalTarget)} · {pct}%</span>
          </div>
          <ProgressBar value={pct} label={`${pact.goalName} progress`} />
        </div>
        <p className="text-sm text-stone">
          {sum.unsweptCount > 0
            ? `${formatMoney(sum.unsweptAmount)} from ${sum.unsweptCount} skipped ${sum.unsweptCount === 1 ? "item" : "items"} is ready to sweep.`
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
        <StepLabel n={3} t="Next week's rules" />
        <div role="radiogroup" aria-label="Rule style" className="space-y-2">
          {RULES.map((r) => (
            <button
              key={r.id}
              type="button"
              role="radio"
              aria-checked={rule === r.id}
              onClick={() => { setRuleState(r.id); setConfirmed(false); }}
              className={cx("w-full rounded-xl border p-3 text-left", rule === r.id ? "border-terracotta bg-[#FBF1EC]" : "border-line")}
            >
              <span className="display block text-lg font-semibold leading-tight">{r.label}</span>
              <span className="text-sm text-stone">{r.blurb}</span>
            </button>
          ))}
        </div>
        <Field label="Weekly low-buy allowance ($, optional)" htmlFor="m-allow">
          <input id="m-allow" className={cx(inputCls, "num")} inputMode="decimal" value={allowance} onChange={(e) => { setAllowance(e.target.value.replace(/[^0-9.]/g, "")); setConfirmed(false); }} />
        </Field>
        <Button
          className="w-full"
          onClick={() => {
            setRule(rule, Number(allowance) > 0 ? Number(allowance) : 0);
            setConfirmed(true);
            notify("Next week's pact confirmed");
          }}
        >
          Confirm next week&apos;s pact
        </Button>
        {confirmed && (
          <p role="status" className="flex items-center gap-1.5 text-sm font-semibold text-sage">
            <Check size={16} aria-hidden /> Saved: {RULES.find((r) => r.id === rule)?.label}
            {Number(allowance) > 0 && <span className="num"> · {formatMoney(Number(allowance))}/wk</span>}
          </p>
        )}
      </Card>
    </div>
  );
}

function StepLabel({ n, t }: { n: number; t: string }) {
  return (
    <h2 className="flex items-center gap-3 display text-2xl font-semibold">
      <span className="num flex size-7 items-center justify-center rounded-full bg-ink text-sm font-bold text-linen">{n}</span>
      {t}
    </h2>
  );
}
