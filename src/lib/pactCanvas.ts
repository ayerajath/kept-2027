import { CATEGORIES, type Category, type Light, type Pact, type CategoryRules } from "./types";
import { formatMoney, projectedAnnual } from "./calculations";

export const PACT_W = 1080;
export const PACT_H = 1920;

export interface PactFonts {
  display: string; // CSS font-family stack for the serif
  ui: string; // CSS font-family stack for the sans
}

export const DEFAULT_FONTS: PactFonts = {
  display: "Georgia, 'Times New Roman', serif",
  ui: "system-ui, -apple-system, 'Segoe UI', sans-serif",
};

const C = {
  paper: "#FFFFFF",
  hairline: "#E7E4DF",
  ink: "#1C1917",
  stone: "#5C554E",
  muted: "#736A61",
  brass: "#9A7B4F",
  sage: "#3F5E4D",
};

/** Plain-language summary of the lights, e.g. { red: "Clothes, Beauty & Skincare", ... }. */
export function rulesSummary(rules: CategoryRules): Record<Light, string[]> {
  const out: Record<Light, Category[]> = { red: [], yellow: [], green: [] };
  for (const c of CATEGORIES) out[rules[c]].push(c);
  return out;
}

type LS = CanvasRenderingContext2D & { letterSpacing?: string };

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

export interface PactCanvasInput {
  pact: Pact;
  rules: CategoryRules;
}

/** Draws the 1080×1920 (9:16) pact certificate onto a canvas. */
export async function drawPact(
  canvas: HTMLCanvasElement,
  { pact, rules }: PactCanvasInput,
  fonts: PactFonts = DEFAULT_FONTS,
): Promise<void> {
  canvas.width = PACT_W;
  canvas.height = PACT_H;
  const ctx = canvas.getContext("2d") as LS | null;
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
  const cx = PACT_W / 2;
  const spacing = (px: number) => {
    ctx.letterSpacing = `${px}px`;
  };

  ctx.fillStyle = C.paper;
  ctx.fillRect(0, 0, PACT_W, PACT_H);

  // Brass double rule
  ctx.strokeStyle = C.brass;
  ctx.lineWidth = 3;
  ctx.strokeRect(70, 150, PACT_W - 140, PACT_H - 300);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(94, 174, PACT_W - 188, PACT_H - 348);

  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";

  ctx.fillStyle = C.brass;
  ctx.font = `700 24px ${fonts.ui}`;
  spacing(8);
  ctx.fillText("THE KEPT PACT", cx, 290);
  spacing(0);

  ctx.fillStyle = C.ink;
  ctx.font = `600 230px ${fonts.display}`;
  ctx.fillText("2027", cx, 510);

  ctx.font = `italic 500 52px ${fonts.display}`;
  ctx.fillStyle = C.stone;
  ctx.fillText("This year I will keep what I own", cx, 600);
  ctx.fillText("and keep what I save.", cx, 662);

  ctx.strokeStyle = C.brass;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 100, 720);
  ctx.lineTo(cx + 100, 720);
  ctx.stroke();

  ctx.fillStyle = C.muted;
  ctx.font = `700 22px ${fonts.ui}`;
  spacing(5);
  ctx.fillText("PROJECTED 2027 SAVINGS", cx, 800);
  spacing(0);

  ctx.fillStyle = C.sage;
  ctx.font = `700 190px ${fonts.display}`;
  ctx.fillText(formatMoney(projectedAnnual(pact.monthlySpend)), cx, 960);

  const sum = rulesSummary(rules);
  const rows: [string, string][] = [
    ["MY ARCHETYPE", pact.archetype || "The Mindful Spender"],
    ["RED · NO-BUY", sum.red.join(", ") || "None"],
    ["WHAT IT'S FOR", `${pact.goalName} · ${formatMoney(pact.goalTarget)}`],
  ];
  let y = 1060;
  for (const [k, v] of rows) {
    ctx.fillStyle = C.muted;
    ctx.font = `700 20px ${fonts.ui}`;
    spacing(5);
    ctx.fillText(k, cx, y);
    spacing(0);
    ctx.fillStyle = C.ink;
    ctx.font = `600 52px ${fonts.display}`;
    const lines = wrap(ctx, v, PACT_W - 320);
    lines.forEach((ln, i) => ctx.fillText(ln, cx, y + 56 + i * 58));
    y += 56 + lines.length * 58 + 40;
  }

  // signature
  const sigY = 1590;
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx - 290, sigY);
  ctx.lineTo(cx + 290, sigY);
  ctx.stroke();

  if (pact.signatureMode === "drawn" && pact.signatureImage) {
    const img = await loadImage(pact.signatureImage);
    if (img) {
      const s = Math.min(540 / img.width, 130 / img.height);
      ctx.drawImage(img, cx - (img.width * s) / 2, sigY - img.height * s - 4, img.width * s, img.height * s);
    }
  } else {
    ctx.fillStyle = C.ink;
    let size = 84;
    ctx.font = `italic 600 ${size}px ${fonts.display}`;
    while (ctx.measureText(pact.name).width > 560 && size > 30) {
      size -= 4;
      ctx.font = `italic 600 ${size}px ${fonts.display}`;
    }
    ctx.fillText(pact.name, cx, sigY - 16);
  }

  ctx.fillStyle = C.muted;
  ctx.font = `500 22px ${fonts.ui}`;
  const d = new Date(pact.signedAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  ctx.fillText(`Signed ${d}`, cx, sigY + 44);

  // brass seal
  const sx = cx;
  const sy = 1745;
  ctx.fillStyle = C.brass;
  ctx.beginPath();
  ctx.arc(sx, sy, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = C.paper;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx, sy, 38, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = C.paper;
  ctx.font = `700 34px ${fonts.display}`;
  ctx.fillText("K", sx, sy + 12);
}

export async function pactToBlob(input: PactCanvasInput, fonts?: PactFonts): Promise<Blob> {
  const canvas = document.createElement("canvas");
  await drawPact(canvas, input, fonts);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("PNG failed"))), "image/png"),
  );
}

export async function downloadPactPng(input: PactCanvasInput, fonts?: PactFonts): Promise<void> {
  const blob = await pactToBlob(input, fonts);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "kept-2027-pact-9x16.png";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
