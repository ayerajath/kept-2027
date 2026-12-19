import type { Pact } from "./types";
import { RULES } from "./types";
import { formatMoney, projectedAnnual } from "./calculations";

export const PACT_W = 1080;
export const PACT_H = 1350;

export interface PactFonts {
  display: string; // CSS font-family stack for the serif
  ui: string; // CSS font-family stack for the sans
}

export const DEFAULT_FONTS: PactFonts = {
  display: "Georgia, 'Times New Roman', serif",
  ui: "system-ui, -apple-system, 'Segoe UI', sans-serif",
};

const C = {
  linen: "#FAF7F2",
  paper: "#FFFFFF",
  border: "#E8E1D5",
  ink: "#1F1B18",
  stone: "#6B625A",
  terracotta: "#B85D3B",
  sage: "#4E6E58",
};

export function pactLines(pact: Pact) {
  const rule = RULES.find((r) => r.id === pact.rule);
  return {
    annual: formatMoney(projectedAnnual(pact.monthlySpend)),
    rule: rule?.label ?? "",
    ruleBlurb: rule?.blurb ?? "",
    focus: pact.impulse,
    goal: `${pact.goalName} · ${formatMoney(pact.goalTarget)}`,
  };
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(t).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Draws the 1080×1350 pact certificate onto a canvas. */
export async function drawPact(
  canvas: HTMLCanvasElement,
  pact: Pact,
  fonts: PactFonts = DEFAULT_FONTS,
): Promise<void> {
  canvas.width = PACT_W;
  canvas.height = PACT_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unsupported");
  if (typeof document !== "undefined" && document.fonts) {
    try {
      await Promise.all([
        document.fonts.load(`600 40px ${fonts.display}`),
        document.fonts.load(`italic 500 40px ${fonts.display}`),
        document.fonts.load(`500 40px ${fonts.ui}`),
        document.fonts.load(`700 40px ${fonts.ui}`),
      ]);
    } catch {
      /* fall back to default stacks */
    }
  }
  const L = pactLines(pact);

  ctx.fillStyle = C.linen;
  ctx.fillRect(0, 0, PACT_W, PACT_H);

  // Paper sheet with double hairline border
  ctx.fillStyle = C.paper;
  ctx.fillRect(60, 60, PACT_W - 120, PACT_H - 120);
  ctx.strokeStyle = C.border;
  ctx.lineWidth = 2;
  ctx.strokeRect(60, 60, PACT_W - 120, PACT_H - 120);
  ctx.strokeStyle = C.terracotta;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(84, 84, PACT_W - 168, PACT_H - 168);

  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  const cx = PACT_W / 2;

  ctx.fillStyle = C.terracotta;
  ctx.font = `700 22px ${fonts.ui}`;
  (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = "6px";
  ctx.fillText("KEPT  ·  THE PACT", cx, 170);

  ctx.fillStyle = C.ink;
  ctx.font = `600 150px ${fonts.display}`;
  (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = "0px";
  ctx.fillText("2027", cx, 330);

  ctx.font = `italic 500 44px ${fonts.display}`;
  ctx.fillStyle = C.stone;
  ctx.fillText("I promise to keep what I already have", cx, 400);
  ctx.fillText("and to keep what I'm saving.", cx, 452);

  // rule
  ctx.strokeStyle = C.border;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 90, 500);
  ctx.lineTo(cx + 90, 500);
  ctx.stroke();

  ctx.fillStyle = C.stone;
  ctx.font = `700 20px ${fonts.ui}`;
  (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = "4px";
  ctx.fillText("PROJECTED SAVINGS IN 2027", cx, 568);
  (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = "0px";

  ctx.fillStyle = C.sage;
  ctx.font = `700 150px ${fonts.display}`;
  ctx.fillText(L.annual, cx, 705);

  // details
  const rows: [string, string][] = [
    ["MY RULE", L.rule],
    ["I'M SAYING NO TO", L.focus],
    ["WHAT IT'S FOR", L.goal],
  ];
  let y = 800;
  for (const [k, v] of rows) {
    ctx.fillStyle = C.stone;
    ctx.font = `700 18px ${fonts.ui}`;
    (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = "4px";
    ctx.fillText(k, cx, y);
    (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = "0px";
    ctx.fillStyle = C.ink;
    ctx.font = `600 46px ${fonts.display}`;
    const lines = wrap(ctx, v, PACT_W - 300);
    lines.forEach((ln, i) => ctx.fillText(ln, cx, y + 46 + i * 52));
    y += 46 + lines.length * 52 + 34;
  }

  // signature
  const sigY = 1170;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - 280, sigY);
  ctx.lineTo(cx + 280, sigY);
  ctx.stroke();

  if (pact.signatureMode === "drawn" && pact.signatureImage) {
    const img = await loadImage(pact.signatureImage);
    if (img) {
      const maxW = 520;
      const maxH = 120;
      const s = Math.min(maxW / img.width, maxH / img.height);
      ctx.drawImage(img, cx - (img.width * s) / 2, sigY - img.height * s - 4, img.width * s, img.height * s);
    }
  } else {
    ctx.fillStyle = C.ink;
    let size = 78;
    ctx.font = `italic 600 ${size}px ${fonts.display}`;
    while (ctx.measureText(pact.name).width > 540 && size > 30) {
      size -= 4;
      ctx.font = `italic 600 ${size}px ${fonts.display}`;
    }
    ctx.fillText(pact.name, cx, sigY - 14);
  }

  ctx.fillStyle = C.stone;
  ctx.font = `500 20px ${fonts.ui}`;
  const d = new Date(pact.signedAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  ctx.fillText(`Signed ${d}`, cx, sigY + 40);
}

export async function pactToBlob(pact: Pact, fonts?: PactFonts): Promise<Blob> {
  const canvas = document.createElement("canvas");
  await drawPact(canvas, pact, fonts);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG failed"))), "image/png"),
  );
}

export async function downloadPactPng(pact: Pact, fonts?: PactFonts): Promise<void> {
  const blob = await pactToBlob(pact, fonts);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "kept-2027-pact.png";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
