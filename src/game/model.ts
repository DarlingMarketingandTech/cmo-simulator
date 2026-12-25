/* The simulation: one made-up business, one quarter at a time.
 *
 * Everything here is a pure function of the state, the plan and the seed, so a run can be replayed
 * exactly: the review reruns it with one choice changed, and a leaderboard can check a score.
 *
 * A run is one to four years. The first year is the one everybody learns on. From the second year the owner can
 * also hire people who stay, let them go, and change who the business goes after.
 *
 * This file runs a season, a year or a whole run of any business. What a business is like, down to every price, is in
 * its own file: home.ts and restaurant.ts. */
import { HOME } from './home';
import { RESTAURANT } from './restaurant';
import { MAX_YEARS, PRICE, STAFF_IDS, canBuy, clamp, seasonOf, teamAfter, type GameEvent, type MoveId, type Plan, type Report, type Setup, type StaffId, type State, type Trade, type TradeId } from './trade';

export * from './trade';
export const TRADES: Record<TradeId, Trade> = { home: HOME, restaurant: RESTAURANT };
export const tradeOf = (setup: Setup) => TRADES[setup.trade ?? 'home'];
export const movesOf = (trade: Trade) => Object.keys(trade.moves) as MoveId[];

export const QUARTERS = [
  { name: 'Winter', months: 'January to March' },
  { name: 'Spring', months: 'April to June' },
  { name: 'Summer', months: 'July to September' },
  { name: 'Fall', months: 'October to December' },
] as const;

export const canHire = (quarter: number) => quarter >= 4;
/** Who the business goes after can change at the start of a year. */
export const canRefocus = (quarter: number) => quarter > 0 && seasonOf(quarter) === 0;
export const emptyPlan = (): Plan => ({ moves: {}, price: 'same' });

/** Everybody's first year has the same events: a rival, a heat wave and a broken truck for most ways of playing. */
export const FIRST_SEED = 8;
export function start(setup: Setup): State {
  const trade = tradeOf(setup), level = trade.levels[setup.level];
  return { trade: trade.id, quarter: 0, budget: level.budget, customers: trade.customers, trust: level.trust, website: level.website, awareness: 18,
    local: 0, organic: 1, owned: [], remindedLast: false, lastTurnedAway: 0, team: { office: 0, crews: 0, marketer: 0 }, focus: setup.focus, allowance: level.budget, yearProfit: 0 };
}

/** An event has to be off the news for more than a year before it can come back. */
export const recentNews = (events: (GameEvent | undefined)[]) => events.slice(-5).flatMap(event => event ? [event.id] : []);

/** Same seed, same events for the same choices. A small integer hash, so it is identical in every browser. */
function pick(seed: number, quarter: number, size: number) {
  let h = Math.imul((seed ^ (quarter * 7919)) >>> 0, 2654435761) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  return ((h ^ (h >>> 13)) >>> 0) % size;
}
export function eventFor(state: State, setup: Setup, seen: string[]): GameEvent | undefined {
  if (state.quarter === 0) return undefined;
  const open = tradeOf(setup).events.filter(event => event.when(state, setup) && !seen.includes(event.id));
  if (!open.length) return undefined;
  // Trouble the player caused comes first; the rest is the luck of the seed.
  return open.find(event => event.id === 'backlog') ?? open[pick(setup.seed, state.quarter, open.length)];
}

export const eventCost = (event: GameEvent | undefined, plan: Plan) => event?.choices.find(choice => choice.id === plan.event)?.effect.cost ?? 0;
export const moveCost = (trade: Trade, id: MoveId, size = 0) => trade.moves[id]?.costs[size] ?? 0;
/** What new people cost to bring in this season. */
export const hiringCost = (state: State, plan: Plan) => STAFF_IDS.reduce((sum, id) => sum + Math.max(0, teamAfter(state, plan)[id] - state.team[id]) * TRADES[state.trade].staff[id].hire, 0);
/** Everything that comes out of the season's budget. Wages come out of profit instead. */
export const budgetUsed = (state: State, plan: Plan, event?: GameEvent) =>
  movesOf(TRADES[state.trade]).reduce((sum, id) => sum + moveCost(TRADES[state.trade], id, plan.moves[id]), 0) + eventCost(event, plan) + hiringCost(state, plan);

/** Star rating shown to the player: trust 0 to 100 on the scale people already know. */
export const stars = (trust: number) => 3 + clamp(trust, 0, 100) / 50;
export const playQuarter = (state: State, plan: Plan, setup: Setup, event?: GameEvent) => tradeOf(setup).playQuarter(state, plan, setup, event);

/* ---- A whole run, one to four years ---- */
export type Year = { states: State[]; reports: Report[]; events: (GameEvent | undefined)[]; profit: number; end: State };
/** Replays a list of plans. Anything unaffordable or not on offer is refused, so a posted run can be trusted. */
export function playYear(setup: Setup, plans: Plan[], strict = true): Year {
  const trade = tradeOf(setup);
  let state = start(setup);
  const states: State[] = [], reports: Report[] = [], events: (GameEvent | undefined)[] = [];
  for (const plan of plans.slice(0, MAX_YEARS * 4)) {
    const event = eventFor(state, setup, recentNews(events));
    if (strict) {
      if (event && !event.choices.some(choice => choice.id === plan.event)) throw new Error('That event needs an answer.');
      if (!(plan.price in PRICE)) throw new Error('Unknown price.');
      for (const [id, size] of Object.entries(plan.moves)) {
        if (!Number.isInteger(size) || trade.moves[id as MoveId]?.costs[size!] === undefined || (size && !canBuy(state, id as MoveId))) throw new Error('That move is not on offer.');
      }
      for (const [id, count] of Object.entries(plan.team ?? {})) {
        if (!STAFF_IDS.includes(id as StaffId) || !canHire(state.quarter) || !Number.isInteger(count) || count! < 0 || count! > trade.staff[id as StaffId].most) throw new Error('That hire is not on offer.');
      }
      if (plan.focus && (!trade.focus.includes(plan.focus) || !canRefocus(state.quarter))) throw new Error('That change is not on offer.');
      if (budgetUsed(state, plan, event) > state.budget) throw new Error('That plan costs more than the budget.');
    }
    const { next, report } = playQuarter(state, plan, setup, event);
    states.push(state); reports.push(report); events.push(event); state = next;
  }
  return { states, reports, events, profit: reports.reduce((sum, report) => sum + report.profit, 0), end: state };
}

/** How well set up the company is for next year, 0 to 100. A company that has had more years is expected to have more customers. */
export function health(state: State) {
  const [low, high, more] = TRADES[state.trade].healthy;
  const years = Math.max(1, Math.ceil(state.quarter / 4));
  const part = (value: number, low: number, high: number) => clamp((value - low) / (high - low), 0, 1);
  return 100 * (0.35 * part(state.trust, 35, 82) + 0.35 * part(state.customers, low, high + (years - 1) * more) + 0.15 * part(state.awareness, 14, 40) + 0.15 * part(state.local, 0, 65));
}
