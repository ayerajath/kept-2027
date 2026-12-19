"use client";

import { Hourglass, Scale, CalendarCheck } from "lucide-react";
import { APP_PRICE, formatMoney, projectedAnnual, skipsToPayForApp } from "@/lib/calculations";
import { useStore } from "./StoreProvider";
import { Button, Card, Eyebrow } from "./ui";

const FEATURES = [
  { icon: Hourglass, t: "Talk Me Out of It pause", d: "Hours of work, goal delay, and what you already own before you buy." },
  { icon: Scale, t: "Green / Yellow / Red rules", d: "Automatic verdict and monthly allowance meter on every urge." },
  { icon: CalendarCheck, t: "Zero-chore Project Pan & Sunday Money Date", d: "Track cost-per-wear and sweep savings to your goal." },
];

export function Paywall() {
  const { state, setPlan } = useStore();
  const pact = state.pact;
  if (!pact) return null;
  const annual = projectedAnnual(pact.monthlySpend);
  const skips = skipsToPayForApp(pact.monthlySpend);
  return (
    <main className="rise mx-auto w-full max-w-xl px-5 pb-16 pt-6">
      <p className="display mb-6 text-3xl font-semibold tracking-tight">Kept</p>
      <Eyebrow>Your pact is signed</Eyebrow>
      <h1 data-testid="paywall-headline" className="display mt-2 text-4xl font-semibold leading-[1.05] sm:text-5xl">
        Keep <span className="num text-sage">{formatMoney(annual)}</span> in 2027 for <span className="num">${APP_PRICE}/yr</span> — pays for itself in {skips} skipped {skips === 1 ? "impulse" : "impulses"}
      </h1>
      <p className="mt-3 text-stone">
        Toward {pact.goalName} ({formatMoney(pact.goalTarget)}).
      </p>

      <ul className="mt-6 space-y-3">
        {FEATURES.map(({ icon: Icon, t, d }, i) => (
          <li key={t}>
            <Card className="flex gap-4">
              <Icon size={22} className="mt-1 shrink-0 text-oxblood" aria-hidden />
              <div>
                <p className="display text-xl font-semibold leading-tight">{i + 1}. {t}</p>
                <p className="text-sm text-stone">{d}</p>
              </div>
            </Card>
          </li>
        ))}
      </ul>

      <Card className="mt-6 border-line-strong text-center">
        <p className="display num text-5xl font-semibold">${APP_PRICE}<span className="text-xl text-stone">/yr</span></p>
        <p className="num text-sm text-stone">$3.67/mo billed annually · 7-day free trial</p>
        <div className="mt-5 flex flex-col gap-3">
          <Button className="min-h-12 text-base" onClick={() => setPlan("trial-preview")}>
            Start 7-day free trial — ${APP_PRICE}/yr
          </Button>
          <p className="text-xs text-muted">Billing is disabled in this MVP preview. You won&apos;t be charged.</p>
          <Button variant="quiet" onClick={() => setPlan("free-preview")}>Continue free preview</Button>
        </div>
      </Card>
    </main>
  );
}
