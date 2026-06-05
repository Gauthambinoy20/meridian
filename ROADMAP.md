# Roadmap — Meridian

Migration of the real-time global-intelligence dashboard into a clean,
single-author repository, then hardened to portfolio grade. Percentages are
cumulative against the milestones below.

## Milestones

- [x] **0.1 Scaffold** — Next.js 15 + TypeScript, tooling, env template, license ..... 8% (`5509b9b` → `a4f43a5`)
- [x] **0.2 Test harness** — Vitest + jsdom + global setup ............................ 11% (`4455000`)
- [x] **0.3 Core library** — types, Zod schemas, formatters, constants, circuit
      breaker, live-stats, chart theme, 200+ API catalog ............................. 25% (`461d33b` → `fef41b6`)
- [x] **0.4 API routes** — 18 server routes across environmental, financial, space,
      tech/news, countries, AI query, SSE stream + health ............................ 42% (`c52afa1` → `c3455e6`)
- [x] **0.5 Hooks** — SWR data hooks, theme/ambient, pointer interactions ............. 50% (`b843c8c` → `ca069fd`)
- [x] **0.6 UI primitives** — metrics, states, table, palette, maps, backgrounds,
      AI sidebar ..................................................................... 65% (`3401138` → `ba4b647`)
- [x] **0.7 Hero + AI overlays** — Cesium 3D globe, AI feature panel ................... 70% (`dd157b8` → `29e3ae0`)
- [x] **0.8 Tab views** — 16 dashboard tabs wired to their hooks ...................... 80% (`4916050` → `a7423d0`)
- [x] **0.9 App shell** — Dashboard/Header/Sidebar, root layout, global styles, types . 87% (`9a78ca7` → `31fc654`)
- [x] **1.0 Deploy + docs** — Dockerfile, Vercel config, README, architecture, API ... 92% (`37cf457` → `293d6d2`)
- [x] **1.1 Security fix** — patch Next.js + ws advisories (npm audit clean) .......... 94% (`7e7087a`)
- [x] **1.2 CI/CD** — standard pipeline, security scans, CodeQL, Dependabot ........... 98% (`17c3174` → `45b8e5f`)
- [x] **1.3 Diagrams** — architecture, DFD, sequence (Mermaid, in `docs/`) ............ 99%
- [ ] **1.4 Screenshots** — ≥4 captures from a real run, embedded in the README ...... 100%

## Quality baseline (verified locally)

- `tsc --noEmit` — clean
- `vitest run` — **417 tests** across 41 files, all green
- `next lint` — no warnings or errors
- `next build` — succeeds (18 routes)
- `npm audit` — 0 vulnerabilities

## Known issues / notes

- Circuit breaker and Zod validation are applied to the routes that benefit
  most (markets, energy, ai-query), not universally — the simpler routes
  normalize inline. See `docs/DIAGRAMS.md`.
- `ARCHITECTURE.md` references a combined `SystemHealthTab`; the code ships
  these as separate `SystemTab` and `HealthTab` views.
- The live demo badge points at `meridian.vercel.app`; the Vercel project
  must be connected to this repo for that URL to resolve.

## Next

- Capture the screenshots from a production build and embed them.
- ✍️ TODO: my words — the "why I built this" write-up in the README intro.
