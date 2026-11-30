# CMO Simulator — Deep Inspection: The Good, The Bad, The Terrible

Nov 30, 2026 · @Jacob The Darling

## Verdict

CMO Simulator has a strong spine: a real marketing-mix engine, an honest budget loop and a disciplined linear play flow. It sits behind an interface that contradicts itself within 90 seconds of play. The engine is roughly a 7/10 product; the interface around it is a 5/10. Three setup inconsistencies (budget split, logo style, five-year versus one-year) will cost you the player's trust before Q1 begins.

| Area | Grade | Why |
| --- | --- | --- |
| Product concept | B+ | Clear promise: "Spend the year. See what the budget did." |
| Core loop (quarter plan) | B | Budget gating works instantly; the forecast is absent when the decision is made |
| Onboarding and setup | C- | Defaults contradict the labels; two competing Continue buttons |
| Visual design | C+ | Restrained and legible, but generic and split across two chrome systems |
| Accessibility | D+ | Pinch-zoom disabled, no reduced-motion handling, 107 sub-12px text declarations |
| Engine and math | B+ | Adstock, Hill saturation, synergy, baseline-envelope tests |
| Architecture and code health | C+ | 30k lines, 16 unreferenced components, 1,549-line setup file |
| Security and operations | D | Critical `next` advisory, no CI, no security headers, no rate limiting found |

## Scope and method

I walked the live app at cmo.darlingmartech.com from the landing page through setup, strategy and the Q1 plan, in your open Chrome tab. I cloned `DarlingMarketingandTech/cmo-simulator` at commit `9a8f38d` (merge of PR #30, 1 Nov 2026) and ran typecheck, lint, Jest, a production build and `npm audit`. I applied the /design-critique framework to what I saw.

**Not covered:** Q1 review through the final debrief, signed-in flows (sign-in, save, share, leaderboard), a desktop-width layout (the panel was 686px wide, so I saw the narrow layout only), Lighthouse or axe runs, and numeric contrast measurement (my scripted measurement was unreliable, so contrast findings are visual). The deployed build may differ from the 1 Nov commit.

## The Good

- **The landing page says one thing.** "Spend the year. See what the budget did." is a specific promise, followed by "4 quarters" and one button. No feature grid, no stock imagery.
- **The play flow is disciplined.** Home plus `/sim/play`, steps owned by `src/lib/playSteps.ts`, old routes redirecting, and Quit keeping `cmo-sim-state-v2`. This is the right shape for a linear game.
- **Budget gating works the moment you act.** In Q1, adding the $75,000 social move turned Google Ads ($100,000) and Content Hub ($60,000) to "Over budget" at once, while the $50,000 influencer move stayed available. Every card has three clear states: Add move, In plan, Over budget.
- **The reserve readout is the right hero.** A monospaced "$125,000" with "$0 used of $125,000" gives the player a number to play against.
- **"Use recommended default" / "Show advanced choices" is a good onboarding pattern.** It lets a novice finish setup in four taps and an expert open everything.
- **The engine is serious.** Adstock carryover, Hill saturation and synergy feed a traffic, lead and conversion funnel. `docs/SIMULATION_BASELINE_ENVELOPES.md` plus a snapshot test pin the fixed-plan score band at 46–67, so a tuning change cannot slip through unnoticed.
- **The quality gates are green.** `tsc --noEmit` is clean, ESLint reports 0 errors and 8 warnings, Jest passes 18 suites and 59 tests, and the production build generates all 34 pages.
- **API hygiene is above average for a side project.** Request IDs on every route, UUID validation, an ownership check in `simulation-events` (the run must belong to the caller), a 32 KB body cap on sign-up, RLS migrations, and the service-role key confined to one admin client.
- **The docs are honest.** `CLAUDE.md` gives a change order for any number you touch, and `docs/PROGRESS_AND_ROADMAP.md` has a "What not to treat as done" section, including that profit on the baseline is still negative.

## The Bad

- **Two chrome systems.** Your own roadmap says the play frame, Home and the landing page use the achromatic ledger, while tactic rows, the wildcard dialog and the debrief still use the older chrome. The seams are visible.
- **Two competing action bars.** On Setup step 1, "Save answer and continue" turned active while the fixed bottom "Continue" stayed disabled. On Strategy, an in-card Back/Continue pair sits above the fixed bottom pair. The player has to guess which one is real.
- **Strategy choices look disabled.** Audience and positioning options are flat grey bars. A selection auto-advances to the next tab with no visible selected state, and a selected channel tile turns lighter than its unselected neighbours.
- **Jargon where beginners decide.** "Strategic foundation — executive hypothesis" and "Translate calibration into a testable GTM thesis" greet a player who just wants to pick an audience. Channels say "Select 2-4 channels (minimum 1 required)", which is two different rules in one sentence.
- **The quarter plan is dense and repetitive.** Every tactic carries the same "DECISION BRIEF · Best use → Tradeoff · Open" row, so six cards read as one long wall. The reserve readout scrolls away as you browse, so you add moves without seeing what is left.
- **The forecast arrives too late.** The Q1 panel says it will explain the projected quarter "once you add tactics". The most persuasive element is missing at the moment of decision.
- **The first screen after "Open the year" reads like a failure.** "No year on this device" with a disabled Resume. "Start new" showed no feedback for about two seconds before Setup loaded.
- **The PWA install banner interrupts the landing page** before the player has seen any value.
- **Heavy first loads.** `/sim/play` ships 437 kB first load (168 kB of page code). The landing page, one headline and one button, ships 174 kB. `/sim/simulations` ships 236 kB.
- **Oversized files.** `SetupStep.tsx` is 1,549 lines, `simMachine.ts` 1,205, `QuarterOperatingConsole.tsx` 764 (with five unused declarations).
- **Dead weight.** 16 components have no importers (`HeroVisual`, `KPIDashboard`, `EnhancedKPIDashboard`, `SimulationDebriefPdf`, `ConfettiEffect`, `SonarRadar`, `StrategyTechTree`, `StressMeters`, `meteors`, `background-beams` and others). `three`, `@react-three/fiber` and `drei` are used only by the unreferenced `HeroVisual`. A 6.2 MB `.docx` sits in the repo root.
- **Doc drift.** `AUDIT_REPORT.md` quotes 10 suites, 27 tests and 60 vulnerabilities; today it is 18, 59 and 7. Five root-level docs (about 15,000 words with `docs/`) overlap.
- **Duplicate and demo routes.** `/` renders the same component as `/landing`, and `/engine-demo` ships in the production build.

## The Terrible

These are the items I would fix before anything else. Each one either breaks the player's trust, fails an accessibility standard, or leaves the app exposed.

1. **Setup contradicts itself on the budget.** The step says "Recommended default split: 35% Brand / 40% Demand / 25% Conversion", yet it already shows "100% · Balanced and ready for review" and marks the step complete before the player chooses anything. The executive brief then prints Brand 33%, Demand 34%, Conversion 33%. The cause is the initial state in `SetupStep.tsx` lines 268–270 (33/34/33).
2. **The logo style changes between screens.** The identity preview highlighted "Monogram Plate" (the pre-filled default, `SetupStep.tsx` line 266), and the brief for the same session labelled the badge "LEDGER BADGE". I did not trace the cause. Because the default pre-fills `logoStyle`, the `canContinueSetup` gate in `playSteps.ts` can never fail on it.
3. **The mandate is for a game you do not play.** Home says "A run is one year". The brief says "5-year" and the CEO mandate says "Build an obsessed cult-following over 5 years" (`simulationScenarios.ts` lines 79 and 92). The player is judged against a horizon the four quarters cannot reach.
4. **Pinch-zoom is disabled on a mobile-first app.** `layout.tsx` line 77 sets `userScalable: false`, and the rendered viewport meta confirms `user-scalable=no`. That fails WCAG 1.4.4 (Resize Text) and blocks low-vision players.
5. **A critical advisory on your framework.** `npm audit --omit=dev` reports 7 issues: 1 critical (`next`, a direct dependency pinned at exactly 15.5.15), 5 high (`nanoid`, `postcss`, `sharp`, `source-map-js`, `ws`) and 1 moderate (`fflate`). npm suggests 15.5.29 for the `next` family; read the advisory text before bumping.
6. **There is no CI.** No `.github/` folder, while the repo documents three deploy targets (Cloudflare via OpenNext and `wrangler.toml`, a Vercel URL in `.env.example`, and Coolify). Nothing stops a red build from shipping.
7. **No security headers and no rate limiting found.** `next.config.ts`, `wrangler.toml` and the middleware set no CSP, HSTS or X-Frame-Options, and the only size guard I found is the sign-up body cap. `/api/leaderboard`, `/api/scorecards/[slug]` and `/api/simulations/share` are open to hammering.
8. **Share cards have no image.** `layout.tsx` points Open Graph and Twitter images at `/og-image.png`, which is not in `public/`. Every shared scorecard unfurls bare. The root `alternates.canonical: '/'` is also inherited by child pages unless each overrides it.
9. **Runs cannot be replayed or fairly ranked.** Wildcards, big bets and the talent pool use unseeded `Math.random()` (`enhancedWildcards.ts` line 559, `advancedWildcards.ts` line 96), triggered from a UI effect in `QuarterPlanStep.tsx`. The roll is stored once triggered, so Resume is safe, but two players with identical plans get different dice and the leaderboard ranks them as if they did not.
10. **Motion has no off switch.** Zero uses of `prefers-reduced-motion` or `useReducedMotion` across a codebase that ships framer-motion, confetti, meteors and sparkles. There are also 107 text declarations between 8px and 11px.

## Design critique

Framework: /design-critique. Stage assumed: refinement of a nearly complete first version. Viewport seen: 686px wide.

### Overall impression

The restraint is right for a CFO-adjacent audience: pale grey canvas, near-black type, one dark action colour, monospaced money. The biggest opportunity is that nothing yet looks like *this* product. A "marketing simulator" could be any dashboard, and the selected state, the one thing a game must make unmistakable, is the weakest element on screen.

### First impression (2 seconds)

The eye lands on the headline, correctly, then the monospaced "4 quarters" in blue, then the black button. The emotional read is calm, credible and slightly empty. The purpose is clear. The install banner pulls the eye away from the one button that matters.

### Usability

| Finding | Severity | Recommendation |
| --- | --- | --- |
| Setup defaults contradict their labels (33/34/33 versus 35/40/25) | 🔴 Critical | Initialise from the recommended split, or leave the step incomplete until the player chooses |
| Logo style differs between preview and brief | 🔴 Critical | Single source of truth for `logoStyle`; add a test that the brief renders the chosen label |
| Two Continue buttons with different enabled states | 🔴 Critical | One persistent action bar; delete the in-card pairs |
| Selection auto-advances with no visible selected state | 🟡 Moderate | Show the choice, then advance after a beat, or require an explicit Next |
| Forecast hidden until a move is added | 🟡 Moderate | Show a baseline projection immediately and animate the delta as moves are added |
| Reserve scrolls out of view during tactic browsing | 🟡 Moderate | Pin a slim reserve bar under the header |
| "Start new" gives no feedback for about 2 seconds | 🟡 Moderate | Pending state on the button; prefetch `/sim/play` |
| Empty-state home reads as an error | 🟢 Minor | Lead with the offer ("Start your year"); hide Resume when there is nothing to resume |

### Visual hierarchy

- **What draws the eye first:** the monospaced reserve ("$125,000") on the quarter plan. This is correct.
- **Reading flow:** headline, subhead, step counter, decision. On the quarter plan the flow breaks after the reserve: six equal cards with identical sub-rows leave no recommended path.
- **Emphasis:** the tactic's "Demand capture" tag is a black pill, as loud as the Add move button. Category should whisper; the action should speak. Selected and unselected states are inverted on channel tiles.

### Consistency

| Element | Issue | Recommendation |
| --- | --- | --- |
| Button hierarchy | Black primary, grey ghost and a disabled grey that looks like an option tile | Three defined states with distinct contrast: primary, secondary, disabled |
| Selection controls | List bars, tiles and pills each signal "selected" differently | One selection token: border, fill and check |
| Chrome | Ledger chrome in the play frame; older chrome in tactic rows, wildcard dialog and debrief | Finish roadmap Phase D before adding anything else |
| Colour tokens | `globals.css` still defines Bearcave-era `--color-cave-*` and `brand-bg` tokens; the body is hard-coded `#f2f4f7` inline, with 215 hex literals in components | Replace with one semantic token set; delete the leftovers |
| Dark mode | `ThemeProvider` defaults to system, 46 `dark:` classes exist, but the inline body colours override the theme | Either ship dark mode properly or turn it off |
| Copy register | Plain ("Spend the year") beside consultant-speak ("executive hypothesis") | One voice: plain, second person |

### Accessibility

- **Zoom:** disabled by `user-scalable=no`. Fail.
- **Colour contrast:** judged visually, not measured. Concerns: placeholder text in the company-name field, the selected channel tile, and small caption text. The company-name field is grey-filled and looks disabled while it is the active input.
- **Touch targets:** the controls I measured were 44px high or taller. Pass.
- **Text readability:** body copy is 14–16px, but 107 declarations use 8–11px for labels, badges and captions.
- **Motion:** no reduced-motion handling. Fail.
- **Semantics:** 73 `aria-` or `role` uses across about 30,000 lines. The pages I read had a single `<main>`; I did not audit focus order.

### What works well

- One-sentence landing page with a single call to action.
- Reserve-first quarter plan with unambiguous Add / In plan / Over budget states.
- Recommended-default pattern in Setup.
- Monospaced numerals for money and counts.

### Priority recommendations

1. **Make setup truthful** — fix the budget default, logo source of truth and the five-year copy, then add tests. Trust is lost here first.
2. **Design the selected state** — one token for "chosen", used everywhere. It is the core visual verb of a decision game.
3. **Show the consequence before the click** — a live forecast and a pinned reserve on every quarter plan.

## Repo and architecture audit

The repo is a Next.js 15.5 App Router app (React 19, Tailwind 4, XState, Supabase) with about 30,000 lines of TypeScript. The engine and play-flow modules are in good shape. The edges are not.

| Area | Finding | Evidence |
| --- | --- | --- |
| Engine | Layered and tested: adstock, Hill saturation, synergy, funnel, then quarter merge | `src/engine/*`, `docs/SIMULATION_ENGINE_REFERENCE.md` |
| Score integrity | Band pinned at 46–67 by a snapshot test; baseline profit still negative | `simulationBaselineEnvelopes.test.ts`, roadmap doc |
| State | Three mechanisms: XState machine (`simMachine.ts`), a zustand store used only by `/engine-demo`, and `cmo-sim-state-v2` read and written in `SimulationProvider.tsx` and `play/page.tsx` | `src/lib/store.ts` (111 lines), `localStorage` greps |
| Randomness | Unseeded `Math.random()` in wildcard, big-bet and talent selection | `enhancedWildcards.ts:559`, `advancedWildcards.ts:96`, `QuarterPlanStep.tsx:96` |
| File size | Four files over 700 lines | `SetupStep.tsx` 1,549; `simMachine.ts` 1,205; `advancedWildcards.ts` 821; `EnhancedDebrief.tsx` 789 |
| Dead code | 16 components with no importers; lint warns on unused declarations | `QuarterOperatingConsole.tsx` lines 5, 117, 132, 707, 751 |
| Dependencies | 7 production advisories (1 critical); `three`, `@react-three/fiber`, `drei` feed only an unreferenced component | `npm audit`, `HeroVisual.tsx` |
| Tests | 18 suites and 59 tests, all unit-level; no component, E2E or accessibility tests | `AUDIT_REPORT.md` flagged the E2E gap on 15 Oct; still open |
| CI | None | No `.github/` directory |
| Deploy | Cloudflare (OpenNext, `wrangler.toml`), Vercel and Coolify all documented | `wrangler.toml`, `.env.example`, `docs/operations-coolify.md` |
| Types | Two `any` escapes in the Supabase client wrappers | `supabase/client.ts:22`, `server.ts:14` |
| Schema sprawl | Three root-level `supabase-schema*.sql` files, `quick-fix-profiles.sql` and a `supabase/migrations/` folder | Repo root |
| PWA | Service worker caches only the manifest and icon; the manifest's only icon is one SVG marked `any maskable`; the description still mentions "CRM views" | `public/sw.js`, `public/manifest.webmanifest` |
| Bundle | `/sim/play` 437 kB first load; shared JS 102 kB; middleware 89.6 kB | `next build` output |

## Evidence log and open questions

**Verified by running:** typecheck clean; ESLint 0 errors, 8 warnings; Jest 18 suites and 59 tests pass; `next build` succeeds with 34 pages; `npm audit --omit=dev` returns 7 issues (1 critical, 5 high, 1 moderate).

**Verified in the live app:** the landing copy, the install banner, the "No year on this device" screen, Setup steps 1–4, Strategy (audience, positioning, channels), the Q1 plan and the budget gating, plus the rendered viewport meta.

**Inferred, not proven:** the logo-style mismatch cause; dark-mode breakage (the code shows an inline override, I did not toggle it); the missing OG image (I confirmed the file is absent from `public/`, not what the deployed host serves).

**Open questions for you**

- Is the intended horizon one year or five? The copy and the engine currently disagree.
- Which deploy target is production for `cmo.darlingmartech.com`: Cloudflare, Vercel or Coolify?
- Do you want accounts, saves and the leaderboard in the next release, or is guest play the product for now?

Repo: [DarlingMarketingandTech/cmo-simulator](https://github.com/DarlingMarketingandTech/cmo-simulator). Live: [cmo.darlingmartech.com](https://cmo.darlingmartech.com/).
