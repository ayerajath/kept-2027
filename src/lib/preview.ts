export type PreviewResult =
  | { ok: true; title?: string; image?: string; price?: number }
  | { ok: false; reason: string };

const BLOCKED_SUFFIXES = [".local", ".internal", ".localhost", ".lan", ".home", ".corp"];

/** True for loopback, private, link-local, CGNAT and other non-public IP literals. */
export function isPrivateIp(host: string): boolean {
  const h = host.replace(/^\[|\]$/g, "").toLowerCase();
  const v4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    return (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) ||
      a >= 224
    );
  }
  if (h.includes(":")) {
    if (h === "::" || h === "::1") return true;
    const mapped = h.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateIp(mapped[1]);
    return /^(fc|fd|fe[89ab])/.test(h) || h.startsWith("::ffff:");
  }
  return false;
}

export function validatePreviewUrl(
  raw: unknown,
): { ok: true; url: URL } | { ok: false; reason: string } {
  if (typeof raw !== "string" || !raw.trim()) return { ok: false, reason: "Missing URL" };
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return { ok: false, reason: "That doesn't look like a valid link" };
  }
  if (url.protocol !== "http:" && url.protocol !== "https:")
    return { ok: false, reason: "Only http and https links are supported" };
  const host = url.hostname.toLowerCase();
  if (
    host === "localhost" ||
    (!host.includes(".") && !host.includes(":")) ||
    BLOCKED_SUFFIXES.some((s) => host.endsWith(s)) ||
    isPrivateIp(host)
  )
    return { ok: false, reason: "That address can't be previewed" };
  return { ok: true, url };
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#x27;/g, "'")
    .replace(/&nbsp;/g, " ")
    .trim();
}

function metaContent(html: string, keys: string[]): string | undefined {
  const tags = html.match(/<meta\b[^>]*>/gi) ?? [];
  for (const key of keys) {
    for (const tag of tags) {
      const k = tag.match(/\b(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase();
      if (k !== key) continue;
      const c = tag.match(/\bcontent\s*=\s*"([^"]*)"/i)?.[1] ?? tag.match(/\bcontent\s*=\s*'([^']*)'/i)?.[1];
      if (c) return decodeEntities(c);
    }
  }
  return undefined;
}

export function parsePrice(v: unknown): number | undefined {
  if (typeof v === "number") return v > 0 && Number.isFinite(v) ? v : undefined;
  if (typeof v !== "string") return undefined;
  const cleaned = v.replace(/[^0-9.,]/g, "");
  if (!cleaned) return undefined;
  let normalized = cleaned;
  if (cleaned.includes(",") && cleaned.includes(".")) normalized = cleaned.replace(/,/g, "");
  else if (/,\d{2}$/.test(cleaned)) normalized = cleaned.replace(",", ".");
  else normalized = cleaned.replace(/,/g, "");
  const n = parseFloat(normalized);
  return n > 0 && Number.isFinite(n) ? n : undefined;
}

function jsonLdPrice(html: string): { price?: number; name?: string; image?: string } {
  const blocks = html.match(/<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi) ?? [];
  const out: { price?: number; name?: string; image?: string } = {};
  const visit = (node: unknown, depth = 0): void => {
    if (!node || depth > 6 || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach((n) => visit(n, depth + 1));
    const o = node as Record<string, unknown>;
    const type = o["@type"];
    const isProduct = Array.isArray(type) ? type.includes("Product") : type === "Product";
    if (isProduct) {
      if (!out.name && typeof o.name === "string") out.name = o.name;
      const img = Array.isArray(o.image) ? o.image[0] : o.image;
      if (!out.image && typeof img === "string") out.image = img;
      else if (!out.image && img && typeof img === "object" && typeof (img as { url?: unknown }).url === "string")
        out.image = (img as { url: string }).url;
    }
    if ("offers" in o) {
      const offers = Array.isArray(o.offers) ? o.offers : [o.offers];
      for (const off of offers) {
        if (off && typeof off === "object") {
          const of = off as Record<string, unknown>;
          const p = parsePrice(of.price ?? of.lowPrice);
          if (p && out.price === undefined) out.price = p;
          visit(of.priceSpecification, depth + 1);
        }
      }
    }
    if ("price" in o && out.price === undefined) {
      const p = parsePrice(o.price);
      if (p) out.price = p;
    }
    if ("@graph" in o) visit(o["@graph"], depth + 1);
    if (isProduct) return;
  };
  for (const b of blocks) {
    const body = b.replace(/^<script[^>]*>/i, "").replace(/<\/script>$/i, "").trim();
    try {
      visit(JSON.parse(body));
    } catch {
      /* ignore malformed JSON-LD */
    }
  }
  return out;
}

/** Pull title, image and price out of an HTML document. Never throws. */
export function extractMetadata(html: string, baseUrl?: string): PreviewResult {
  try {
    const ld = jsonLdPrice(html);
    const titleTag = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
    const title =
      metaContent(html, ["og:title", "twitter:title"]) ??
      ld.name ??
      (titleTag ? decodeEntities(titleTag.replace(/\s+/g, " ")) : undefined);

    let image = metaContent(html, ["og:image", "og:image:secure_url", "twitter:image"]) ?? ld.image;
    if (image && baseUrl) {
      try {
        image = new URL(image, baseUrl).toString();
      } catch {
        image = undefined;
      }
    }
    if (image && !/^https?:/i.test(image)) image = undefined;

    let price =
      parsePrice(metaContent(html, ["product:price:amount", "og:price:amount", "product:sale_price:amount"])) ??
      ld.price;
    if (price === undefined) {
      const visible = html
        .replace(/<script[\s\S]*?<\/script>/gi, " ")
        .replace(/<style[\s\S]*?<\/style>/gi, " ")
        .match(/\$\s?(\d{1,3}(?:,\d{3})*(?:\.\d{2})|\d+\.\d{2})\b/);
      if (visible) price = parsePrice(visible[1]);
    }

    if (!title && !image && price === undefined)
      return { ok: false, reason: "No product details found on that page" };
    return { ok: true, title: title?.slice(0, 160), image, price };
  } catch {
    return { ok: false, reason: "Couldn't read that page" };
  }
}
