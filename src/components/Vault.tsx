"use client";

import { useRef, useState } from "react";
import { Link2, Plus, ImagePlus, ChevronDown } from "lucide-react";
import { CATEGORIES, type Category, type VaultItem } from "@/lib/types";
import { cooldown, formatMoney, matchSentence, matchingUsed, totalResisted } from "@/lib/calculations";
import type { PreviewResult } from "@/lib/preview";
import { useStore } from "./StoreProvider";
import { Button, Card, Eyebrow, Field, ProgressBar, cx, inputCls, useNow } from "./ui";

const EXAMPLE = { title: "Vitamin C serum", price: 68, category: "Beauty & Skincare" as Category };

function resizeImage(file: File, max = 240): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.width * k));
      c.height = Math.max(1, Math.round(img.height * k));
      c.getContext("2d")?.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.7));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("bad image"));
    };
    img.src = url;
  });
}

export function VaultTab() {
  const { state, addVault, resolveVault, notify } = useStore();
  const [link, setLink] = useState("");
  const [fetching, setFetching] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState<Category>("Clothes");
  const [image, setImage] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const now = useNow();

  const active = state.vault.filter((v) => v.status === "active");
  const history = state.vault.filter((v) => v.status !== "active");
  const liveMatch = matchSentence(category, matchingUsed(state.used, category));

  const fetchPreview = async () => {
    setNote(null);
    setFetching(true);
    try {
      const res = await fetch("/api/preview-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: link.trim() }),
      });
      const data = (await res.json()) as PreviewResult;
      if (data.ok) {
        if (data.title) setTitle(data.title);
        if (data.price) setPrice(String(data.price));
        if (data.image) setImage(data.image);
        setNote("Preview loaded — check the details and add it to your vault.");
      } else throw new Error(data.reason);
    } catch {
      setNote("Store blocked automatic preview — enter title and price below.");
      titleRef.current?.focus();
    } finally {
      setFetching(false);
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const p = Number(price);
    if (!title.trim()) return setError("Add an item name.");
    if (!Number.isFinite(p) || p <= 0) return setError("Enter a price above $0.");
    const item = addVault({
      title: title.trim(),
      price: p,
      category,
      image,
      url: /^https?:\/\//i.test(link.trim()) ? link.trim() : undefined,
    });
    const m = matchSentence(item.category, matchingUsed(state.used, item.category));
    notify(m ?? `Vaulted. Sleep on it for 7 days.`);
    setTitle("");
    setPrice("");
    setImage(undefined);
    setLink("");
    setNote(null);
    setError(null);
  };

  const skip = (v: VaultItem) => {
    resolveVault(v.id, "skipped");
    notify(`Skipped it — ${formatMoney(v.price)} banked toward your 2027 goal`);
  };

  return (
    <div className="space-y-6">
      <div>
        <Eyebrow>Impulse Cooling-Off Vault</Eyebrow>
        <h1 className="display mt-1 text-4xl font-semibold leading-tight">Wait 7 days. Then decide.</h1>
      </div>

      <Card className="space-y-4">
        <h2 className="display text-2xl font-semibold">Add a temptation</h2>
        <div className="space-y-2">
          <Field label="Shopping link (optional)" htmlFor="v-link">
            <div className="flex gap-2">
              <input id="v-link" className={inputCls} type="url" inputMode="url" placeholder="https://" value={link} onChange={(e) => setLink(e.target.value)} />
              <Button variant="ghost" disabled={fetching || !link.trim()} onClick={fetchPreview} className="shrink-0">
                <Link2 size={16} aria-hidden /> Fetch preview
              </Button>
            </div>
          </Field>
          {fetching && (
            <div className="flex gap-3" aria-label="Loading preview" role="status">
              <div className="skeleton size-14 shrink-0" />
              <div className="flex-1 space-y-2 pt-1">
                <div className="skeleton h-4 w-3/4" />
                <div className="skeleton h-4 w-1/3" />
              </div>
            </div>
          )}
          {note && <p className="rounded-xl bg-[#F6EFE3] p-3 text-sm text-stone">{note}</p>}
        </div>

        <form onSubmit={submit} className="space-y-3" noValidate>
          <Field label="Item name" htmlFor="v-title">
            <input id="v-title" ref={titleRef} className={inputCls} value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Price ($)" htmlFor="v-price">
              <input id="v-price" className={cx(inputCls, "num")} inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^0-9.]/g, ""))} />
            </Field>
            <Field label="Category" htmlFor="v-cat">
              <select id="v-cat" className={inputCls} value={category} onChange={(e) => setCategory(e.target.value as Category)}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
          </div>
          {liveMatch && <p className="rounded-xl bg-sage-tint p-3 text-sm text-sage">{liveMatch}</p>}
          <div className="flex items-center gap-3">
            <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line px-4 text-sm font-semibold hover:bg-linen">
              <ImagePlus size={16} aria-hidden /> {image ? "Change photo" : "Add photo (optional)"}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (f) setImage(await resizeImage(f).catch(() => undefined));
                }}
              />
            </label>
            {image && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={image} alt="" className="size-11 rounded-lg border border-line object-cover" />
            )}
          </div>
          {error && <p role="alert" className="text-sm font-semibold text-terracotta">{error}</p>}
          <Button type="submit" className="w-full"><Plus size={16} aria-hidden /> Add to vault</Button>
        </form>
      </Card>

      {active.length === 0 ? (
        <Card className="text-center">
          <p className="display text-2xl font-semibold">Nothing in the vault yet.</p>
          <p className="mx-auto mt-1 max-w-sm text-stone">Next time something tempts you, park it here instead of in your cart.</p>
          <Button className="mt-4" onClick={() => { const i = addVault(EXAMPLE); notify(matchSentence(i.category, matchingUsed(state.used, i.category)) ?? "Vaulted. Sleep on it for 7 days."); }}>
            Try with an example temptation ($68 vitamin C serum)
          </Button>
        </Card>
      ) : (
        <ul className="space-y-4" aria-label="Active vault items">
          {active.map((v) => {
            const cd = cooldown(v.createdAt, now);
            const m = matchSentence(v.category, matchingUsed(state.used, v.category));
            return (
              <li key={v.id}>
                <Card className="space-y-3">
                  <div className="flex gap-3">
                    {v.image && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={v.image} alt="" className="size-16 shrink-0 rounded-lg border border-line object-cover" />
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{v.title}</p>
                      <p className="text-xs text-stone">{v.category}</p>
                    </div>
                    <p className="display num text-3xl font-semibold">{formatMoney(v.price)}</p>
                  </div>
                  {m && <p className="rounded-xl bg-sage-tint p-3 text-sm text-sage">{m}</p>}
                  <div>
                    <div className="num mb-1 flex justify-between text-xs font-semibold text-stone">
                      <span>{cd.expired ? "Cooled off — ready to decide" : cd.label}</span>
                      <span>{cd.expired ? "" : "Act now anytime"}</span>
                    </div>
                    <ProgressBar value={cd.progress * 100} tone="terracotta" label={`Cooldown for ${v.title}`} />
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Button variant="sage" className="flex-1" onClick={() => skip(v)}>
                      Skipped it — bank {formatMoney(v.price)}
                    </Button>
                    <Button variant="ghost" className="flex-1 text-stone" onClick={() => { resolveVault(v.id, "bought"); notify("Logged honestly. No shame."); }}>
                      Still bought it
                    </Button>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      {history.length > 0 && (
        <section>
          <button
            type="button"
            aria-expanded={showHistory}
            onClick={() => setShowHistory(!showHistory)}
            className="flex min-h-11 w-full items-center justify-between text-left"
          >
            <span className="display text-2xl font-semibold">History</span>
            <span className="num flex items-center gap-2 text-sm font-semibold text-sage">
              {formatMoney(totalResisted(state.vault))} resisted
              <ChevronDown size={18} className={cx("transition-transform", showHistory && "rotate-180")} aria-hidden />
            </span>
          </button>
          {showHistory && (
            <ul className="mt-2 divide-y divide-line rounded-2xl border border-line bg-paper">
              {history.map((v) => (
                <li key={v.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                  <span className="min-w-0 truncate">{v.title}</span>
                  <span className="num flex shrink-0 items-center gap-2">
                    {formatMoney(v.price)}
                    <span className={cx("rounded-full px-2 py-0.5 text-xs font-semibold", v.status === "skipped" ? "bg-sage-tint text-sage" : "bg-linen text-stone")}>
                      {v.status === "skipped" ? "Skipped" : "Bought"}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
