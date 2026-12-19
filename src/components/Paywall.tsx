"use client";

import { APP_PRICE, formatMoney, projectedAnnual } from "@/lib/calculations";
import { useStore } from "./StoreProvider";
import { Button } from "./ui";

const FEATURES = ["Talk Me Out of It", "Green · Yellow · Red rules", "Weekly Money Date"];

export function Paywall() {
  const { state, setPlan } = useStore();
  const pact = state.pact;
  if (!pact) return null;
  const annual = projectedAnnual(pact.monthlySpend);
  return (
    <main className="rise mx-auto w-full max-w-xl px-6 pb-16 pt-6">
      <p className="display mb-12 text-3xl font-semibold tracking-tight">Kept</p>
      <h1 data-testid="paywall-headline" className="display text-5xl font-semibold leading-[1.05] sm:text-6xl">
        Keep <span className="num text-sage">{formatMoney(annual)}</span> in 2027
      </h1>

      <ul className="mt-10 space-y-3 text-lg">
        {FEATURES.map((t) => (
          <li key={t} className="flex items-center gap-3">
            <span aria-hidden className="size-1.5 rounded-full bg-oxblood" />
            {t}
          </li>
        ))}
      </ul>

      <div className="mt-12 text-center">
        <p data-testid="paywall-price" className="display num text-4xl font-semibold">${APP_PRICE}/yr · 7-day free trial</p>
        <div className="mt-6 flex flex-col items-center gap-2">
          <Button className="min-h-12 w-full text-base" onClick={() => setPlan("trial-preview")}>
            Start free trial
          </Button>
          <Button variant="quiet" onClick={() => setPlan("free-preview")}>Continue free</Button>
          <p className="text-xs text-muted">Preview · no charge</p>
        </div>
      </div>
    </main>
  );
}
