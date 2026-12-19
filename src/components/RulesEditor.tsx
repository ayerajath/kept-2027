"use client";

import { Minus, Plus } from "lucide-react";
import { CATEGORIES, LIGHTS, LIGHT_LABEL, MAX_YELLOW, type Category, type CategoryRules, type Light } from "@/lib/types";
import { LightPill } from "./ui";

export function nextLight(l: Light): Light {
  return LIGHTS[(LIGHTS.indexOf(l) + 1) % LIGHTS.length];
}

/** 1-tap cycling pills per category + a Yellow monthly allowance stepper. */
export function RulesEditor({
  rules,
  limit,
  onRule,
  onLimit,
}: {
  rules: CategoryRules;
  limit: number;
  onRule: (c: Category, l: Light) => void;
  onLimit: (n: number) => void;
}) {
  return (
    <div className="space-y-4">
      <ul className="divide-y divide-line rounded-2xl border border-line">
        {CATEGORIES.map((c) => (
          <li key={c} className="flex items-center justify-between gap-3 px-4 py-2.5">
            <span className="text-sm font-semibold">{c}</span>
            <button
              type="button"
              data-testid={`rule-${c}`}
              aria-label={`${c} rule: ${LIGHT_LABEL[rules[c]]}. Tap to change.`}
              onClick={() => onRule(c, nextLight(rules[c]))}
              className="min-h-11 rounded-full"
            >
              <LightPill light={rules[c]} className="px-3 py-2 text-xs">
                {LIGHT_LABEL[rules[c]]}
              </LightPill>
            </button>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted">Red = no-buy · Yellow = limited per month · Green = essentials and replacing what you finished.</p>
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-linen px-4 py-3">
        <div>
          <p className="text-sm font-semibold">Yellow buys per month</p>
          <p className="text-xs text-muted">Your monthly allowance</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Fewer Yellow buys" disabled={limit <= 0} onClick={() => onLimit(limit - 1)} className="flex size-11 items-center justify-center rounded-full border border-line-strong bg-white disabled:opacity-40">
            <Minus size={16} aria-hidden />
          </button>
          <span data-testid="yellow-limit" className="num w-6 text-center text-xl font-semibold">{limit}</span>
          <button type="button" aria-label="More Yellow buys" disabled={limit >= MAX_YELLOW} onClick={() => onLimit(limit + 1)} className="flex size-11 items-center justify-center rounded-full border border-line-strong bg-white disabled:opacity-40">
            <Plus size={16} aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}
