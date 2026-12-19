"use client";

import { useEffect, useRef, useState } from "react";
import { Link2 } from "lucide-react";
import { CATEGORIES, TRIGGERS, TRIGGER_SHORT, type Category, type Trigger } from "@/lib/types";
import {
  formatHours,
  formatMoney,
  hoursOfWork,
  projectedAnnual,
  ownedSummary,
  verdictFor,
  yellowAllowanceStatus,
} from "@/lib/calculations";
import { loadPreview } from "@/lib/previewClient";
import { useStore } from "./StoreProvider";
import { Button, Chip, LightPill, Modal, cx, inputCls } from "./ui";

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
  const dailyPace = projectedAnnual(pact.monthlySpend) / 365;
  const days = dailyPace > 0 ? Math.max(1, Math.round(p / dailyPace)) : 0;
  const ruleLabel =
    verdict.light === "red" ? "Red rule" : verdict.light === "green" ? "Green rule" : y.remaining > 0 ? `Yellow ${y.used + 1}/${y.limit}` : "Yellow full";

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
    notify(status === "skipped" ? `Banked ${formatMoney(p)}` : "Cooling 7 days");
    onClose();
  };

  return (
    <Modal title="Talk Me Out of It" onClose={onClose}>
      <div className="space-y-5" data-testid="tmo">
        <div className="flex gap-2">
          <input
            id="t-url"
            aria-label="Shopping link"
            className={inputCls}
            type="url"
            inputMode="url"
            placeholder="Paste link"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onPaste={(e) => {
              const text = e.clipboardData.getData("text").trim();
              if (/^https?:\/\//i.test(text)) void doFetch(text);
            }}
          />
          <Button variant="ghost" disabled={fetching || !url.trim()} onClick={() => doFetch(url)} className="shrink-0 px-4">
            <Link2 size={16} aria-hidden /> Fetch
          </Button>
        </div>
        {fetching && (
          <div className="flex gap-3" aria-label="Loading preview" role="status">
            <div className="skeleton size-10 shrink-0" />
            <div className="flex-1 space-y-2 pt-1">
              <div className="skeleton h-3 w-3/4" />
              <div className="skeleton h-3 w-1/3" />
            </div>
          </div>
        )}
        {note && <p data-testid="tmo-note" className="text-xs text-muted">{note}</p>}

        <div className="grid grid-cols-[1fr_6.5rem] gap-3">
          <input id="t-title" aria-label="Item name" placeholder="Item" ref={titleRef} className={inputCls} value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
          <input id="t-price" aria-label="Price ($)" placeholder="$" className={cx(inputCls, "num")} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^0-9.]/g, ""))} />
        </div>
        <div role="radiogroup" aria-label="Category" className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <Chip key={c} role="radio" selected={category === c} onClick={() => setCategory(c)} className="min-h-9 px-3 text-xs">
              {c}
            </Chip>
          ))}
        </div>

        <div data-testid="reality-check" className="grid grid-cols-3 items-center gap-2 py-2 text-center">
          <div>
            <p data-testid="tmo-hours" className="display num text-3xl font-semibold leading-none">{priced ? formatHours(hours) : "—"}</p>
            <p className="mt-1 text-[11px] text-muted">of work</p>
          </div>
          <div className="flex justify-center">
            <LightPill light={verdict.light}>
              <span data-testid="tmo-verdict">{ruleLabel}</span>
            </LightPill>
          </div>
          <div>
            <p data-testid="tmo-goal" className="display num text-3xl font-semibold leading-none">{priced ? `+${days}d` : "—"}</p>
            <p className="mt-1 text-[11px] text-muted">on goal</p>
          </div>
        </div>
        {owned.count > 0 && (
          <p data-testid="tmo-owned" className="text-center text-sm text-sage">You own {owned.count} in {category}</p>
        )}

        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Reality check">
          <Chip role="radio" selected={usesTen === true} onClick={() => setUsesTen(usesTen === true ? null : true)}>Use it 10+ times</Chip>
          <Chip role="radio" selected={usesTen === false} onClick={() => setUsesTen(usesTen === false ? null : false)}>Honestly, no</Chip>
        </div>
        <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Trigger">
          {TRIGGERS.map((t) => (
            <Chip key={t} role="radio" selected={trigger === t} onClick={() => setTrigger(trigger === t ? null : t)} className="min-h-9 px-3 text-xs">
              {TRIGGER_SHORT[t]}
            </Chip>
          ))}
        </div>

        <div className="flex flex-col gap-2 pt-1">
          <Button variant="sage" className="min-h-12" disabled={!valid} onClick={() => commit("skipped")}>
            Skip · Bank {priced ? formatMoney(p) : "$0"}
          </Button>
          <Button variant="ghost" className="min-h-12" disabled={!valid} onClick={() => commit("active")}>
            Cool down 7d
          </Button>
        </div>
      </div>
    </Modal>
  );
}
