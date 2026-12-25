import { budgetUsed, canHire, emptyPlan, eventFor, health, moveCost, movesOf, canBuy, playQuarter, playYear, recentNews, STAFF_IDS, teamAfter, tradeOf,
  type FocusId, type LevelId, type MoveId, type Plan, type PriceId, type Setup, type StaffId, type State, type TradeId, type Year } from './model';

/* ---- The score: 700 points for profit, 300 for the shape the company is left in. ----
 * Profit is judged between two marks for the same company and level: a year with no marketing at all
 * (0 points), and the best year a long search has found (700). Sales on their own earn nothing. */
export const BEST: Record<TradeId, Record<LevelId, Partial<Record<FocusId, number>>>> = {
 home: {
  easy: { urgent: 142500, projects: 160000, upkeep: 133000 },
  normal: { urgent: 129000, projects: 143000, upkeep: 120500 },
  hard: { urgent: 118000, projects: 120000, upkeep: 103000 },
 },
 restaurant: {
  easy: { neighbors: 159000, nights: 139000, parties: 149500 },
  normal: { neighbors: 135500, nights: 113500, parties: 120000 },
  hard: { neighbors: 108500, nights: 84500, parties: 85000 },
 },
};
/** The same mark for runs of two, three and four years, by the kind of customer the run started with. */
export const LONG: Record<TradeId, Record<LevelId, Partial<Record<FocusId, readonly [number, number, number]>>>> = {
 home: {
  easy: { urgent: [385000, 724000, 1088000], projects: [397000, 775000, 1142000], upkeep: [370000, 703000, 1048000] },
  normal: { urgent: [357000, 651000, 965000], projects: [369000, 677000, 1035000], upkeep: [338000, 631000, 984000] },
  hard: { urgent: [313000, 580000, 880000], projects: [319000, 598000, 917000], upkeep: [305000, 561000, 858000] },
 },
 restaurant: {
  easy: { neighbors: [491000, 913000, 1321000], nights: [434000, 810000, 1279000], parties: [490000, 915000, 1361000] },
  normal: { neighbors: [429000, 811000, 1190000], nights: [372000, 740000, 1162000], parties: [420000, 836000, 1232000] },
  hard: { neighbors: [357000, 731000, 1120000], nights: [274000, 631000, 972000], parties: [329000, 674000, 1075000] },
 },
};
/** The same company if the owner spends nothing and answers every event the free way that is closest to ignoring it. */
export function quietYear(setup: Setup, quarters = 4): Year {
  const plans: Plan[] = [];
  for (let quarter = 0; quarter < quarters; quarter++) {
    const so = playYear(setup, plans);
    const event = eventFor(so.end, setup, recentNews(so.events));
    plans.push({ ...emptyPlan(), event: event?.choices.at(-1)?.id });
  }
  return playYear(setup, plans);
}
export type Score = { total: number; profitPoints: number; healthPoints: number; quiet: number; gain: number };
export function scoreYear(setup: Setup, year: Year): Score {
  const years = Math.max(1, Math.floor(year.reports.length / 4)), trade = tradeOf(setup).id, quiet = quietYear(setup, years * 4).profit;
  const best = years > 1 ? LONG[trade][setup.level][setup.focus]![years - 2] : BEST[trade][setup.level][setup.focus]!;
  const share = Math.min(1, Math.max(0, (year.profit - quiet) / (best - quiet)));
  const profitPoints = Math.round(share * 700), healthPoints = Math.round(health(year.end) * 3);
  return { total: profitPoints + healthPoints, profitPoints, healthPoints, quiet, gain: year.profit - quiet };
}

/* ---- Why it happened: the same quarter, run again with one thing changed. ---- */
const withMove = (plan: Plan, id: MoveId, size: number): Plan => ({ ...plan, moves: { ...plan.moves, [id]: size } });

/** Profit from this quarter to the end of the year if the owner did nothing new afterwards. */
function untilYearEnd(state: State, plan: Plan, setup: Setup, event: Year['events'][number]) {
  let { next, report } = playQuarter(state, plan, setup, event);
  const now = report.profit, end = Math.ceil(next.quarter / 4) * 4;
  let total = now;
  while (next.quarter < end) { ({ next, report } = playQuarter(next, emptyPlan(), setup)); total += report.profit; }
  return { now, total };
}
export type MoveResult = { id: MoveId; cost: number; now: number; byYearEnd: number };
/** `now` is what they added to this season's profit after their wages and what it cost to hire them. */
export type StaffResult = { id: StaffId; count: number; wages: number; now: number; fresh: boolean };
export type Alternative = { kind: 'add' | 'drop' | 'price' | 'hire' | 'letgo'; id?: MoveId; staff?: StaffId; size?: number; price?: PriceId; gain: number };

export function explainQuarter(setup: Setup, year: Year, plans: Plan[], quarter: number) {
  const trade = tradeOf(setup), ids = movesOf(trade), state = year.states[quarter], plan = plans[quarter], event = year.events[quarter];
  const real = untilYearEnd(state, plan, setup, event);
  const moves: MoveResult[] = ids.filter(id => plan.moves[id]).map(id => {
    const without = untilYearEnd(state, withMove(plan, id, 0), setup, event);
    return { id, cost: moveCost(trade, id, plan.moves[id]), now: real.now - without.now, byYearEnd: real.total - without.total };
  }).sort((a, b) => b.byYearEnd - a.byYearEnd);

  const options: Alternative[] = [];
  const consider = (other: Plan, note: Omit<Alternative, 'gain'>) => {
    if (budgetUsed(state, other, event) <= state.budget) options.push({ ...note, gain: untilYearEnd(state, other, setup, event).total - real.total });
  };
  for (const id of ids) for (let size = 0; size < trade.moves[id]!.costs.length; size++) {
    if (size === (plan.moves[id] ?? 0) || (size && !canBuy(state, id))) continue;
    consider(withMove(plan, id, size), { kind: size > (plan.moves[id] ?? 0) ? 'add' : 'drop', id, size });
  }
  for (const price of ['lower', 'same', 'higher'] as const) if (price !== plan.price) consider({ ...plan, price }, { kind: 'price', price });
  // Not in fall: a season is too short to judge someone who has only just started.
  if (canHire(state.quarter) && state.quarter % 4 < 3) for (const staff of STAFF_IDS) {
    const count = teamAfter(state, plan)[staff];
    if (count < trade.staff[staff].most) consider({ ...plan, team: { ...plan.team, [staff]: count + 1 } }, { kind: 'hire', staff });
    if (count && count > state.team[staff]) consider({ ...plan, team: { ...plan.team, [staff]: count - 1 } }, { kind: 'letgo', staff });
  }
  const best = options.sort((a, b) => b.gain - a.gain)[0];
  const team = teamAfter(state, plan), people: StaffResult[] = STAFF_IDS.filter(id => team[id]).map(id => {
    // This season again without them: as if they had never been here, so there is no last payment to make.
    const without = playQuarter({ ...state, team: { ...state.team, [id]: 0 } }, { ...plan, team: { ...plan.team, [id]: 0 } }, setup, event).report.profit;
    return { id, count: team[id], wages: team[id] * trade.staff[id].wage, now: real.now - without, fresh: team[id] > state.team[id] };
  });
  return { moves, people, best: best && best.gain > 150 ? best : undefined };
}

/** What each kind of hire was worth over the whole run, after wages, hiring and any last payment. */
export function runByStaff(setup: Setup, plans: Plan[]) {
  const real = playYear(setup, plans);
  return STAFF_IDS.filter(id => real.reports.some((_, i) => teamAfter(real.states[i], plans[i])[id])).map(id => ({ id,
    gain: real.profit - playYear(setup, plans.map(plan => ({ ...plan, team: { ...plan.team, [id]: 0 } })), false).profit })).sort((a, b) => b.gain - a.gain);
}

/** What each move was worth over the whole run: the run as played, against the same one without it. */
export function yearByMove(setup: Setup, plans: Plan[]) {
  const real = playYear(setup, plans).profit;
  return movesOf(tradeOf(setup)).flatMap(id => {
    const cost = plans.reduce((sum, plan) => sum + moveCost(tradeOf(setup), id, plan.moves[id]), 0);
    if (!cost) return [];
    return [{ id, cost, gain: real - playYear(setup, plans.map(plan => withMove(plan, id, 0)), false).profit }];
  }).sort((a, b) => b.gain - a.gain);
}
