"use client";

import { useState } from "react";
import { Flame, Sparkles, Shirt, ChevronDown } from "lucide-react";
import { CATEGORIES, type Category } from "@/lib/types";
import { formatCostPerWear, usedMetrics } from "@/lib/calculations";
import { useStore } from "./StoreProvider";
import { Button, Card, Eyebrow, Field, cx, inputCls } from "./ui";

const STARTERS: { name: string; category: Category; price?: number }[] = [
  { name: "Everyday coat", category: "Clothes", price: 180 },
  { name: "Daily SPF", category: "Beauty & Skincare", price: 32 },
  { name: "Go-to sneakers", category: "Footwear & Bags", price: 95 },
  { name: "Favorite candle", category: "Home & Lifestyle", price: 28 },
];

export function UsedTab() {
  const { state, addUsed, logWear, markEmptied, notify } = useStore();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<Category>("Clothes");
  const [price, setPrice] = useState("");
  const [error, setError] = useState<string | null>(null);
  const m = usedMetrics(state.used);

  const submit = (emptied: boolean) => {
    if (!name.trim()) return setError("Add what you used.");
    const p = price.trim() === "" ? undefined : Number(price);
    if (p !== undefined && (!Number.isFinite(p) || p < 0)) return setError("Price must be a number.");
    addUsed({ name: name.trim(), category, price: p && p > 0 ? p : undefined, emptied });
    notify(emptied ? `${name.trim()} finished — Project Pan win!` : `Logged: ${name.trim()}`);
    setName("");
    setPrice("");
    setError(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <Eyebrow>Use what you own</Eyebrow>
        <h1 className="display mt-1 text-4xl font-semibold leading-tight">Two seconds a day.</h1>
      </div>

      <div className="grid grid-cols-3 gap-3" data-testid="used-metrics">
        <Metric label="Daily streak" value={m.streak} unit={m.streak === 1 ? "day" : "days"} icon={<Flame size={16} aria-hidden />} />
        <Metric label="Project Pan wins" value={m.empties} icon={<Sparkles size={16} aria-hidden />} sage />
        <Metric label="In rotation" value={m.inRotation} icon={<Shirt size={16} aria-hidden />} />
      </div>

      {state.used.length === 0 ? (
        <Card className="text-center">
          <p className="display text-2xl font-semibold">Start with what you reached for today.</p>
          <p className="mt-1 text-stone">No closet setup. Tap one to log your first wear.</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {STARTERS.map((s) => (
              <button
                key={s.name}
                type="button"
                onClick={() => { addUsed(s); notify(`Logged: ${s.name}`); }}
                className="min-h-11 rounded-full border border-line bg-linen px-4 text-sm font-semibold hover:border-oxblood"
              >
                {s.name}
              </button>
            ))}
          </div>
        </Card>
      ) : (
        <ul className="space-y-3" aria-label="Items you use">
          {state.used.map((u) => {
            const cpw = formatCostPerWear(u.price, u.wearDates.length);
            return (
              <li key={u.id}>
                <Card className="space-y-3" data-testid="used-card">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">{u.name}</p>
                      <p className="text-xs text-muted">{u.category}</p>
                    </div>
                    {u.emptiedAt && <span className="shrink-0 rounded-full bg-sage-tint px-3 py-1 text-xs font-semibold text-sage">Project Pan win</span>}
                  </div>
                  <p className="num text-sm text-stone" data-testid="used-stats">
                    <strong className="text-ink">{u.wearDates.length}</strong> {u.wearDates.length === 1 ? "wear" : "wears"}
                    {cpw && <> · <strong className="text-ink">{cpw}</strong></>}
                  </p>
                  <div className="flex gap-2">
                    <Button variant="ghost" className="flex-1" onClick={() => { logWear(u.id); notify(`+1 wear: ${u.name}`); }}>
                      +1 Wore today
                    </Button>
                    {!u.emptiedAt && (
                      <Button variant="sage" className="flex-1" onClick={() => { markEmptied(u.id); notify(`${u.name} finished — Project Pan win!`); }}>
                        Finished (Project Pan)
                      </Button>
                    )}
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      <section>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-11 w-full items-center justify-between text-left">
          <span className="text-sm font-semibold text-stone">Add something else</span>
          <ChevronDown size={18} className={cx("text-stone transition-transform", open && "rotate-180")} aria-hidden />
        </button>
        {open && (
          <Card className="mt-2 space-y-3">
            <Field label="Item name" htmlFor="u-name">
              <input id="u-name" className={inputCls} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Category" htmlFor="u-cat">
                <select id="u-cat" className={inputCls} value={category} onChange={(e) => setCategory(e.target.value as Category)}>
                  {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                </select>
              </Field>
              <Field label="Price ($, optional)" htmlFor="u-price">
                <input id="u-price" className={cx(inputCls, "num")} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^0-9.]/g, ""))} />
              </Field>
            </div>
            {error && <p role="alert" className="text-sm font-semibold text-oxblood">{error}</p>}
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button className="flex-1" onClick={() => submit(false)}>Log as worn</Button>
              <Button variant="sage" className="flex-1" onClick={() => submit(true)}>Log as finished</Button>
            </div>
          </Card>
        )}
      </section>
    </div>
  );
}

function Metric({ label, value, unit, icon, sage }: { label: string; value: number; unit?: string; icon: React.ReactNode; sage?: boolean }) {
  return (
    <div className={cx("rounded-2xl p-3", sage ? "bg-sage-tint" : "bg-linen")}>
      <p className={cx("flex items-center gap-1", sage ? "text-sage" : "text-stone")}>{icon}</p>
      <p className="display num mt-1 text-4xl font-semibold leading-none">
        {value}
        {unit && <span className="ml-1 text-sm text-stone">{unit}</span>}
      </p>
      <p className="mt-1 text-[11px] font-semibold leading-tight text-stone">{label}</p>
    </div>
  );
}
