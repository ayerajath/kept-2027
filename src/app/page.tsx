"use client";

import { useStore } from "@/components/StoreProvider";
import { Quiz } from "@/components/Quiz";
import { Paywall } from "@/components/Paywall";
import { AppShell } from "@/components/AppShell";

export default function Home() {
  const { state, hydrated } = useStore();
  if (!hydrated) return <div className="min-h-dvh" aria-busy="true" />;
  if (!state.pact) return <Quiz onSigned={() => {}} />;
  if (!state.plan) return <Paywall />;
  return <AppShell />;
}
