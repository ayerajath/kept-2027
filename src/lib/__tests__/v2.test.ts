import test from "node:test";
import assert from "node:assert/strict";
import {
  annuityFutureValue,
  classifyCategory,
  deriveArchetype,
  formatHours,
  goalDelayPercent,
  hoursOfWork,
  lumpFutureValue,
  ownedSummary,
  skipsToPayForApp,
  topTrigger,
  verdictFor,
  wealthGap,
  yellowAllowanceStatus,
  cooldown,
  costPerWear,
  formatCostPerWear,
} from "../calculations";
import { loadPreview, PREVIEW_FALLBACK_NOTE } from "../previewClient";
import { normalizeState, parseState } from "../storage";
import { TRIGGERS, defaultRules, emptyState, STORAGE_KEY, type Category, type UsedItem, type VaultItem } from "../types";

test("archetype: deterministic per primary trigger, fallback to Aesthetic Replacer", () => {
  const cats: Category[] = ["Beauty & Skincare"];
  assert.equal(deriveArchetype(["Late-night scrolling"], cats).name, "The Late-Night Scroll Buyer");
  assert.equal(deriveArchetype(["TikTok / IG ads"], cats).name, "The Trend-Feed Impulse Buyer");
  assert.equal(deriveArchetype(["Sale / limited-drop FOMO"], cats).name, "The Sale FOMO Collector");
  assert.equal(deriveArchetype(["Stress or bad day"], cats).name, "The Stress-Relief Cart Filler");
  assert.equal(deriveArchetype(["Boredom"], cats).name, "The Aesthetic Replacer");
  assert.equal(deriveArchetype([], []).name, "The Aesthetic Replacer");
  // primary trigger wins; same input -> same output
  const a = deriveArchetype(["Stress or bad day", "Boredom"], cats);
  assert.deepEqual(a, deriveArchetype(["Stress or bad day", "Boredom"], cats));
  assert.equal(a.id, "stress-relief");
  assert.match(a.diagnosis, /Beauty & Skincare/);
  assert.match(a.tip, /Beauty & Skincare/);
  for (const t of TRIGGERS) assert.ok(deriveArchetype([t], cats).tip.length > 10);
  assert.match(deriveArchetype(["Boredom"], ["Clothes", "Footwear & Bags", "Home & Lifestyle"]).diagnosis, /Clothes and 2 more categories/);
});

test("hours of work and wealth gap math (7%)", () => {
  assert.equal(formatHours(hoursOfWork(2640, 35)), "75.4 hrs");
  assert.equal(formatHours(hoursOfWork(68, 35)), "1.9 hrs");
  assert.equal(formatHours(hoursOfWork(35, 35)), "1.0 hr");
  assert.equal(hoursOfWork(50, 0), 0);
  assert.equal(hoursOfWork(-5, 35), 0);
  // 5-year: 2640/yr contributions at 7% = 2640 * 5.750739 = 15182
  assert.equal(annuityFutureValue(2640, 5), 15182);
  assert.deepEqual(wealthGap(220), { year1: 2640, fiveYear: 15182 });
  assert.equal(annuityFutureValue(1000, 3, 0), 3000);
  assert.equal(annuityFutureValue(0, 5), 0);
  // 10-year lump: 68 * 1.07^10 = 133.77
  assert.equal(lumpFutureValue(68, 10), 134);
  assert.equal(lumpFutureValue(100, 0), 0);
  assert.equal(goalDelayPercent(82, 2400), 3.4);
  assert.equal(goalDelayPercent(10, 0), 0);
  assert.equal(skipsToPayForApp(220), 1);
  assert.equal(skipsToPayForApp(50), 4);
  assert.equal(skipsToPayForApp(0), 1);
});

const bought = (id: string, category: Category, at: Date): VaultItem => ({
  id, title: id, price: 40, category, light: "yellow", createdAt: at.toISOString(), status: "bought", resolvedAt: at.toISOString(),
});

test("green/yellow/red classification + monthly yellow allowance", () => {
  const rules = defaultRules(["Clothes"]);
  assert.equal(classifyCategory("Clothes", rules), "red");
  assert.equal(classifyCategory("Home & Lifestyle", rules), "yellow");
  rules["Footwear & Bags"] = "green";
  assert.equal(classifyCategory("Footwear & Bags", rules), "green");

  const now = new Date(2027, 2, 15, 12);
  const vault: VaultItem[] = [
    bought("a", "Home & Lifestyle", new Date(2027, 2, 2)), // yellow, this month
    bought("b", "Beauty & Skincare", new Date(2027, 2, 10)), // yellow, this month
    bought("c", "Home & Lifestyle", new Date(2027, 1, 20)), // last month: ignored
    bought("d", "Clothes", new Date(2027, 2, 3)), // red: not a yellow slot
    { ...bought("e", "Home & Lifestyle", new Date(2027, 2, 4)), status: "skipped" }, // skipped: free
  ];
  assert.deepEqual(yellowAllowanceStatus(vault, rules, 2, now), { used: 2, limit: 2, remaining: 0 });
  assert.deepEqual(yellowAllowanceStatus(vault, rules, 3, now), { used: 2, limit: 3, remaining: 1 });
  assert.deepEqual(yellowAllowanceStatus(vault, rules, 1, now), { used: 2, limit: 1, remaining: 0 });
  assert.deepEqual(yellowAllowanceStatus([], rules, 2, now), { used: 0, limit: 2, remaining: 2 });
  assert.deepEqual(yellowAllowanceStatus(vault, rules, 2, new Date(2027, 3, 1)), { used: 0, limit: 2, remaining: 2 });

  const y1 = { used: 1, limit: 2, remaining: 1 };
  assert.equal(verdictFor("Clothes", rules, y1).headline, "Red list — Clothes no-buy");
  assert.equal(verdictFor("Home & Lifestyle", rules, y1).headline, "Yellow — uses 2 of 2 monthly slots");
  assert.equal(verdictFor("Home & Lifestyle", rules, { used: 0, limit: 2, remaining: 2 }).headline, "Yellow — uses 1 of 2 monthly slots");
  assert.equal(verdictFor("Home & Lifestyle", rules, { used: 2, limit: 2, remaining: 0 }).light, "yellow");
  assert.equal(verdictFor("Footwear & Bags", rules, y1).light, "green");
});

test("cooldown remaining, cost-per-wear and owned summary", () => {
  const start = new Date("2027-01-01T00:00:00Z");
  assert.equal(cooldown(start.toISOString(), start.getTime()).label, "7d 0h left");
  assert.equal(cooldown(start.toISOString(), start.getTime() + 5000).label, "7d 0h left");
  assert.equal(cooldown(start.toISOString(), start.getTime() + 26 * 3600_000).label, "5d 22h left");
  assert.equal(formatCostPerWear(180, 4), "$45.00 / wear");
  assert.equal(costPerWear(180, 0), null);
  const used: UsedItem[] = [
    { id: "1", name: "Daily SPF", category: "Beauty & Skincare", createdAt: "", wearDates: ["a"] },
    { id: "2", name: "Lip balm", category: "Beauty & Skincare", createdAt: "", wearDates: ["a", "b", "c"] },
    { id: "3", name: "Old", category: "Beauty & Skincare", createdAt: "", wearDates: [], emptiedAt: "x" },
    { id: "4", name: "Coat", category: "Clothes", createdAt: "", wearDates: [] },
  ];
  const o = ownedSummary(used, "Beauty & Skincare");
  assert.equal(o.count, 2);
  assert.deepEqual(o.items, [{ name: "Lip balm", wears: 3 }, { name: "Daily SPF", wears: 1 }]);
  assert.equal(ownedSummary(used, "Footwear & Bags").count, 0);
});

test("top trigger: tagged urges win, quiz trigger is the fallback", () => {
  const mk = (id: string, trigger?: VaultItem["trigger"]): VaultItem => ({ ...bought(id, "Clothes", new Date()), status: "active", trigger });
  assert.deepEqual(topTrigger([mk("1", "Boredom"), mk("2", "Stress or bad day"), mk("3", "Stress or bad day")], ["TikTok / IG ads"]), {
    trigger: "Stress or bad day", count: 2, source: "urges",
  });
  assert.deepEqual(topTrigger([mk("1")], ["TikTok / IG ads"]), { trigger: "TikTok / IG ads", count: 0, source: "quiz" });
  assert.equal(topTrigger([], []), null);
});

test("preview-url client: success, blocked and network failure all resolve", async () => {
  const json = (body: unknown) => (async () => ({ json: async () => body })) as unknown as typeof fetch;
  const ok = await loadPreview("https://shop.example.com/p", json({ ok: true, title: "Serum", price: 68 }));
  assert.deepEqual(ok.ok && [ok.title, ok.price], ["Serum", 68]);
  const blocked = await loadPreview("https://shop.example.com/p", json({ ok: false, reason: "Store responded with 403" }));
  assert.deepEqual(blocked, { ok: false, note: PREVIEW_FALLBACK_NOTE });
  const empty = await loadPreview("https://shop.example.com/p", json({ ok: true }));
  assert.equal(empty.ok, false);
  const boom = await loadPreview("https://x.example.com", (async () => { throw new Error("network"); }) as unknown as typeof fetch);
  assert.deepEqual(boom, { ok: false, note: PREVIEW_FALLBACK_NOTE });
  const badJson = await loadPreview("https://x.example.com", (async () => ({ json: async () => { throw new Error("bad"); } })) as unknown as typeof fetch);
  assert.equal(badJson.ok, false);
});

test("state v2: key, defaults and corrupt/old data handling", () => {
  assert.equal(STORAGE_KEY, "kept_2027_state_v2");
  const e = emptyState();
  assert.equal(e.version, 2);
  assert.equal(e.monthlyYellowLimit, 2);
  assert.equal(parseState("{not json"), null);
  assert.equal(parseState(JSON.stringify({ version: 1, vault: [] })), null); // v1 shape rejected -> clean defaults
  const n = normalizeState({ version: 2, rules: { Clothes: "green", "Footwear & Bags": "bogus" }, monthlyYellowLimit: 99, vault: [{ category: "Nope", price: 3 }], used: "x", pact: { name: 1 } });
  assert.ok(n);
  assert.equal(n.rules.Clothes, "green");
  assert.equal(n.rules["Footwear & Bags"], "yellow");
  assert.equal(n.monthlyYellowLimit, 6);
  assert.deepEqual(n.vault, []);
  assert.deepEqual(n.used, []);
  assert.equal(n.pact, null);
});

test("archetype has a punchy one-liner (<= 10 words) for every trigger", () => {
  for (const t of TRIGGERS) {
    const a = deriveArchetype([t], ["Clothes"]);
    assert.ok(a.line.split(/\s+/).length <= 10 && a.line.length > 5);
  }
});
