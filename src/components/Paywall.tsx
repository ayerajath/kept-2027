"use client";

import { Hourglass, Shirt, CalendarCheck } from "lucide-react";
import { formatMoney, projectedAnnual } from "@/lib/calculations";
import { useStore } from "./StoreProvider";
import { Button, Card, Eyebrow } from "./ui";

const FEATURES = [
  { icon: Hourglass, t: "Impulse Cooling-Off Vault", d: "7-day pause that shows what you already own." },
  { icon: Shirt, t: "Zero-Chore Use What You Own", d: "2-second daily wears, cost-per-wear and Project Pan empties." },
  { icon: CalendarCheck, t: "Weekly 10-Min Money Date", d: "Sunday recap that sweeps resisted spend into your 2027 goal." },
];

export function Paywall() {
  const { state, setPlan } = useStore();
  const pact = state.pact;
  if (!pact) return null;
  const annual = projectedAnnual(pact.monthlySpend);
  return (
    <main className="rise mx-auto w-full max-w-xl px-5 pb-16 pt-8">
      <p className="display mb-8 text-3xl font-bold tracking-tight">Kept</p>
      <Eyebrow>Your pact is locked</Eyebrow>
      <h1 className="display mt-2 text-4xl font-semibold leading-[1.05] sm:text-5xl">
        <span className="num">$44/yr</span> to keep <span className="num text-sage">{formatMoney(annual)}</span> in 2027.
      </h1>
      <p className="mt-3 text-stone">
        Toward {pact.goalName} ({formatMoney(pact.goalTarget)}). That&apos;s a {Math.round(annual / 44)}× return.
      </p>

      <ul className="mt-6 space-y-3">
        {FEATURES.map(({ icon: Icon, t, d }, i) => (
          <li key={t}>
            <Card className="flex gap-4">
              <Icon size={22} className="mt-1 shrink-0 text-terracotta" aria-hidden />
              <div>
                <p className="display text-xl font-semibold leading-tight">{i + 1}. {t}</p>
                <p className="text-sm text-stone">{d}</p>
              </div>
            </Card>
          </li>
        ))}
      </ul>

      <Card className="mt-6 text-center">
        <p className="display num text-5xl font-semibold">$44<span className="text-xl text-stone">/year</span></p>
        <p className="num text-sm text-stone">$3.67/mo billed annually · 7-day free trial</p>
        <div className="mt-5 flex flex-col gap-3">
          <Button className="min-h-12 text-base" onClick={() => setPlan("trial-preview")}>
            Start 7-day free trial — $44/yr
          </Button>
          <p className="text-xs text-stone">Billing is disabled in this MVP preview. You won&apos;t be charged.</p>
          <Button variant="ghost" onClick={() => setPlan("free-preview")}>Continue free preview</Button>
        </div>
      </Card>
    </main>
  );
}
