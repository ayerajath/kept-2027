import { NextResponse } from "next/server";
import { lookup } from "node:dns/promises";
import { extractMetadata, isPrivateIp, validatePreviewUrl } from "@/lib/preview";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UA = "KeptPreviewBot/1.0 (+link preview for personal savings app)";
const MAX_BYTES = 1_500_000;
const MAX_REDIRECTS = 3;

const fail = (reason: string) => NextResponse.json({ ok: false, reason }, { status: 200 });

async function resolvesPublic(host: string): Promise<boolean> {
  if (/^[\d.]+$/.test(host) || host.includes(":")) return !isPrivateIp(host);
  const addrs = await lookup(host, { all: true });
  return addrs.length > 0 && addrs.every((a) => !isPrivateIp(a.address));
}

async function readLimited(res: Response): Promise<string> {
  const reader = res.body?.getReader();
  if (!reader) return "";
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (total < MAX_BYTES) {
    const { done, value } = await reader.read();
    if (done || !value) break;
    chunks.push(value);
    total += value.length;
  }
  reader.cancel().catch(() => {});
  return new TextDecoder().decode(Buffer.concat(chunks));
}

export async function POST(req: Request) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);
  try {
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return fail("Invalid request");
    }
    const raw = (body as { url?: unknown } | null)?.url;
    let current = validatePreviewUrl(raw);
    if (!current.ok) return fail(current.reason);

    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      if (!(await resolvesPublic(current.url.hostname.replace(/^\[|\]$/g, ""))))
        return fail("That address can't be previewed");
      const res = await fetch(current.url, {
        method: "GET",
        redirect: "manual",
        signal: controller.signal,
        headers: { "User-Agent": UA, Accept: "text/html,application/xhtml+xml" },
      });
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get("location");
        if (!loc) return fail("Store blocked the preview");
        const next = validatePreviewUrl(new URL(loc, current.url).toString());
        if (!next.ok) return fail(next.reason);
        current = next;
        continue;
      }
      if (!res.ok) return fail(`Store responded with ${res.status}`);
      const type = res.headers.get("content-type") ?? "";
      if (type && !/html|xml/i.test(type)) return fail("That link isn't a web page");
      const html = await readLimited(res);
      return NextResponse.json(extractMetadata(html, current.url.toString()), { status: 200 });
    }
    return fail("Too many redirects");
  } catch (e) {
    const aborted = e instanceof Error && e.name === "AbortError";
    return fail(aborted ? "The store took too long to respond" : "Couldn't reach that page");
  } finally {
    clearTimeout(timer);
  }
}
