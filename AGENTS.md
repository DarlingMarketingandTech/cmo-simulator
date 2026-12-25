<claude-mem-context>
# Memory Context

# [cmo-simulator] recent context, 2026-05-10 2:51pm EDT

Legend: 🎯session 🔴bugfix 🟣feature 🔄refactor ✅change 🔵discovery ⚖️decision 🚨security_alert 🔐security_note
Format: ID TIME TYPE TITLE
Fetch details: get_observations([IDs]) | Search: mem-search skill

Stats: 3 obs (1,074t read) | 46,905t work | 98% savings

### May 10, 2026
236 2:51p 🔴 Eliminated Forced Full-Screen Spinner in SimulationProvider
237 " 🔄 Replaced getUser() with getSession() in Middleware and Sim Layout
238 " 🔴 Fixed Premature Loading State Reset After Sign-In Navigation

Access 47k tokens of past work via get_observations([IDs]) or mem-search skill.
</claude-mem-context>

# Project guide

Read [docs/PROGRESS_AND_ROADMAP.md](docs/PROGRESS_AND_ROADMAP.md) before changing the play path, scoring, or visual design.

The live game is `/`, a 3D town played in the browser: `src/town/town.ts` (the three.js scene), `kit.ts` (shapes), `play.tsx` (screens and the walkthrough), `voice.tsx` (what each business's town, walkthrough, tips and results say), `restaurant.ts` (the restaurant's shapes), `year.ts` (saving), `town.css`. `/simulate` forwards to it. The town only shows what the model decided, so never compute a result there. It must keep working with reduced motion and without WebGL. Its money model, scoring and wording are in `src/game/`: `model.ts` (the engine), `trade.ts` (what every business shares), `home.ts` and `restaurant.ts` (one file of numbers per business), `score.ts`, `copy.ts` and `copy-restaurant.ts`. To add a business, add a `Trade`, its words, its voice and its shapes, then its marks in `score.ts`; a saved run with no `trade` is a home services company and must keep opening. Everything is a pure function of the setup, the plans and the seed, so a year can be replayed. Change a number only with `npx jest src/game` passing: those tests hold the promises the game makes (sensible marketing pays, careless marketing loses, spending the most is not a strategy). If a change moves the best possible year, update `BEST` in `score.ts`; `LONG` holds the same marks for two to four years. A run is one to four years: the first year is fixed (the walkthrough and saved runs depend on it), and hiring, a yearly change of customers and a budget set by last year's profit start in the second. The public name is Marketing Campaign Simulator (`GAME_NAME`); never show visitors "CMO" or the word "game".

The first version (`/sim`, `src/lib/engine`, `simMachine.ts`, the Supabase saves) is no longer reachable by players; `next.config.ts` redirects its pages to `/`. Do not build on it.