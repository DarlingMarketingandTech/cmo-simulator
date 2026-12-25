# CMO Simulator

Read [docs/PROGRESS_AND_ROADMAP.md](docs/PROGRESS_AND_ROADMAP.md) before changing the play path, the math, or the visual design.

## The game

The live game is `/`, a 3D town played in the browser: `src/town/town.ts` (the three.js scene), `kit.ts` (shapes), `play.tsx` (screens and the walkthrough), `year.ts` (saving and the truck's advice), `town.css`. `/simulate` forwards to it. The town only shows what the model decided, so never compute a result there. It must keep working with reduced motion and without WebGL. Its money model, scoring and wording are in `src/game/`: `model.ts`, `score.ts`, `copy.ts`. Everything is a pure function of the setup, the plans and the seed, so a year can be replayed. Change a number only with `npx jest src/game` passing: those tests hold the promises the game makes (sensible marketing pays, careless marketing loses, spending the most is not a strategy). If a change moves the best possible year, update `BEST` in `score.ts`. The public name is Marketing Campaign Simulator (`GAME_NAME`); never show visitors "CMO" or the word "game".

The first version (`/sim`, `src/lib/engine`, `simMachine.ts`, the Supabase saves) is no longer reachable by players; `next.config.ts` redirects its pages to `/`. Do not build on it.

## Scoring

Load the installed skill `cmo-simulation-scoring` at `C:\Users\hoosi\.agents\skills\cmo-simulation-scoring\SKILL.md` before changing tactics, wildcards, hires, big bets, KPIs, or scores. The repo copy at `.cursor/skills/cmo-simulation-scoring/SKILL.md` only points there.

Change a number in this order: `processQuarterAdvance` in `src/lib/simMachine.ts`, then `src/engine/` or the wildcard and talent modules, then `buildSimulationScoreBreakdowns` in `src/lib/simulationIntelligence.ts`, then the review copy. Update [docs/SIMULATION_ENGINE_REFERENCE.md](docs/SIMULATION_ENGINE_REFERENCE.md) and the baseline snapshot in the same change.

The fixed-plan overall score spans 46–67. Do not collapse that band without a new baseline snapshot.

## Visual work

For a restyle, load the tasteskill `design-taste-frontend` and follow [docs/PROGRESS_AND_ROADMAP.md](docs/PROGRESS_AND_ROADMAP.md) Phase D. Do not polish by adding cards, gradients, or icon rows.

## Checks

- `npx tsc --noEmit`
- `npx jest --watch=false --runInBand`

Do not commit `.env.local`, `.superpowers/`, or the local typecheck and knip reports. They are gitignored.
