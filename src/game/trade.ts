/* What every business in the simulation has in common. Each one (home.ts, restaurant.ts) fills in a Trade: its prices,
 * its choices, its news and one function that plays a season. The same id plays the same part everywhere, so `phones`
 * is always "nobody gets lost trying to reach you" and `reminders` is always "write to people who know you". */

export const MAX_YEARS = 4;
export const seasonOf = (quarter: number) => quarter % 4;
/** 0 for the first year. */
export const yearOf = (quarter: number) => Math.floor(quarter / 4);
export const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

export type TradeId = 'home' | 'restaurant';
export type LevelId = 'easy' | 'normal' | 'hard';
export type FocusId = 'urgent' | 'projects' | 'upkeep' | 'neighbors' | 'nights' | 'parties';
export type MoveId = 'website' | 'phones' | 'reviews' | 'reminders' | 'search' | 'local' | 'mail' | 'social' | 'trucks' | 'crew' | 'special' | 'delivery' | 'patio';
export type PriceId = 'lower' | 'same' | 'higher';
export type StaffId = 'office' | 'crews' | 'marketer';
export type Team = Record<StaffId, number>;

/** `erosion` is how fast a business nobody hears from is forgotten, each season. */
export type Level = { budget: number; answer: number; trust: number; website: number; erosion: number };
export type Moves = Partial<Record<MoveId, { costs: readonly number[]; once?: true }>>;
export type Plan = { moves: Partial<Record<MoveId, number>>; price: PriceId; event?: string; /** How many of each to have this season. Left out, nobody changes. */ team?: Partial<Team>; focus?: FocusId };

export type State = {
  trade: TradeId; quarter: number; budget: number; customers: number; trust: number; website: number; awareness: number;
  local: number; organic: number; /** Moves that are bought once and still working. */ owned: MoveId[]; remindedLast: boolean;
  lastTurnedAway: number; team: Team; focus: FocusId;
  /** The marketing money each season of this year brings, and what the year has made so far. */
  allowance: number; yearProfit: number;
};
/** A run saved before there was a choice of business has no trade, and is a home services company. */
export type Setup = { trade?: TradeId; level: LevelId; focus: FocusId; seed: number };

/* ---- Events: each one fits the business and what the player did before, and always has a free answer. ---- */
export type Effect = { cost?: number; trust?: number; demand?: number; slots?: number; searchCost?: number; jobCost?: number; awareness?: number; organic?: number; regular?: number };
export type EventChoice = { id: string; effect: Effect };
export type GameEvent = { id: string; when: (s: State, setup: Setup) => boolean; choices: EventChoice[] };

export type Report = {
  quarter: number; spend: number;
  /** New people who got in touch, and where they came from. */
  calls: { organic: number; search: number; local: number; mail: number; social: number; delivery?: number }; callsTotal: number;
  answered: number; booked: number;
  regularJobs: number; reminderJobs: number; newJobs: number; turnedAway: number;
  revenue: number; jobCosts: number; overhead: number; wages: number; profit: number; slotsUsed: number; slots: number;
  trust: number; customers: number; awareness: number;
  /** Restaurants only: how full the room was, because a full Friday and an empty Tuesday need different things. */
  nights?: { week: { used: number; room: number }; weekend: { used: number; room: number }; moved: number; delivered: number };
};

export type Source = { value: number; label: string; href: string };
export type Trade = {
  id: TradeId;
  /** The only published figures. Everything else is a game setting, chosen so that the balance tests hold. */
  sources: { searchCostPerLead: Source; netShare: Source };
  /** How busy each season is, winter first. */
  demand: readonly [number, number, number, number];
  levels: Record<LevelId, Level>;
  focus: readonly FocusId[];
  moves: Moves;
  /** Hiring comes out of the season's budget. Wages come out of profit every season, until the owner lets them go. */
  staff: Record<StaffId, { hire: number; wage: number; most: number }>;
  events: GameEvent[];
  customers: number;
  /** The part of last year's profit that goes into each season's marketing, and the most it can ever be. */
  reinvest: number; budgetCap: number;
  /** Customers at 0 and at full marks for health after a year, and how many more each further year should bring. */
  healthy: readonly [number, number, number];
  playQuarter: (state: State, plan: Plan, setup: Setup, event?: GameEvent) => { next: State; report: Report };
};

export const PRICE: Record<PriceId, number> = { lower: -0.1, same: 0, higher: 0.08 };
/** New people do about half of what they will in their first season. Letting someone go costs half a season's wage. */
const LEARNING = 0.55, LAST_PAY = 0.5;
export const STAFF_IDS: StaffId[] = ['office', 'crews', 'marketer'];

export const teamAfter = (state: State, plan: Plan): Team => ({ ...state.team, ...plan.team });
/** Whether something bought once still has to be bought. */
export const canBuy = (state: State, id: MoveId) => !state.owned.includes(id);
/** Next year's marketing money: a share of what the business made this year, so a good year pays for a bigger one. */
export const nextAllowance = (trade: Trade, level: LevelId, yearProfit: number) =>
  Math.round(clamp(yearProfit * trade.reinvest, trade.levels[level].budget * 0.8, trade.budgetCap) / 100) * 100;

/** The parts of a season that work the same way in every business: what was chosen, what it cost and who is working. */
export function readPlan(trade: Trade, state: State, plan: Plan, event?: GameEvent) {
  const effect: Effect = event?.choices.find(choice => choice.id === plan.event)?.effect ?? {};
  const size = (id: MoveId) => canBuy(state, id) ? plan.moves[id] ?? 0 : 0;
  const cost = (id: MoveId) => trade.moves[id]?.costs[size(id)] ?? 0;
  const team = teamAfter(state, plan), hands = (id: StaffId) => Math.min(team[id], state.team[id]) + Math.max(0, team[id] - state.team[id]) * LEARNING;
  const hiring = STAFF_IDS.reduce((sum, id) => sum + Math.max(0, team[id] - state.team[id]) * trade.staff[id].hire, 0);
  const spend = (Object.keys(trade.moves) as MoveId[]).reduce((sum, id) => sum + cost(id), 0) + (effect.cost ?? 0) + hiring;
  const gone = STAFF_IDS.reduce((sum, id) => sum + Math.max(0, state.team[id] - team[id]), 0);
  const wages = STAFF_IDS.reduce((sum, id) => sum + (team[id] + Math.max(0, state.team[id] - team[id]) * LAST_PAY) * trade.staff[id].wage, 0);
  return { effect, size, cost, team, hands, spend, gone, wages };
}
