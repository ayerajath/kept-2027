"use client";

import { useEffect, useRef, useState } from "react";
import { Link2 } from "lucide-react";
import { CATEGORIES, TRIGGERS, TRIGGER_SHORT, type Category, type Trigger } from "@/lib/types";
import {
  formatHours,
  formatMoney,
  goalDelayPercent,
  hoursOfWork,
  lumpFutureValue,
  ownedSummary,
  verdictFor,
  yellowAllowanceStatus,
} from "@/lib/calculations";
import { loadPreview } from "@/lib/previewClient";
import { useStore } from "./StoreProvider";
import { Button, Chip, Field, LightPill, Modal, cx, inputCls } from "./ui";

export function TalkMeOutOfIt({
  onClose,
  initialUrl = "",
  initial,
}: {
  onClose: () => void;
  initialUrl?: string;
  initial?: { title: string; price: number; category: Category };
}) {
  const { state, addVault, notify } = useStore();
  const pact = state.pact!;
  const [url, setUrl] = useState(initialUrl);
  const [fetching, setFetching] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [price, setPrice] = useState(initial ? String(initial.price) : "");
  const [category, setCategory] = useState<Category>(initial?.category ?? pact.categories[0] ?? "Clothes");
  const [image, setImage] = useState<string | undefined>();
  const [usesTen, setUsesTen] = useState<boolean | null>(null);
  const [trigger, setTrigger] = useState<Trigger | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const autoFetched = useRef(false);

  const p = Number(price);
  const priced = Number.isFinite(p) && p > 0;
  const valid = priced && title.trim().length > 0;

  const doFetch = async (target: string) => {
    if (!target.trim()) return;
    setNote(null);
    setFetching(true);
    const r = await loadPreview(target);
    setFetching(false);
    setNote(r.note);
    if (r.ok) {
      if (r.title) setTitle(r.title);
      if (r.price) setPrice(String(r.price));
      if (r.image) setImage(r.image);
    } else titleRef.current?.focus();
  };
  useEffect(() => {
    if (initialUrl && !autoFetched.current) {
      autoFetched.current = true;
      void doFetch(initialUrl);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const y = yellowAllowanceStatus(state.vault, state.rules, state.monthlyYellowLimit);
  const verdict = verdictFor(category, state.rules, y);
  const owned = ownedSummary(state.used, category);
  const hours = hoursOfWork(p, pact.hourlyRate);

  const commit = (status: "skipped" | "active") => {
    if (!valid) return;
    addVault({
      title: title.trim(),
      price: p,
      category,
      image,
      url: /^https?:\/\//i.test(url.trim()) ? url.trim() : undefined,
      trigger: trigger ?? undefined,
      usesTenPlus: usesTen ?? undefined,
      status,
    });
    notify(
      status === "skipped"
        ? `Skipped — ${formatMoney(p)} banked toward ${pact.goalName}`
        : `Paused for 7 days. ${verdict.light === "red" ? "It's on your Red list." : "Sleep on it."}`,
    );
    onClose();
  };

  return (
    <Modal title="Talk Me Out of It" onClose={onClose}>
      <div className="space-y-4" data-testid="tmo">
        <p className="text-sm text-stone">20 seconds. Run the reality check before you buy.</p>

        <Field label="Shopping link (optional)" htmlFor="t-url">
          <div className="flex gap-2">
            <input
              id="t-url"
              className={inputCls}
              type="url"
              inputMode="url"
              placeholder="https://"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onPaste={(e) => {
                const text = e.clipboardData.getData("text").trim();
                if (/^https?:\/\//i.test(text)) void doFetch(text);
              }}
            />
            <Button variant="ghost" disabled={fetching || !url.trim()} onClick={() => doFetch(url)} className="shrink-0">
              <Link2 size={16} aria-hidden /> Fetch
            </Button>
          </div>
        </Field>
        {fetching && (
          <div className="flex gap-3" aria-label="Loading preview" role="status">
            <div className="skeleton size-12 shrink-0" />
            <div className="flex-1 space-y-2 pt-1">
              <div className="skeleton h-4 w-3/4" />
              <div className="skeleton h-4 w-1/3" />
            </div>
          </div>
        )}
        {note && <p data-testid="tmo-note" className="rounded-xl bg-brass-tint p-3 text-sm text-stone">{note}</p>}

        <div className="grid grid-cols-[1fr_7rem] gap-3">
          <Field label="Item name" htmlFor="t-title">
            <input id="t-title" ref={titleRef} className={inputCls} value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <Field label="Price ($)" htmlFor="t-price">
            <input id="t-price" className={cx(inputCls, "num")} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^0-9.]/g, ""))} />
          </Field>
        </div>
        <div role="radiogroup" aria-label="Category" className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <Chip key={c} role="radio" selected={category === c} onClick={() => setCategory(c)} className="min-h-10 px-3.5">
              {c}
            </Chip>
          ))}
        </div>

        <section aria-label="Reality check" data-testid="reality-check" className="space-y-3 rounded-2xl border border-line p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted">Reality check</p>
          <div>
            <p className="text-xs text-muted">Hours of your life</p>
            <p data-testid="tmo-hours" className="num text-base font-semibold">
              {priced ? `${formatMoney(p)} = ${formatHours(hours)} of work` : "Enter a price to see the hours"}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted">Your rule verdict</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <LightPill light={verdict.light} />
              <span data-testid="tmo-verdict" className="text-sm font-semibold">{verdict.headline}</span>
            </div>
            <p className="mt-1 text-sm text-stone">{verdict.detail}</p>
          </div>
          <div>
            <p className="text-xs text-muted">What you already own</p>
            <p data-testid="tmo-owned" className="text-sm">
              {owned.count > 0 ? (
                <>
                  <strong>{owned.count} {category} {owned.count === 1 ? "item" : "items"}</strong> in rotation:{" "}
                  <span className="num">{owned.items.map((o) => `${o.name} (${o.wears}×)`).join(", ")}</span>
                </>
              ) : (
                <span className="text-stone">Nothing logged in {category} yet. Check what you already have first.</span>
              )}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted">Goal impact &amp; 10-yr cost</p>
            <p data-testid="tmo-goal" className="num text-sm font-semibold">
              {priced
                ? `Delays ${pact.goalName} by ${goalDelayPercent(p, pact.goalTarget)}% · ${formatMoney(lumpFutureValue(p, 10))} in 10 yrs at 7%`
                : "—"}
            </p>
          </div>
        </section>

        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold">Will you use this 10+ times?</legend>
          <div className="flex gap-2" role="radiogroup" aria-label="Will you use this 10+ times?">
            <Chip role="radio" selected={usesTen === true} onClick={() => setUsesTen(true)}>Yes</Chip>
            <Chip role="radio" selected={usesTen === false} onClick={() => setUsesTen(false)}>Honestly, no</Chip>
          </div>
          {usesTen === false && <p className="text-sm text-oxblood">Honest answer. That is usually a skip.</p>}
        </fieldset>
        <fieldset className="space-y-2">
          <legend className="text-sm font-semibold">What triggered this urge?</legend>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="What triggered this urge?">
            {TRIGGERS.map((t) => (
              <Chip key={t} role="radio" selected={trigger === t} onClick={() => setTrigger(trigger === t ? null : t)} className="min-h-10 px-3.5">
                {TRIGGER_SHORT[t]}
              </Chip>
            ))}
          </div>
        </fieldset>

        <div className="flex flex-col gap-2 pt-1">
          <Button variant="sage" className="min-h-12" disabled={!valid} onClick={() => commit("skipped")}>
            Skip it now — bank {priced ? formatMoney(p) : "$0"}
          </Button>
          <Button variant="ghost" className="min-h-12" disabled={!valid} onClick={() => commit("active")}>
            Cool down 7 days in Vault
          </Button>
          {!valid && <p className="text-center text-xs text-muted">Add an item name and a price to continue.</p>}
        </div>
      </div>
    </Modal>
  );
}
