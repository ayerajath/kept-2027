"use client";

import { useState } from "react";
import { ArrowLeft, Check } from "lucide-react";
import {
  GOAL_KINDS,
  IMPULSE_OPTIONS,
  RULES,
  type GoalKind,
  type ImpulseFocus,
  type Pact,
  type RuleStyle,
} from "@/lib/types";
import { formatMoney, projectedAnnual } from "@/lib/calculations";
import { useStore } from "./StoreProvider";
import { Button, Card, Eyebrow, Field, cx, inputCls } from "./ui";
import { Certificate, DownloadPactButton, SignaturePad, SignedLine } from "./PactCertificate";

type Answers = Omit<Pact, "name" | "signatureMode" | "signatureImage" | "signedAt">;

const DEFAULT_GOALS: Record<GoalKind, { name: string; target: number }> = {
  Trip: { name: "Italy Trip", target: 2400 },
  "Debt Payoff": { name: "Credit card payoff", target: 2000 },
  "Emergency Fund": { name: "Emergency fund", target: 2500 },
  "Big Treat": { name: "One big treat", target: 1200 },
};

function Choice({ selected, onClick, title, blurb, role }: { selected: boolean; onClick: () => void; title: string; blurb?: string; role: "radio" }) {
  return (
    <button
      type="button"
      role={role}
      aria-checked={selected}
      onClick={onClick}
      className={cx(
        "flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-colors",
        selected ? "border-terracotta bg-[#FBF1EC]" : "border-line bg-paper hover:border-stone/50",
      )}
    >
      <span>
        <span className="display block text-xl font-semibold leading-tight">{title}</span>
        {blurb && <span className="mt-0.5 block text-sm text-stone">{blurb}</span>}
      </span>
      {selected && <Check size={18} className="shrink-0 text-terracotta" aria-hidden />}
    </button>
  );
}

export function Quiz({ onSigned }: { onSigned: () => void }) {
  const { signPact } = useStore();
  const [step, setStep] = useState(1); // 1..4, 5 = pact
  const [a, setA] = useState<Answers>({
    impulse: "All of the above" as ImpulseFocus,
    monthlySpend: 220,
    rule: "strict" as RuleStyle,
    goalKind: "Trip",
    goalName: DEFAULT_GOALS.Trip.name,
    goalTarget: DEFAULT_GOALS.Trip.target,
  });
  const [impulseChosen, setImpulseChosen] = useState(false);
  const [mode, setMode] = useState<"typed" | "drawn">("typed");
  const [typed, setTyped] = useState("");
  const [drawn, setDrawn] = useState<string | null>(null);
  const [attempted, setAttempted] = useState(false);

  const goalValid = a.goalName.trim().length > 0 && a.goalTarget > 0;
  const signed = mode === "typed" ? typed.trim().length > 0 : !!drawn;

  const preview: Pact = {
    ...a,
    name: typed.trim(),
    signatureMode: mode,
    signatureImage: mode === "drawn" ? drawn ?? undefined : undefined,
    signedAt: new Date().toISOString(),
  };

  const lock = () => {
    setAttempted(true);
    if (!signed) return;
    signPact({ ...preview, name: mode === "typed" ? typed.trim() : "Signed by hand" });
    onSigned();
  };

  return (
    <main className="mx-auto w-full max-w-xl px-5 pb-16 pt-8">
      <header className="mb-8 flex items-center justify-between">
        <span className="display text-3xl font-bold tracking-tight">Kept</span>
        {step <= 4 && (
          <span className="num text-sm font-semibold text-stone" aria-label={`Step ${step} of 4`}>
            {step} / 4
          </span>
        )}
      </header>

      {step === 1 && (
        <section className="rise space-y-4">
          <Eyebrow>No-Buy 2027 · 60 seconds</Eyebrow>
          <h1 className="display text-4xl font-semibold leading-[1.05] sm:text-5xl">
            What do you impulse-buy most?
          </h1>
          <p className="text-stone">Pick the one that leaks the most money. We&apos;ll build your 2027 pact around it.</p>
          <div role="radiogroup" aria-label="Top impulse category" className="space-y-3 pt-2">
            {IMPULSE_OPTIONS.map((o) => (
              <Choice
                key={o}
                role="radio"
                title={o}
                selected={impulseChosen && a.impulse === o}
                onClick={() => {
                  setImpulseChosen(true);
                  setA({ ...a, impulse: o });
                }}
              />
            ))}
          </div>
        </section>
      )}

      {step === 2 && (
        <section className="rise space-y-4">
          <h1 className="display text-4xl font-semibold leading-[1.05]">What does it add up to each month?</h1>
          <p className="text-stone">A rough guess is perfect.</p>
          <Card className="space-y-3">
            <p className="display num text-5xl font-semibold">
              {formatMoney(a.monthlySpend)}
              <span className="text-xl text-stone">/mo</span>
            </p>
            <input
              type="range"
              min={50}
              max={600}
              step={10}
              value={a.monthlySpend}
              aria-label="Monthly impulse spend"
              onChange={(e) => setA({ ...a, monthlySpend: Number(e.target.value) })}
            />
            <div className="num flex justify-between text-xs text-stone">
              <span>$50</span>
              <span>$600</span>
            </div>
            <p className="rounded-xl bg-sage-tint p-3 text-center text-sage">
              <span className="display num text-3xl font-semibold">{formatMoney(projectedAnnual(a.monthlySpend))}</span>{" "}
              <span className="text-sm font-semibold">in 2027</span>
            </p>
          </Card>
        </section>
      )}

      {step === 3 && (
        <section className="rise space-y-4">
          <h1 className="display text-4xl font-semibold leading-[1.05]">Choose your 2027 rule style.</h1>
          <div role="radiogroup" aria-label="Rule style" className="space-y-3 pt-2">
            {RULES.map((r) => (
              <Choice key={r.id} role="radio" title={r.label} blurb={r.blurb} selected={a.rule === r.id} onClick={() => setA({ ...a, rule: r.id })} />
            ))}
          </div>
        </section>
      )}

      {step === 4 && (
        <section className="rise space-y-4">
          <h1 className="display text-4xl font-semibold leading-[1.05]">Where should the savings go?</h1>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Goal type">
            {GOAL_KINDS.map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={a.goalKind === k}
                onClick={() => setA({ ...a, goalKind: k, goalName: DEFAULT_GOALS[k].name, goalTarget: DEFAULT_GOALS[k].target })}
                className={cx(
                  "min-h-11 rounded-full border px-4 text-sm font-semibold",
                  a.goalKind === k ? "border-terracotta bg-terracotta text-white" : "border-line bg-paper hover:border-stone/50",
                )}
              >
                {k}
              </button>
            ))}
          </div>
          <Field label="Goal name" htmlFor="goal-name">
            <input id="goal-name" className={inputCls} value={a.goalName} maxLength={40} onChange={(e) => setA({ ...a, goalName: e.target.value })} />
          </Field>
          <Field label="Target ($)" htmlFor="goal-target">
            <input
              id="goal-target"
              className={cx(inputCls, "num")}
              inputMode="numeric"
              value={a.goalTarget || ""}
              onChange={(e) => setA({ ...a, goalTarget: Math.min(1_000_000, Number(e.target.value.replace(/\D/g, "")) || 0) })}
            />
          </Field>
          {!goalValid && <p role="alert" className="text-sm text-terracotta">Add a goal name and a target above $0.</p>}
        </section>
      )}

      {step === 5 && (
        <section className="rise space-y-5">
          <h1 className="display text-4xl font-semibold leading-[1.05]">Your 2027 Pact</h1>
          <Certificate pact={preview}>
            {signed && mode === "typed" ? <SignedLine pact={preview} /> : signed ? <SignedLine pact={preview} /> : (
              <div className="mx-auto mt-6 max-w-xs border-t border-ink/60 pt-2 text-[11px] uppercase tracking-widest text-stone">Sign below</div>
            )}
          </Certificate>

          <Card className="space-y-3">
            <div role="tablist" aria-label="Signature method" className="grid grid-cols-2 gap-1 rounded-full bg-linen p-1">
              {(["typed", "drawn"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={mode === m}
                  onClick={() => setMode(m)}
                  className={cx("min-h-10 rounded-full text-sm font-semibold", mode === m ? "bg-paper shadow-paper" : "text-stone")}
                >
                  {m === "typed" ? "Type name" : "Draw signature"}
                </button>
              ))}
            </div>
            {mode === "typed" ? (
              <Field label="Your name" htmlFor="sig-name">
                <input
                  id="sig-name"
                  className={cx(inputCls, "display text-2xl italic")}
                  value={typed}
                  maxLength={40}
                  placeholder="Type your name"
                  onChange={(e) => setTyped(e.target.value)}
                />
              </Field>
            ) : (
              <SignaturePad onChange={setDrawn} />
            )}
            {attempted && !signed && (
              <p role="alert" className="text-sm text-terracotta">Please sign your pact first.</p>
            )}
          </Card>

          <div className="flex flex-col gap-3">
            <Button onClick={lock} className="min-h-12 text-base">Lock in my 2027 Pact</Button>
            {signed ? (
              <DownloadPactButton pact={{ ...preview, name: mode === "typed" ? preview.name : "" }} />
            ) : (
              <p className="text-center text-xs text-stone">Sign to download your pact as a PNG.</p>
            )}
          </div>
        </section>
      )}

      {step <= 4 && (
        <div className="mt-8 flex items-center gap-3">
          {step > 1 && (
            <Button variant="ghost" onClick={() => setStep(step - 1)}>
              <ArrowLeft size={16} aria-hidden /> Back
            </Button>
          )}
          <Button
            className="flex-1"
            disabled={(step === 1 && !impulseChosen) || (step === 4 && !goalValid)}
            onClick={() => setStep(step + 1)}
          >
            {step === 4 ? "Create my pact" : "Continue"}
          </Button>
        </div>
      )}
      {step === 5 && (
        <div className="mt-6">
          <Button variant="quiet" className="min-h-11 px-0" onClick={() => setStep(4)}>
            <ArrowLeft size={14} aria-hidden /> Back
          </Button>
        </div>
      )}
    </main>
  );
}
