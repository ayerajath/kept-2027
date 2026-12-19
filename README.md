# Kept — No-Buy 2027 + Use What You Own

A warm, editorial web-to-app MVP: take a 60-second quiz, sign your 2027 Pact, then use three tools —
an impulse **Vault** (7-day cooldown), **Used** (zero-chore wears, cost-per-wear, Project Pan), and a weekly **Money Date** that sweeps resisted spend into one 2027 goal.

Next.js 15 (App Router) · React 19 · TypeScript (strict) · Tailwind CSS v4. All data lives in `localStorage` (`kept_2027_state_v1`); Settings offers JSON export/import and reset. Billing is a preview only.

## Run

```bash
npm install
npm run dev      # http://localhost:3000
npm test         # node --test via tsx (src/lib/__tests__)
npm run lint
npm run build
```

## Layout

- `src/lib/` — pure domain logic (`calculations`, `storage`, `preview`, `pactCanvas`, `types`)
- `src/app/api/preview-url/route.ts` — link preview; always returns 200 `{ ok: false, reason }` on failure
- `src/components/` — quiz, pact certificate, paywall, app shell, tabs, settings
