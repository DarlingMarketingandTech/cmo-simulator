# CMO Simulator — Transformation Roadmap

Nov 30, 2026 · @Jacob The Darling

## Thesis: make it a ledger you can argue with

The app should become a **board-meeting flight simulator**: you commit money, you see the consequence forecast before you commit, and the quarter ends with a memo that names exactly which decision moved which number. Today it does the first step well and the last two only partly.

**The one design idea: the Ledger.** Every decision is a line entry that posts to the reserve. Money is monospaced and tabular, negatives sit in parentheses like a real ledger, rules replace cards, and the quarter review reads as a memo with a revenue bridge. You already have the bones: an achromatic canvas, Geist Mono numerals and a reserve-first plan screen. The work is to commit to that metaphor everywhere and delete everything that is not it (glass cards, meteors, sparkles, 3D hero, gradient text).

**What would make an expert stop and look:**

- A forecast that moves as you add a tactic, before you commit.
- A revenue bridge per quarter: how much of the change came from each tactic, the wildcard, the hire and the big bet.
- Seeded runs, so two players can play the same dice and a leaderboard means something.
- A counterfactual debrief: "With the same dice, putting the $75,000 into search instead would have returned about X."

This stays inside your own rule of not adding parallel systems: every item reuses the engine, `quarterReview.ts` and `simulationForecast.ts` you already have.

## Week one: fix what breaks trust and exposure

Each item is small and independently shippable. Done means the check in the last column passes.

| # | Fix | Where | Done when |
| --- | --- | --- | --- |
| 1 | Initialise the budget split from the recommended 35/40/25, or leave the step incomplete until chosen | `SetupStep.tsx:268–270`, `playSteps.ts` | The brief shows the split the player picked; a test asserts it |
| 2 | One source of truth for `logoStyle`; the brief reads the selected option | `SetupStep.tsx:266, 1383` | Preview, brief and saved state match in a test |
| 3 | Settle the horizon: change the scenario copy to one year, or make the mandate a four-quarter goal | `simulationScenarios.ts:79, 92` | No "5-year" string visible in play |
| 4 | Remove `userScalable: false` | `layout.tsx:77` | Pinch-zoom works; viewport meta has no `user-scalable=no` |
| 5 | Upgrade `next` to a patched 15.5.x and clear the other six advisories | `package.json` | `npm audit --omit=dev --audit-level=high` exits 0 |
| 6 | Add GitHub Actions: typecheck, lint, Jest, build, audit | `.github/workflows/ci.yml` | A red check blocks merge |
| 7 | Add a 1200×630 `og-image.png`; set canonical per route | `public/`, `layout.tsx` | Link-preview debugger shows the image |
| 8 | Delete the 16 unreferenced components, the `three` and r3f dependencies if nothing else uses them, the root `.docx`, and the `/landing` duplicate; put `/engine-demo` behind a dev flag | repo root, `src/components` | Build is smaller; no importers broken |
| 9 | Add security headers (CSP in report-only first, HSTS, frame-ancestors) and rate limits on leaderboard, scorecard and share | `next.config.ts`, platform rules | Headers visible in a response; 429 under load |
| 10 | PWA icons: 192 and 512 PNG plus a true maskable icon; fix the manifest description | `public/manifest.webmanifest` | Installs cleanly on Android and iOS |
| 11 | Add `prefers-reduced-motion` handling and raise the 8–11px text to 12px minimum | `globals.css`, 107 sites | No animation under reduced motion; no sub-12px text |

## Design system: finish the ledger, then stop

This completes Phase D of your own roadmap rather than adding a new one. The values below are proposals; the first two rows are what the app uses today.

**Tokens (one semantic set, replacing the Bearcave `--color-cave-*` leftovers and the 215 hex literals)**

| Token | Role | Proposal |
| --- | --- | --- |
| `--paper` | Canvas | `#f2f4f7` (current) |
| `--ink` | Text | `#0a0a0a` (current) |
| `--rule` | Hairlines that replace cards | ink at 12% |
| `--muted` | Secondary text | must reach 4.5:1 on `--paper` |
| `--post` | Favourable change | one green, text and icon together |
| `--debit` | Unfavourable change and over budget | one red, shown with parentheses, never colour alone |
| `--accent` | The one interactive blue | the blue already used for "4 quarters" |

**Type.** Geist for words, Geist Mono with `tabular-nums` for every amount, percentage and count. Scale 12 / 14 / 16 / 20 / 28 / 44. Nothing under 12px.

**One selection model, used by every choice in the game.**

| State | Treatment |
| --- | --- |
| Idle | White row, hairline border, ink text |
| Hover and focus | Ink border, 2px focus ring in `--accent` |
| Selected | Ink fill, white text, check at the right edge. Never lighter than idle |
| Disabled | No border, muted text, no pointer; never styled like an idle option |
| Over budget | Muted row, "Over by $25,000" in `--debit`, so the reason is visible |

**Layout.** On desktop, two panes: the plan on the left, a sticky forecast and reserve on the right. On mobile, a pinned reserve strip under the header and the forecast as a bottom sheet. One persistent action bar; delete the in-card Back and Continue pairs.

**Motion.** Numbers tick to their new value (`react-countup` is already installed) and the reserve strip flashes once on change. Everything is off under `prefers-reduced-motion`. Delete meteors, sparkles, background beams and the 3D hero.

**Anti-slop rules for this codebase.** No card inside a card. No gradient text. No icon rows as decoration. One accent colour. Every screen has one primary action and it is always in the same place. This extends the rule already in your `CLAUDE.md`: "Do not polish by adding cards, gradients, or icon rows."

**Copy.** Plain second person. "Choose who you are selling to" replaces "Strategic foundation — executive hypothesis". Channels say "Pick 2–4", matching the rule the code enforces.

## Core loop: show the cause, then let them replay it

Ordered by impact on how the game feels. Items 3 to 5 belong to your Phase C and must follow the change order in `CLAUDE.md` (`processQuarterAdvance`, then the engine, then `buildSimulationScoreBreakdowns`, then the review copy, with the baseline snapshot updated in the same change).

1. **Forecast before commit.** Show the projected quarter the moment the plan screen opens, using the same `processQuarterAdvance` path your README says the forecast already uses. Add a tactic and the numbers move. A range band (low, expected, high) teaches risk better than a single figure.
2. **The quarter review as a board memo.** Replace the stack of cards with one page: a revenue bridge (start, tactic by tactic, wildcard, hire, big bet, end), then three sentences naming what moved and why. The facts already exist in `quarterReview.ts`; the bridge is a presentation of them.
3. **Seeded runs.** Store a `seed` in the run context and replace the unseeded `Math.random()` calls in `enhancedWildcards.ts`, `advancedWildcards.ts` and `talentMarket.ts` with a small seeded generator. In `talentMarket.ts` that includes the big-bet success roll (line 316) and the two `sort(() => 0.5 - Math.random())` shuffles, which are also statistically biased. Payoffs: reproducible bug reports, "play the same year" links, a daily challenge, and a leaderboard that compares like with like (rank within a seed).
4. **Counterfactual debrief.** With a seed, the engine can replay the year with one decision changed. "Same dice, $75,000 into search: +$X" is the single most instructive sentence the game could print.
5. **Score what a CMO is judged on.** Your own `AUDIT_REPORT.md` flagged that the final score favours raw revenue. Add an efficiency signal (return per dollar spent) and show profit and efficiency as separate lines beside the grade.
6. **Make strategy visibly matter.** After the player picks audience, positioning and channels, reorder the tactic list so the best fits sit under a "Fits your strategy" rule, with the reason in one line. If strategy changes nothing the player can see, the three-tab step feels like paperwork. I did not verify how strongly strategy affects the engine; check that first.
7. **Shorten setup.** Two screens: scenario and company name, with budget philosophy and logo behind "Show advanced choices". Four steps before the first real decision is one too many.
8. **Calm the tactic list.** One expandable "Why this move" per card instead of a permanent Decision Brief row, grouped by category.
9. **Wire the teaching layer.** `glossary.ts` (365 lines) is imported only by `DefinitionTooltip`, which nothing imports, and I found no importers for `tacticKnowledge.ts`. Players meet terms like "adstock" and "saturation" without a definition.

## Engineering: one state, one seed, one pipeline

- **One source of state.** Keep the XState machine and a single persistence module for `cmo-sim-state-v2`. Remove the zustand store, which only `/engine-demo` uses, or move that demo behind a dev flag.
- **Split the giants.** `SetupStep.tsx` (1,549 lines) becomes one component per step plus a schema file. `simMachine.ts` (1,205 lines) separates context, transitions and `processQuarterAdvance`. `QuarterOperatingConsole.tsx` loses its five unused declarations.
- **A deterministic engine with a seed.** Pure functions of (context, seed). Then add property tests: reserve never goes negative, saturation is monotonic, the same seed gives the same year, and a golden snapshot per scenario and difficulty beside your existing baseline envelopes.
- **Test the experience, not just the math.** Add one Playwright smoke path (setup, strategy, Q1 plan, add and remove a move, quit, resume), an axe check on each step, and component tests that pin the selected state and the brief's budget and logo.
- **CI.** One workflow: `tsc`, ESLint, Jest, `next build`, `npm audit --audit-level=high`, Playwright. Require it before merge.
- **Bundle budget.** Lazy-load `@react-pdf/renderer` and `recharts`, which only the debrief and charts need. Proposed targets: `/sim/play` under 250 kB first load (437 kB now) and the landing page under 120 kB (174 kB now). Fail the build when a route exceeds its budget.
- **Pick one deploy target.** The repo documents Cloudflare, Vercel and Coolify. Each one needs its own cache, env and middleware behaviour to be tested, and CI cannot cover all three. Choose one for production and archive the others' docs.
- **Measure the funnel.** `simulation_events` already exists. Record step views and completion so you can see where players leave, plus Web Vitals for the play route.
- **Tidy the edges.** Replace the two `any` escapes in the Supabase wrappers, merge the three root `supabase-schema*.sql` files into the migrations folder, and collapse the five overlapping root docs into the README plus `docs/`.

## Phased roadmap

Effort figures are my estimates for one developer working with Claude Code. Phases map onto your existing A–D plan so nothing runs in parallel.

| Phase | Focus | Estimate | Exit gate |
| --- | --- | --- | --- |
| 0. Week one | The 11 fixes above | 3–4 days | `npm audit` clean at high; CI green; setup brief matches choices; zoom works |
| 1. Trust and clarity (your Phase A) | One action bar, one selection model, shorter setup, plain copy, pinned reserve | 1 week | A new player finishes setup in under 60 seconds with no contradictions |
| 2. Finish the ledger (your Phase D) | Tokens, type, selection states, reduced motion, retire the old chrome in tactic rows, wildcard dialog and debrief | 1–2 weeks | axe reports 0 serious issues; no component uses a raw hex colour |
| 3. Show the cause (your Phase B and C) | Live forecast, strategy-aware ordering, board-memo review with revenue bridge, efficiency score | 2 weeks | Two different plans never produce the same review; baseline envelopes updated |
| 4. Replay and share | Seeded runs, counterfactual debrief, share cards with image, rank within a seed | 1–2 weeks | Same seed gives the same year in a test; shared links unfurl with an image |
| 5. Platform | Single deploy target, bundle budgets, funnel dashboard, Playwright in CI | 1 week | Budgets enforced in CI; step drop-off visible |

**Success measures to track from Phase 1:** setup completion rate, time to first tactic added, percentage of players who reach the Q4 review, Lighthouse accessibility score (target 95 or higher), and first-load JS per route against the budgets above.

## Decisions I need from you

My recommendation is first in each line.

1. **Horizon:** one year, four quarters. The whole product, the home screen and the engine already say so; only the scenario copy says five.
2. **Production deploy target:** pick the one `cmo.darlingmartech.com` actually runs on today, and archive the other two. I could not tell from the repo which that is.
3. **Accounts, saves and leaderboard:** hold them until seeded runs exist. A leaderboard that ranks unseeded runs misleads; guest play plus shareable seeds is a stronger next release.
4. **Dark mode:** cut it for now. The inline body colours already defeat it, and finishing the ledger in one theme is cheaper than two.
5. **3D hero, particles, meteors, sparkles:** delete. They contradict the ledger idea and carry dependencies and bundle weight.
6. **Setup length:** two screens by default, with the rest under "Show advanced choices".

Say the word and I will start with the Week-one table, in the order listed, one commit per fix.
