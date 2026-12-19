"use client";

import { useRef, useState, useEffect } from "react";
import { Download } from "lucide-react";
import { formatMoney, projectedAnnual } from "@/lib/calculations";
import { RULES, type Pact } from "@/lib/types";
import { downloadPactPng } from "@/lib/pactCanvas";
import { Button } from "./ui";

/** Printed-certificate styling. Used in the quiz flow (live preview) and Settings. */
export function Certificate({ pact, children }: { pact: Omit<Pact, "signedAt" | "name" | "signatureMode"> & Partial<Pact>; children?: React.ReactNode }) {
  const rule = RULES.find((r) => r.id === pact.rule);
  return (
    <div className="rounded-sm border border-ink/70 bg-[#FFFDF9] p-1.5 shadow-paper">
      <div className="border border-ink/30 px-5 py-8 text-center sm:px-10">
        <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-terracotta">The Kept Pact</p>
        <p className="display mt-2 text-6xl font-bold leading-none">2027</p>
        <div className="mx-auto my-4 h-px w-16 bg-terracotta" />
        <p className="display text-xl italic text-stone">This year I will keep what I save.</p>
        <p className="display num mt-5 text-5xl font-semibold text-sage">
          {formatMoney(projectedAnnual(pact.monthlySpend))}
        </p>
        <p className="mt-1 text-xs uppercase tracking-widest text-stone">projected 2027 savings</p>
        <dl className="mx-auto mt-6 grid max-w-sm gap-3 text-left text-sm">
          <Row k="Rule" v={rule?.label ?? ""} sub={rule?.blurb} />
          <Row k="Focus" v={pact.impulse} />
          <Row k="Goal" v={`${pact.goalName} · ${formatMoney(pact.goalTarget)}`} sub={pact.goalKind} />
        </dl>
        {children}
      </div>
    </div>
  );
}

function Row({ k, v, sub }: { k: string; v: string; sub?: string }) {
  return (
    <div className="border-b border-line pb-2">
      <dt className="text-[11px] font-semibold uppercase tracking-widest text-stone">{k}</dt>
      <dd className="display text-xl font-semibold leading-tight">{v}</dd>
      {sub && <p className="text-xs text-stone">{sub}</p>}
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
      <p className="text-[11px] uppercase tracking-widest text-stone">
        Signed {new Date(pact.signedAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
      </p>
    </div>
  );
}

export function DownloadPactButton({ pact }: { pact: Pact }) {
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
            const ser = getComputedStyle(document.documentElement).getPropertyValue("--font-serif").trim();
            await downloadPactPng(
              pact,
              ser ? { display: `${ser}, Georgia, serif`, ui: "system-ui, sans-serif" } : undefined,
            );
          } catch {
            setErr(true);
          } finally {
            setBusy(false);
          }
        }}
      >
        <Download size={16} aria-hidden /> {busy ? "Rendering…" : "Download Pact PNG"}
      </Button>
      {err && <p role="alert" className="text-sm text-terracotta">Couldn&apos;t render the PNG. Please try again.</p>}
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
      ctx.strokeStyle = "#1F1B18";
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
        className="h-28 w-full touch-none rounded-xl border border-dashed border-stone/50 bg-white"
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
