"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { CATEGORIES, type Category } from "@/lib/types";
import { formatCostPerWear, usedMetrics } from "@/lib/calculations";
import { useStore } from "./StoreProvider";
import { Button, cx, inputCls } from "./ui";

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
    if (!name.trim()) return setError("Add a name.");
    const p = price.trim() === "" ? undefined : Number(price);
    if (p !== undefined && (!Number.isFinite(p) || p < 0)) return setError("Invalid price.");
    addUsed({ name: name.trim(), category, price: p && p > 0 ? p : undefined, emptied });
    notify(emptied ? "Pan win!" : `Logged ${name.trim()}`);
    setName("");
    setPrice("");
    setError(null);
  };

  return (
    <div className="space-y-10">
      <div className="grid grid-cols-3 gap-4" data-testid="used-metrics">
        <Metric label="Streak" value={m.streak} unit="d" />
        <Metric label="Pan wins" value={m.empties} sage />
        <Metric label="In rotation" value={m.inRotation} />
      </div>

      {state.used.length === 0 ? (
        <div className="space-y-4 text-center">
          <p className="display text-2xl font-semibold text-stone">Tap what you used today.</p>
          <div className="flex flex-wrap justify-center gap-2">
            {STARTERS.map((s) => (
              <button
                key={s.name}
                type="button"
                onClick={() => { addUsed(s); notify(`Logged ${s.name}`); }}
                className="min-h-11 rounded-full bg-linen px-4 text-sm font-semibold hover:bg-oxblood-tint"
              >
                {s.name}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-line" aria-label="Items you use">
          {state.used.map((u) => {
            const cpw = formatCostPerWear(u.price, u.wearDates.length);
            return (
              <li key={u.id} className="space-y-3 py-5" data-testid="used-card">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="min-w-0 truncate font-semibold">{u.name}</p>
                  {u.emptiedAt && <span className="shrink-0 rounded-full bg-sage-tint px-2.5 py-1 text-xs font-semibold text-sage">Project Pan win</span>}
                </div>
                <div className="flex items-center gap-2">
                  <p className="num text-sm text-stone" data-testid="used-stats">
                    <strong className="text-ink">{u.wearDates.length}</strong> {u.wearDates.length === 1 ? "wear" : "wears"}
                    {cpw && <> · <strong className="text-ink">{cpw}</strong></>}
                  </p>
                  <div className="ml-auto flex gap-2">
                    <Button variant="ghost" className="px-4" onClick={() => { logWear(u.id); notify(`+1 ${u.name}`); }}>
                      +1 Wore today
                    </Button>
                    {!u.emptiedAt && (
                      <Button variant="quiet" className="px-2" onClick={() => { markEmptied(u.id); notify("Pan win!"); }}>
                        Finished
                      </Button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <section>
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-11 w-full items-center justify-between text-left">
          <span className="text-sm font-semibold text-muted">Add item</span>
          <ChevronDown size={18} className={cx("text-muted transition-transform", open && "rotate-180")} aria-hidden />
        </button>
        {open && (
          <div className="mt-2 space-y-3">
            <input aria-label="Item name" placeholder="Item" className={inputCls} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
            <div className="grid grid-cols-2 gap-3">
              <select aria-label="Category" className={inputCls} value={category} onChange={(e) => setCategory(e.target.value as Category)}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
              <input aria-label="Price ($, optional)" placeholder="$ (optional)" className={cx(inputCls, "num")} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^0-9.]/g, ""))} />
            </div>
            {error && <p role="alert" className="text-sm font-semibold text-oxblood">{error}</p>}
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button className="flex-1" onClick={() => submit(false)}>Worn</Button>
              <Button variant="sage" className="flex-1" onClick={() => submit(true)}>Finished</Button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function Metric({ label, value, unit, sage }: { label: string; value: number; unit?: string; sage?: boolean }) {
  return (
    <div>
      <p className={cx("display num text-5xl font-semibold leading-none", sage && "text-sage")}>
        {value}
        {unit && <span className="ml-0.5 text-lg text-stone">{unit}</span>}
      </p>
      <p className="mt-1 text-xs font-semibold text-muted">{label}</p>
    </div>
  );
}
