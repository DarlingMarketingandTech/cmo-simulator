import { MAX_YEARS, TRADES, playYear, seasonOf, tradeOf, type Plan, type Setup } from '@/game/model';

/* Saving a run in this browser. */
const KEY = 'marketing-game-v1';
export type Saved = { setup: Setup; plans: Plan[]; draft: Plan; view: 'plan' | 'review' | 'end' };

/** A saved run is only trusted if it still plays. */
export function load(): Saved | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null;
    if (!saved || !((saved.setup.trade ?? 'home') in TRADES) || !(saved.setup.level in tradeOf(saved.setup).levels) || !tradeOf(saved.setup).focus.includes(saved.setup.focus) || !['plan', 'review', 'end'].includes(saved.view)) return;
    if (typeof saved.draft?.moves !== 'object' || !saved.draft.price) return;
    const played = playYear(saved.setup, saved.plans).reports.length;
    if (saved.view === 'plan' ? played >= MAX_YEARS * 4 : saved.view === 'end' ? !played || seasonOf(played) : !played) return;
    // Nothing has been chosen yet, so there is nothing to come back to.
    if (saved.view === 'plan' && !played && !Object.values(saved.draft.moves).some(Boolean)) return;
    return saved;
  } catch { return undefined; }
}
export function save(saved: Saved) { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* Private windows can refuse storage; the year still plays. */ } }
