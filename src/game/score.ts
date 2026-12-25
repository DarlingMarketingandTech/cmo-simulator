import { emptyPlan, eventFor, health, moveCost, MOVE_IDS, MOVES, canBuy, playQuarter, playYear, spendOf,
  type FocusId, type LevelId, type MoveId, type Plan, type PriceId, type Setup, type State, type Year } from './model';

/* ---- The score: 700 points for profit, 300 for the shape the company is left in. ----
 * Profit is judged between two marks for the same company and level: a year with no marketing at all
 * (0 points), and the best year a long search has found (700). Sales on their own earn nothing. */
export const BEST: Record<LevelId, Record<FocusId, number>> = {
  easy: { urgent: 142500, projects: 160000, upkeep: 133000 },
  normal: { urgent: 129000, projects: 143000, upkeep: 120500 },
  hard: { urgent: 118000, projects: 120000, upkeep: 103000 },
};
/** The same company if the owner spends nothing and answers every event the free way that is closest to ignoring it. */
export function quietYear(setup: Setup): Year {
  const plans: Plan[] = [];
  for (let quarter = 0; quarter < 4; quarter++) {
    const so = playYear(setup, plans);
    const event = eventFor(so.end, setup, so.events.flatMap(item => item ? [item.id] : []));
    plans.push({ ...emptyPlan(), event: event?.choices.at(-1)?.id });
  }
  return playYear(setup, plans);
}
export type Score = { total: number; profitPoints: number; healthPoints: number; quiet: number; gain: number };
export function scoreYear(setup: Setup, year: Year): Score {
  const quiet = quietYear(setup).profit;
  const share = Math.min(1, Math.max(0, (year.profit - quiet) / (BEST[setup.level][setup.focus] - quiet)));
  const profitPoints = Math.round(share * 700), healthPoints = Math.round(health(year.end) * 3);
  return { total: profitPoints + healthPoints, profitPoints, healthPoints, quiet, gain: year.profit - quiet };
}

/* ---- Why it happened: the same quarter, run again with one thing changed. ---- */
const withMove = (plan: Plan, id: MoveId, size: number): Plan => ({ ...plan, moves: { ...plan.moves, [id]: size } });

/** Profit from this quarter to the end of the year if the owner did nothing new afterwards. */
function untilYearEnd(state: State, plan: Plan, setup: Setup, event: Year['events'][number]) {
  let { next, report } = playQuarter(state, plan, setup, event);
  const now = report.profit;
  let total = now;
  while (next.quarter < 4) { ({ next, report } = playQuarter(next, emptyPlan(), setup)); total += report.profit; }
  return { now, total };
}
export type MoveResult = { id: MoveId; cost: number; now: number; byYearEnd: number };
export type Alternative = { kind: 'add' | 'drop' | 'price'; id?: MoveId; size?: number; price?: PriceId; gain: number };

export function explainQuarter(setup: Setup, year: Year, plans: Plan[], quarter: number) {
  const state = year.states[quarter], plan = plans[quarter], event = year.events[quarter];
  const real = untilYearEnd(state, plan, setup, event);
  const moves: MoveResult[] = MOVE_IDS.filter(id => plan.moves[id]).map(id => {
    const without = untilYearEnd(state, withMove(plan, id, 0), setup, event);
    return { id, cost: moveCost(id, plan.moves[id]), now: real.now - without.now, byYearEnd: real.total - without.total };
  }).sort((a, b) => b.byYearEnd - a.byYearEnd);

  const options: Alternative[] = [];
  const consider = (other: Plan, note: Omit<Alternative, 'gain'>) => {
    if (spendOf(other, event) <= state.budget) options.push({ ...note, gain: untilYearEnd(state, other, setup, event).total - real.total });
  };
  for (const id of MOVE_IDS) for (let size = 0; size < MOVES[id].costs.length; size++) {
    if (size === (plan.moves[id] ?? 0) || (size && !canBuy(state, id))) continue;
    consider(withMove(plan, id, size), { kind: size > (plan.moves[id] ?? 0) ? 'add' : 'drop', id, size });
  }
  for (const price of ['lower', 'same', 'higher'] as const) if (price !== plan.price) consider({ ...plan, price }, { kind: 'price', price });
  const best = options.sort((a, b) => b.gain - a.gain)[0];
  return { moves, best: best && best.gain > 150 ? best : undefined };
}

/** What each move was worth over the whole year: the year as played, against the same year without it. */
export function yearByMove(setup: Setup, plans: Plan[]) {
  const real = playYear(setup, plans).profit;
  return MOVE_IDS.flatMap(id => {
    const cost = plans.reduce((sum, plan) => sum + moveCost(id, plan.moves[id]), 0);
    if (!cost) return [];
    return [{ id, cost, gain: real - playYear(setup, plans.map(plan => withMove(plan, id, 0)), false).profit }];
  }).sort((a, b) => b.gain - a.gain);
}
