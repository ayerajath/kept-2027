import test from "node:test";
import assert from "node:assert/strict";
import {
  cooldown,
  costPerWear,
  formatCostPerWear,
  formatRemaining,
  goalPercent,
  goalSaved,
  weeklySummary,
  weekStart,
  dailyStreak,
  projectedAnnual,
  matchSentence,
  matchingUsed,
} from "../calculations";
import { extractMetadata, validatePreviewUrl, isPrivateIp } from "../preview";
import type { UsedItem, VaultItem } from "../types";

const HOUR = 3600_000;
const DAY = 24 * HOUR;

test("cost per wear: with price, multiple wears, none, zero-wear guard", () => {
  assert.equal(costPerWear(145, 10), 14.5);
  assert.equal(formatCostPerWear(145, 10), "$14.50 / wear");
  assert.equal(costPerWear(undefined, 5), null);
  assert.equal(formatCostPerWear(undefined, 5), null);
  assert.equal(costPerWear(0, 5), null);
  assert.equal(costPerWear(100, 0), null);
  assert.equal(formatCostPerWear(100, 0), null);
  assert.equal(costPerWear(60, 3), 20);
});

test("cooldown: active, expired, formatting", () => {
  const start = new Date("2027-01-01T00:00:00Z");
  const c = cooldown(start.toISOString(), start.getTime() + HOUR);
  assert.equal(c.expired, false);
  assert.equal(c.label, "6d 23h left");
  assert.ok(c.progress > 0 && c.progress < 0.01);
  const half = cooldown(start.toISOString(), start.getTime() + 3.5 * DAY);
  assert.equal(half.progress, 0.5);
  const done = cooldown(start.toISOString(), start.getTime() + 8 * DAY);
  assert.equal(done.expired, true);
  assert.equal(done.remainingMs, 0);
  assert.equal(done.progress, 1);
  assert.equal(done.label, "Cooled off");
  assert.equal(formatRemaining(5 * HOUR + 12 * 60000), "5h 12m left");
  assert.equal(formatRemaining(10 * 60000), "10m left");
  // clock skew: created in the future never exceeds 7 days
  assert.equal(cooldown(new Date(start.getTime() + DAY).toISOString(), start.getTime()).remainingMs, 7 * DAY);
});

const v = (id: string, price: number, status: VaultItem["status"], resolvedAt?: string, sweptAt?: string): VaultItem => ({
  id, title: id, price, category: "Clothes", createdAt: "2027-01-01T00:00:00Z", status, resolvedAt, sweptAt,
});

test("money date: weekly resisted spend, goal progress and sweep math", () => {
  // Wed 2027-03-10 local; week starts Mon 2027-03-08
  const now = new Date(2027, 2, 10, 12);
  assert.equal(weekStart(now).getDate(), 8);
  assert.equal(weekStart(new Date(2027, 2, 14, 20)).getDate(), 8); // Sunday belongs to same week
  const vault = [
    v("a", 68, "skipped", new Date(2027, 2, 9, 10).toISOString()),
    v("b", 30.5, "skipped", new Date(2027, 2, 10, 9).toISOString()),
    v("c", 100, "skipped", new Date(2027, 2, 1, 9).toISOString(), new Date(2027, 2, 2).toISOString()),
    v("d", 50, "bought", new Date(2027, 2, 9).toISOString()),
    v("e", 20, "active"),
  ];
  const used: UsedItem[] = [
    { id: "u", name: "Serum", category: "Beauty & Skincare", createdAt: "", wearDates: [], emptiedAt: new Date(2027, 2, 9).toISOString() },
    { id: "w", name: "Old", category: "Beauty & Skincare", createdAt: "", wearDates: [], emptiedAt: new Date(2027, 1, 1).toISOString() },
  ];
  const s = weeklySummary(vault, used, now);
  assert.equal(s.resisted, 98.5);
  assert.equal(s.skippedCount, 2);
  assert.equal(s.empties, 1);
  assert.equal(s.unsweptCount, 2);
  assert.equal(s.unsweptAmount, 98.5);
  const saved = goalSaved({ vault, extras: [{ id: "x", at: "", amount: 25 }] });
  assert.equal(saved, 223.5);
  assert.equal(goalPercent(saved, 2400), 9);
  assert.equal(goalPercent(5000, 2400), 100);
  assert.equal(goalPercent(10, 0), 0);
  assert.equal(projectedAnnual(220), 2640);
});

test("streak counts consecutive days ending today or yesterday", () => {
  const now = new Date(2027, 5, 10, 15);
  const d = (back: number) => new Date(2027, 5, 10 - back, 9).toISOString();
  const mk = (dates: string[]): UsedItem => ({ id: "1", name: "x", category: "Clothes", createdAt: "", wearDates: dates });
  assert.equal(dailyStreak([mk([d(0), d(1), d(2), d(4)])], now), 3);
  assert.equal(dailyStreak([mk([d(1), d(2)])], now), 2);
  assert.equal(dailyStreak([mk([d(3)])], now), 0);
  assert.equal(dailyStreak([], now), 0);
});

test("category match sentence", () => {
  const items: UsedItem[] = [
    { id: "1", name: "Daily SPF", category: "Beauty & Skincare", createdAt: "", wearDates: [] },
    { id: "2", name: "Lip balm", category: "Beauty & Skincare", createdAt: "", wearDates: [] },
    { id: "3", name: "Coat", category: "Clothes", createdAt: "", wearDates: [] },
  ];
  const m = matchingUsed(items, "Beauty & Skincare");
  assert.equal(matchSentence("Beauty & Skincare", m), "You already have 2 Beauty & Skincare items in rotation: Daily SPF, Lip balm");
  assert.equal(matchSentence("Home & Lifestyle", []), null);
});

test("preview: metadata extraction", () => {
  const og = extractMetadata(
    `<html><head><title>Fallback</title><meta property="og:title" content="Vitamin C Serum &amp; More"><meta property="og:image" content="/img/a.jpg"><meta property="product:price:amount" content="68.00"></head></html>`,
    "https://shop.example.com/p/1",
  );
  assert.deepEqual(og, { ok: true, title: "Vitamin C Serum & More", image: "https://shop.example.com/img/a.jpg", price: 68 });

  const ld = extractMetadata(
    `<title>Jeans</title><script type="application/ld+json">{"@type":"Product","name":"Go-to Jeans","offers":{"@type":"Offer","price":"128.50"}}</script>`,
  );
  assert.equal(ld.ok && ld.price, 128.5);
  assert.equal(ld.ok && ld.title, "Go-to Jeans");

  const visible = extractMetadata(`<title>Lamp</title><body>Now only $1,249.99 today</body>`);
  assert.equal(visible.ok && visible.price, 1249.99);

  const none = extractMetadata("<html><body>nothing</body></html>");
  assert.equal(none.ok, false);
  assert.equal(extractMetadata("").ok, false);
});

test("preview: invalid and blocked URLs fall back gracefully", () => {
  for (const bad of ["", "not a url", "ftp://example.com/x", "javascript:alert(1)", "http://localhost:3000", "http://127.0.0.1/", "http://10.0.0.5/", "http://192.168.1.1/", "http://169.254.169.254/latest", "http://[::1]/", "http://intranet/", "http://printer.local/", null, 42]) {
    const r = validatePreviewUrl(bad);
    assert.equal(r.ok, false, String(bad));
  }
  assert.equal(validatePreviewUrl("https://www.example.com/item?id=1").ok, true);
  assert.equal(isPrivateIp("172.20.1.1"), true);
  assert.equal(isPrivateIp("8.8.8.8"), false);
});
