"use client";

import { useMemo, useState } from "react";
import { ArrowLeft } from "lucide-react";
import {
  CATEGORIES,
  GOAL_KINDS,
  TRIGGERS,
  defaultRules,
  type Category,
  type CategoryRules,
  type GoalKind,
  type Pact,
  type Trigger,
} from "@/lib/types";
import { deriveArchetype, formatHours, formatMoney, hoursOfWork, projectedAnnual, wealthGap } from "@/lib/calculations";
import { useStore } from "./StoreProvider";
import { Button, Card, Chip, Eyebrow, Field, cx, inputCls } from "./ui";
import { Certificate, DownloadPactButton, SignaturePad, SignedLine, StoryPreview, ViewToggle } from "./PactCertificate";
import { RulesEditor } from "./RulesEditor";

const DEFAULT_GOALS: Record<GoalKind, { name: string; target: number }> = {
  Trip: { name: "Italy Trip", target: 2400 },
  "Debt Payoff": { name: "Credit card payoff", target: 2000 },
  "Emergency Fund": { name: "Emergency fund", target: 2500 },
  "Big Treat": { name: "One big treat", target: 1200 },
};
const RATE_PRESETS = [20, 35, 50, 75];
const TOTAL = 5; // question steps; step 6 = reveal + pact

export function Quiz() {
  const { signPact } = useStore();
  const [step, setStep] = useState(1);
  const [categories, setCategories] = useState<Category[]>([]);
  const [triggers, setTriggers] = useState<Trigger[]>([]);
  const [monthly, setMonthly] = useState(220);
  const [rateText, setRateText] = useState("35");
  const [goalKind, setGoalKind] = useState<GoalKind>("Trip");
  const [goalName, setGoalName] = useState(DEFAULT_GOALS.Trip.name);
  const [goalTarget, setGoalTarget] = useState(DEFAULT_GOALS.Trip.target);
  const [rules, setRules] = useState<CategoryRules>(defaultRules());
  const [limit, setLimit] = useState(2);
  const [view, setView] = useState<"flow" | "story">("flow");
  const [mode, setMode] = useState<"typed" | "drawn">("typed");
  const [typed, setTyped] = useState("");
  const [drawn, setDrawn] = useState<string | null>(null);
  const [attempted, setAttempted] = useState(false);

  const rate = Number(rateText) > 0 ? Number(rateText) : 35;
  const goalValid = goalName.trim().length > 0 && goalTarget > 0;
  const signed = mode === "typed" ? typed.trim().length > 0 : !!drawn;
  const archetype = useMemo(() => deriveArchetype(triggers, categories), [triggers, categories]);
  const gap = wealthGap(monthly);

  const pact: Pact = {
    name: mode === "typed" ? typed.trim() : "Signed by hand",
    signatureMode: mode,
    signatureImage: mode === "drawn" ? drawn ?? undefined : undefined,
    signedAt: new Date().toISOString(),
    categories,
    triggers,
    monthlySpend: monthly,
    hourlyRate: rate,
    goalKind,
    goalName: goalName.trim(),
    goalTarget,
    archetype: archetype.name,
  };

  const toggleCategory = (c: Category) =>
    setCategories((cur) => (cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c]));
  const toggleTrigger = (t: Trigger) =>
    setTriggers((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t].slice(-2)));

  const canContinue =
    (step === 1 && categories.length > 0) ||
    (step === 2 && triggers.length > 0) ||
    step === 3 ||
    (step === 4 && goalValid) ||
    step === 5;

  const next = () => {
    if (step === 1) setRules(defaultRules(categories));
    setStep(step + 1);
  };

  const lock = () => {
    setAttempted(true);
    if (!signed) return;
    signPact(pact, rules, limit);
  };

  return (
    <main className="mx-auto w-full max-w-xl px-5 pb-16 pt-5">
      <div
        role="progressbar"
        aria-label="Quiz progress"
        aria-valuemin={0}
        aria-valuemax={TOTAL + 1}
        aria-valuenow={step}
        className="h-1 w-full overflow-hidden rounded-full bg-linen"
      >
        <div className="h-full bg-oxblood transition-all duration-300" style={{ width: `${(step / (TOTAL + 1)) * 100}%` }} />
      </div>
      <header className="mb-6 mt-3 flex min-h-11 items-center justify-between">
        {step > 1 ? (
          <button type="button" onClick={() => setStep(step - 1)} className="-ml-2 flex min-h-11 items-center gap-1 px-2 text-sm font-semibold text-stone hover:text-ink">
            <ArrowLeft size={16} aria-hidden /> Back
          </button>
        ) : (
          <span className="display text-3xl font-semibold tracking-tight">Kept</span>
        )}
        <span className="num text-xs font-semibold text-muted">{step <= TOTAL ? `${step} of ${TOTAL}` : "Your result"}</span>
      </header>

      {step === 1 && (
        <section className="rise space-y-4">
          <Eyebrow>No-Buy 2027 · 60 seconds</Eyebrow>
          <h1 className="display text-4xl font-semibold leading-[1.05] sm:text-5xl">Where do impulse buys sneak in?</h1>
          <p className="text-stone">Pick every category that leaks money.</p>
          <div role="group" aria-label="Impulse categories" className="flex flex-wrap gap-2 pt-1">
            {CATEGORIES.map((c) => (
              <Chip key={c} selected={categories.includes(c)} onClick={() => toggleCategory(c)} className="min-h-12 px-5 text-base">
                {c}
              </Chip>
            ))}
          </div>
        </section>
      )}

      {step === 2 && (
        <section className="rise space-y-4">
          <h1 className="display text-4xl font-semibold leading-[1.05]">What usually triggers an unplanned buy?</h1>
          <p className="text-stone">Pick 1–2.</p>
          <div role="group" aria-label="Impulse triggers" className="flex flex-col gap-2 pt-1">
            {TRIGGERS.map((t) => (
              <Chip key={t} selected={triggers.includes(t)} onClick={() => toggleTrigger(t)} className="min-h-12 justify-start rounded-2xl text-left text-base">
                {t}
              </Chip>
            ))}
          </div>
        </section>
      )}

      {step === 3 && (
        <section className="rise space-y-4">
          <h1 className="display text-4xl font-semibold leading-[1.05]">What does it add up to?</h1>
          <Card className="space-y-3">
            <p className="display num text-5xl font-semibold">
              {formatMoney(monthly)}
              <span className="text-xl text-stone">/mo</span>
            </p>
            <input type="range" min={50} max={600} step={10} value={monthly} aria-label="Monthly impulse spend" onChange={(e) => setMonthly(Number(e.target.value))} />
            <div className="num flex justify-between text-xs text-muted">
              <span>$50</span>
              <span>$600</span>
            </div>
          </Card>
          <Card className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">Hourly take-home (optional)</p>
            <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Hourly rate presets">
              {RATE_PRESETS.map((r) => (
                <Chip key={r} role="radio" selected={Number(rateText) === r} onClick={() => setRateText(String(r))} className="num">
                  ${r}
                </Chip>
              ))}
              <div className="relative ml-auto w-28">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">$</span>
                <input
                  aria-label="Hourly take-home rate"
                  className={cx(inputCls, "num pl-6 pr-9")}
                  inputMode="decimal"
                  value={rateText}
                  onChange={(e) => setRateText(e.target.value.replace(/[^0-9.]/g, "").slice(0, 6))}
                />
                <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">/hr</span>
              </div>
            </div>
          </Card>
          <p data-testid="quiz-live-preview" className="num rounded-2xl bg-sage-tint p-4 text-center text-lg font-semibold text-sage">
            {formatMoney(projectedAnnual(monthly))}/yr · {formatHours(hoursOfWork(projectedAnnual(monthly), rate))} of work
          </p>
        </section>
      )}

      {step === 4 && (
        <section className="rise space-y-4">
          <h1 className="display text-4xl font-semibold leading-[1.05]">Where should 2027&apos;s savings go?</h1>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Goal type">
            {GOAL_KINDS.map((k) => (
              <Chip
                key={k}
                role="radio"
                selected={goalKind === k}
                onClick={() => {
                  setGoalKind(k);
                  setGoalName(DEFAULT_GOALS[k].name);
                  setGoalTarget(DEFAULT_GOALS[k].target);
                }}
              >
                {k}
              </Chip>
            ))}
          </div>
          <Field label="Goal name" htmlFor="goal-name">
            <input id="goal-name" className={inputCls} value={goalName} maxLength={40} onChange={(e) => setGoalName(e.target.value)} />
          </Field>
          <Field label="Target ($)" htmlFor="goal-target">
            <input
              id="goal-target"
              className={cx(inputCls, "num")}
              inputMode="numeric"
              value={goalTarget || ""}
              onChange={(e) => setGoalTarget(Math.min(1_000_000, Number(e.target.value.replace(/\D/g, "")) || 0))}
            />
          </Field>
          {!goalValid && <p role="alert" className="text-sm text-oxblood">Add a goal name and a target above $0.</p>}
        </section>
      )}

      {step === 5 && (
        <section className="rise space-y-4">
          <h1 className="display text-4xl font-semibold leading-[1.05]">Your starter traffic-light rules.</h1>
          <p className="text-stone">We pre-filled these from your answers. Tap a pill to change it.</p>
          <RulesEditor rules={rules} limit={limit} onRule={(c, l) => setRules((r) => ({ ...r, [c]: l }))} onLimit={setLimit} />
        </section>
      )}

      {step === 6 && (
        <section className="rise space-y-6">
          <div>
            <Eyebrow>Your spending archetype</Eyebrow>
            <h1 data-testid="archetype-name" className="display mt-2 text-4xl font-semibold leading-[1.05] sm:text-5xl">{archetype.name}</h1>
            <p className="mt-3 text-lg text-stone">{archetype.diagnosis}</p>
            <p className="mt-3 rounded-2xl bg-brass-tint p-4 text-sm font-medium text-ink">
              <span className="font-semibold text-brass">Your first rule: </span>
              {archetype.tip}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3" data-testid="wealth-gap">
            <div className="rounded-2xl bg-linen p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">12 months</p>
              <p className="display num mt-1 text-4xl font-semibold text-sage">{formatMoney(gap.year1)}</p>
              <p className="text-xs text-muted">kept in 2027</p>
            </div>
            <div className="rounded-2xl bg-linen p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">5 years at 7%</p>
              <p className="display num mt-1 text-4xl font-semibold text-sage">{formatMoney(gap.fiveYear)}</p>
              <p className="text-xs text-muted">opportunity cost</p>
            </div>
          </div>

          <ViewToggle value={view} onChange={setView} />
          {view === "flow" ? (
            <Certificate pact={pact} rules={rules}>
              {signed ? (
                <SignedLine pact={pact} />
              ) : (
                <div className="mx-auto mt-6 max-w-xs border-t border-ink/60 pt-2 text-[11px] uppercase tracking-widest text-muted">Sign below</div>
              )}
            </Certificate>
          ) : (
            <StoryPreview pact={pact} rules={rules} />
          )}

          <Card className="space-y-3">
            <div role="tablist" aria-label="Signature method" className="grid grid-cols-2 gap-1 rounded-full bg-linen p-1">
              {(["typed", "drawn"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={mode === m}
                  onClick={() => setMode(m)}
                  className={cx("min-h-10 rounded-full text-sm font-semibold", mode === m ? "border border-line bg-white" : "text-stone")}
                >
                  {m === "typed" ? "Type name" : "Draw signature"}
                </button>
              ))}
            </div>
            {mode === "typed" ? (
              <Field label="Your name" htmlFor="sig-name">
                <input id="sig-name" className={cx(inputCls, "display text-2xl italic")} value={typed} maxLength={40} placeholder="Type your name" onChange={(e) => setTyped(e.target.value)} />
              </Field>
            ) : (
              <SignaturePad onChange={setDrawn} />
            )}
            {attempted && !signed && <p role="alert" className="text-sm text-oxblood">Please sign your pact first.</p>}
          </Card>

          <div className="flex flex-col gap-3">
            <Button onClick={lock} className="min-h-12 text-base">Sign my 2027 Pact</Button>
            {signed ? <DownloadPactButton pact={pact} rules={rules} /> : <p className="text-center text-xs text-muted">Sign to download your 9:16 pact as a PNG.</p>}
          </div>
        </section>
      )}

      {step <= TOTAL && (
        <div className="mt-8">
          <Button className="min-h-12 w-full text-base" disabled={!canContinue} onClick={next}>
            {step === TOTAL ? "Show my result" : "Continue"}
          </Button>
        </div>
      )}
    </main>
  );
}
