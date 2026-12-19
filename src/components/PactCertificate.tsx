"use client";

import { useRef, useState, useEffect } from "react";
import { Download } from "lucide-react";
import { formatMoney, projectedAnnual } from "@/lib/calculations";
import { type CategoryRules, type Pact } from "@/lib/types";
import { downloadPactPng, drawPact, rulesSummary } from "@/lib/pactCanvas";
import { Button, cx } from "./ui";

function fontStacks() {
  const root = getComputedStyle(document.documentElement);
  const ser = root.getPropertyValue("--font-serif").trim();
  const ui = root.getPropertyValue("--font-ui").trim();
  return {
    display: ser ? `${ser}, Georgia, serif` : "Georgia, serif",
    ui: ui ? `${ui}, system-ui, sans-serif` : "system-ui, sans-serif",
  };
}

type CertPact = Omit<Pact, "signedAt" | "name" | "signatureMode"> & Partial<Pact>;

/** In-flow certificate: pure white paper, Aged Brass double rule and seal. */
export function Certificate({ pact, rules, children }: { pact: CertPact; rules: CategoryRules; children?: React.ReactNode }) {
  const sum = rulesSummary(rules);
  return (
    <div className="border border-brass bg-white p-1.5" data-testid="pact-certificate">
      <div className="border border-brass px-5 py-8 text-center sm:px-10">
        <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-brass">The Kept Pact</p>
        <p className="display mt-2 text-7xl font-semibold leading-none">2027</p>
        <div className="mx-auto my-4 h-px w-16 bg-brass" />
        <p className="display text-2xl italic text-stone">This year I will keep what I save.</p>
        <p className="display num mt-5 text-5xl font-semibold text-sage">{formatMoney(projectedAnnual(pact.monthlySpend))}</p>
        <p className="mt-1 text-xs uppercase tracking-widest text-muted">projected 2027 savings</p>
        <dl className="mx-auto mt-6 grid max-w-sm gap-3 text-left text-sm">
          <Row k="Archetype" v={pact.archetype || "The Mindful Spender"} />
          <Row k="Red · No-Buy" v={sum.red.join(", ") || "None"} />
          <Row k="Goal" v={`${pact.goalName} · ${formatMoney(pact.goalTarget)}`} sub={pact.goalKind} />
        </dl>
        {children}
        <div className="mx-auto mt-6 flex size-12 items-center justify-center rounded-full bg-brass" aria-hidden>
          <span className="display flex size-9 items-center justify-center rounded-full border border-white/70 text-xl font-semibold text-white">K</span>
        </div>
      </div>
    </div>
  );
}

function Row({ k, v, sub }: { k: string; v: string; sub?: string }) {
  return (
    <div className="border-b border-line pb-2">
      <dt className="text-[11px] font-semibold uppercase tracking-widest text-muted">{k}</dt>
      <dd className="display text-xl font-semibold leading-tight">{v}</dd>
      {sub && <p className="text-xs text-muted">{sub}</p>}
    </div>
  );
}

export function SignedLine({ pact }: { pact: Pact }) {
  return (
    <div className="mx-auto mt-6 max-w-xs border-t border-ink/60 pt-2">
      {pact.signatureMode === "drawn" && pact.signatureImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={pact.signatureImage} alt={`Signature of ${pact.name}`} className="mx-auto h-16" />
      ) : (
        <p className="display text-4xl italic">{pact.name}</p>
      )}
      <p className="text-[11px] uppercase tracking-widest text-muted">
        Signed {new Date(pact.signedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
      </p>
    </div>
  );
}

/** Live 9:16 canvas preview of the downloadable PNG. */
export function StoryPreview({ pact, rules }: { pact: Pact; rules: CategoryRules }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { signatureImage, signatureMode, name, monthlySpend, archetype, goalName, goalTarget, signedAt } = pact;
  const sig = `${signatureMode}|${name}|${signatureImage?.length ?? 0}`;
  const redKey = JSON.stringify(rules);
  useEffect(() => {
    if (ref.current) void drawPact(ref.current, { pact, rules }, fontStacks()).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, monthlySpend, archetype, goalName, goalTarget, signedAt, redKey]);
  return (
    <div className="mx-auto w-full max-w-[260px] overflow-hidden border border-line-strong bg-white" style={{ aspectRatio: "9 / 16" }}>
      <canvas ref={ref} aria-label="9:16 Instagram Story preview of your pact" data-testid="story-canvas" className="size-full" />
    </div>
  );
}

export function ViewToggle({ value, onChange }: { value: "flow" | "story"; onChange: (v: "flow" | "story") => void }) {
  return (
    <div role="tablist" aria-label="Pact preview" className="mx-auto grid max-w-xs grid-cols-2 gap-1 rounded-full bg-linen p-1">
      {(["flow", "story"] as const).map((m) => (
        <button
          key={m}
          type="button"
          role="tab"
          aria-selected={value === m}
          onClick={() => onChange(m)}
          className={cx("min-h-10 rounded-full text-sm font-semibold", value === m ? "border border-line bg-white" : "text-stone")}
        >
          {m === "flow" ? "In-flow" : "9:16 Story"}
        </button>
      ))}
    </div>
  );
}

export function DownloadPactButton({ pact, rules }: { pact: Pact; rules: CategoryRules }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(false);
  return (
    <>
      <Button
        variant="ghost"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setErr(false);
          try {
            await downloadPactPng({ pact, rules }, fontStacks());
          } catch {
            setErr(true);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Download size={16} aria-hidden /> {busy ? "Rendering…" : "Download 9:16 Pact PNG"}
      </Button>
      {err && <p role="alert" className="text-sm text-oxblood">Couldn&apos;t render the PNG. Please try again.</p>}
    </>
  );
}

export function SignaturePad({ onChange }: { onChange: (dataUrl: string | null) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const dirty = useRef(false);

  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ratio = window.devicePixelRatio || 1;
    c.width = c.clientWidth * ratio;
    c.height = c.clientHeight * ratio;
    const ctx = c.getContext("2d");
    if (ctx) {
      ctx.scale(ratio, ratio);
      ctx.lineWidth = 2.4;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#1C1917";
    }
  }, []);

  const pos = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    const { x, y } = pos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.01, y);
    ctx.stroke();
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const ctx = ref.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = pos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    dirty.current = true;
  };
  const up = () => {
    if (!drawing.current) return;
    drawing.current = false;
    onChange(dirty.current ? ref.current!.toDataURL("image/png") : null);
  };
  const clear = () => {
    const c = ref.current!;
    c.getContext("2d")?.clearRect(0, 0, c.width, c.height);
    dirty.current = false;
    onChange(null);
  };

  return (
    <div>
      <canvas
        ref={ref}
        aria-label="Draw your signature"
        className="h-28 w-full touch-none rounded-xl border border-dashed border-line-strong bg-white"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
      />
      <button type="button" onClick={clear} className="mt-2 min-h-11 text-sm font-semibold text-stone underline underline-offset-4 hover:text-ink">
        Clear
      </button>
    </div>
  );
}
