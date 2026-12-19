import type { PreviewResult } from "./preview";

export const PREVIEW_FALLBACK_NOTE = "Store blocked automatic preview — enter the name and price below.";
export const PREVIEW_OK_NOTE = "Preview loaded — check the details.";

export type PreviewOutcome =
  | { ok: true; title?: string; price?: number; image?: string; note: string }
  | { ok: false; note: string };

/** Calls /api/preview-url and always resolves to a usable outcome (never throws). */
export async function loadPreview(url: string, fetchImpl: typeof fetch = fetch): Promise<PreviewOutcome> {
  try {
    const res = await fetchImpl("/api/preview-url", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: url.trim() }),
    });
    const data = (await res.json()) as PreviewResult;
    if (data && data.ok && (data.title || data.price || data.image)) {
      return { ok: true, title: data.title, price: data.price, image: data.image, note: PREVIEW_OK_NOTE };
    }
    return { ok: false, note: PREVIEW_FALLBACK_NOTE };
  } catch {
    return { ok: false, note: PREVIEW_FALLBACK_NOTE };
  }
}
