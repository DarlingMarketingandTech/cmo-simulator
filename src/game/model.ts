/* The game's money model: one made-up home services company, one quarter at a time.
 *
 * Everything here is a pure function of the state, the plan and the seed, so a year can be replayed
 * exactly: the review reruns it with one choice changed, and a leaderboard can check a score.
 *
 * Only two numbers are published figures (see SOURCES). Everything else is a game setting, chosen so that
 * the balance tests in __tests__/balance.test.ts hold. */

export const SOURCES = {
  /** Average cost per lead from search ads, home and home improvement, 2026. */
  searchCostPerLead: { value: 90.92, label: 'LocaliQ search advertising benchmarks, 2026', href: 'https://localiq.com/blog/search-advertising-benchmarks/' },
  /** Specialty trade contractors, sole proprietors, tax year 2023: net income as a share of receipts. */
  netShare: { value: 0.157, label: 'IRS Statistics of Income, sole proprietorships, 2023', href: 'https://www.irs.gov/pub/irs-soi/23sp02is.xls' },
} as const;

export const QUARTERS = [
  { name: 'Winter', months: 'January to March', demand: 0.95 },
  { name: 'Spring', months: 'April to June', demand: 1 },
  { name: 'Summer', months: 'July to September', demand: 1.25 },
  { name: 'Fall', months: 'October to December', demand: 0.85 },
] as const;

export type LevelId = 'easy' | 'normal' | 'hard';
export type FocusId = 'urgent' | 'projects' | 'upkeep';
export type MoveId = 'website' | 'phones' | 'reviews' | 'reminders' | 'search' | 'local' | 'mail' | 'social' | 'trucks' | 'crew';
export type PriceId = 'lower' | 'same' | 'higher';

type Level = { budget: number; answer: number; trust: number; website: number; erosion: number };
export const LEVELS: Record<LevelId, Level> = {
  easy: { budget: 11000, answer: 0.74, trust: 62, website: 55, erosion: 0.975 },
  normal: { budget: 9000, answer: 0.66, trust: 54, website: 45, erosion: 0.955 },
  hard: { budget: 7000, answer: 0.56, trust: 45, website: 34, erosion: 0.93 },
};

/** Who the company aims at. New customers differ; the regulars it already has stay the same. */
type Focus = { ticket: number; cost: number; calls: number; book: number; slots: number; trustWeight: number; repeat: number };
export const FOCUS: Record<FocusId, Focus> = {
  urgent: { ticket: 560, cost: 0.53, calls: 1.2, book: 0.07, slots: 1, trustWeight: 0.6, repeat: 0.95 },
  projects: { ticket: 1240, cost: 0.55, calls: 0.66, book: -0.08, slots: 1.6, trustWeight: 1.9, repeat: 0.95 },
  upkeep: { ticket: 520, cost: 0.55, calls: 0.95, book: 0.03, slots: 0.9, trustWeight: 1, repeat: 1.09 },
};

export const COMPANY = {
  customers: 800, regularRate: 0.15, regularTicket: 650, regularCost: 0.55,
  newCalls: 110, slots: 225, overhead: 31500, attrition: 0.06,
};

/** What each size of a move costs. Index 0 is always "not this quarter". `once` moves are bought one time. */
export const MOVES: Record<MoveId, { costs: readonly number[]; once?: true }> = {
  phones: { costs: [0, 900] },
  website: { costs: [0, 3500], once: true },
  reviews: { costs: [0, 400] },
  reminders: { costs: [0, 350] },
  search: { costs: [0, 1500, 3000, 6000] },
  local: { costs: [0, 1200] },
  mail: { costs: [0, 1500, 3000] },
  social: { costs: [0, 700, 1800] },
  trucks: { costs: [0, 2800], once: true },
  crew: { costs: [0, 6500] },
};
export const MOVE_IDS = Object.keys(MOVES) as MoveId[];
const PRICE: Record<PriceId, number> = { lower: -0.1, same: 0, higher: 0.08 };

export type Plan = { moves: Partial<Record<MoveId, number>>; price: PriceId; event?: string };
export const emptyPlan = (): Plan => ({ moves: {}, price: 'same' });

export type State = {
  quarter: number; budget: number; customers: number; trust: number; website: number; awareness: number;
  local: number; organic: number; trucks: boolean; siteFixed: boolean; remindedLast: boolean; answered: boolean;
  lastTurnedAway: number;
};
/** Everybody's first year has the same events: a rival, a heat wave and a broken truck for most ways of playing. */
export const FIRST_SEED = 8;
export type Setup = { level: LevelId; focus: FocusId; seed: number };

export function start({ level }: Setup): State {
  const l = LEVELS[level];
  return { quarter: 0, budget: l.budget, customers: COMPANY.customers, trust: l.trust, website: l.website, awareness: 18,
    local: 0, organic: 1, trucks: false, siteFixed: false, remindedLast: false, answered: false, lastTurnedAway: 0 };
}

/* ---- Events: each one fits the business and what the player did before, and always has a free answer. ---- */
type Effect = { cost?: number; trust?: number; demand?: number; slots?: number; searchCost?: number; jobCost?: number; awareness?: number; organic?: number; regular?: number };
export type EventChoice = { id: string; effect: Effect };
export type GameEvent = { id: string; when: (s: State, setup: Setup) => boolean; choices: EventChoice[] };
export const EVENTS: GameEvent[] = [
  { id: 'heatwave', when: s => s.quarter === 2, choices: [
    { id: 'overtime', effect: { cost: 2400, demand: 0.22, slots: 45 } },
    { id: 'regulars', effect: { demand: 0.05, regular: 0.08, trust: 2 } },
    { id: 'everyone', effect: { demand: 0.22, trust: -5 } }] },
  { id: 'badreview', when: s => s.quarter > 0 && s.trust < 60, choices: [
    { id: 'makeright', effect: { cost: 450, trust: 4 } },
    { id: 'reply', effect: { trust: -2 } },
    { id: 'ignore', effect: { trust: -8 } }] },
  { id: 'backlog', when: s => s.quarter > 0 && s.lastTurnedAway > 12, choices: [
    { id: 'callback', effect: { cost: 300, regular: 0.06, trust: 3 } },
    { id: 'moveon', effect: { trust: -4 } }] },
  { id: 'neighbors', when: s => s.quarter > 0 && s.trust >= 60, choices: [
    { id: 'groupday', effect: { cost: 500, demand: 0.12, awareness: 5 } },
    { id: 'thanks', effect: { demand: 0.04 } }] },
  { id: 'rival', when: s => s.quarter === 3 || (s.quarter === 1 && s.awareness < 25), choices: [
    { id: 'whyus', effect: { cost: 600, awareness: 4, trust: 2 } },
    { id: 'match', effect: { jobCost: 0.06 } },
    { id: 'ignore', effect: { organic: -0.1 } }] },
  { id: 'adprices', when: s => s.quarter > 0 && s.local < 45, choices: [
    { id: 'tune', effect: { cost: 350, searchCost: 0.06 } },
    { id: 'pay', effect: { searchCost: 0.3 } }] },
  { id: 'truck', when: s => s.quarter > 0, choices: [
    { id: 'repair', effect: { cost: 1400 } },
    { id: 'wait', effect: { slots: -30 } }] },
];

/** Same seed, same events for the same choices. A small integer hash, so it is identical in every browser. */
function pick(seed: number, quarter: number, size: number) {
  let h = Math.imul((seed ^ (quarter * 7919)) >>> 0, 2654435761) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
  return ((h ^ (h >>> 13)) >>> 0) % size;
}
export function eventFor(state: State, setup: Setup, seen: string[]): GameEvent | undefined {
  if (state.quarter === 0) return undefined;
  const open = EVENTS.filter(event => event.when(state, setup) && !seen.includes(event.id));
  if (!open.length) return undefined;
  // Trouble the player caused comes first; the rest is the luck of the seed.
  return open.find(event => event.id === 'backlog') ?? open[pick(setup.seed, state.quarter, open.length)];
}

export const eventCost = (event: GameEvent | undefined, plan: Plan) => event?.choices.find(choice => choice.id === plan.event)?.effect.cost ?? 0;
export const moveCost = (id: MoveId, size = 0) => MOVES[id].costs[size] ?? 0;
export const spendOf = (plan: Plan, event?: GameEvent) =>
  MOVE_IDS.reduce((sum, id) => sum + moveCost(id, plan.moves[id]), 0) + eventCost(event, plan);
export const canBuy = (state: State, id: MoveId) => !(id === 'website' && state.siteFixed) && !(id === 'trucks' && state.trucks);

export type Report = {
  quarter: number; spend: number;
  /** New people who called, and where they came from. */
  calls: { organic: number; search: number; local: number; mail: number; social: number }; callsTotal: number;
  answered: number; booked: number;
  regularJobs: number; reminderJobs: number; newJobs: number; turnedAway: number;
  revenue: number; jobCosts: number; overhead: number; profit: number; slotsUsed: number; slots: number;
  trust: number; customers: number; awareness: number;
};
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));

/** Star rating shown to the player: trust 0 to 100 on the scale people already know. */
export const stars = (trust: number) => 3 + clamp(trust, 0, 100) / 50;

export function playQuarter(state: State, plan: Plan, setup: Setup, event?: GameEvent): { next: State; report: Report } {
  const level = LEVELS[setup.level], focus = FOCUS[setup.focus];
  const effect: Effect = event?.choices.find(choice => choice.id === plan.event)?.effect ?? {};
  const size = (id: MoveId) => canBuy(state, id) ? plan.moves[id] ?? 0 : 0;
  const cost = (id: MoveId) => moveCost(id, size(id));
  const spend = MOVE_IDS.reduce((sum, id) => sum + cost(id), 0) + (effect.cost ?? 0);
  const season = QUARTERS[state.quarter].demand * (1 + (effect.demand ?? 0));

  const website = size('website') ? Math.max(state.website, 82) : state.website;
  const webPull = 0.6 + website / 112;
  const trust = clamp(state.trust + (effect.trust ?? 0), 5, 98);
  const awareness = clamp(state.awareness + (size('trucks') ? 12 : 0) + [0, 4, 8][size('social')] + [0, 2, 4][size('mail')] + (effect.awareness ?? 0), 0, 100);
  const organic = clamp(state.organic * (1 + (effect.organic ?? 0)), 0.3, 2);

  // 1. New people call.
  const known = 1 + (awareness - 18) * 0.011;
  const word = 1 + (trust - 54) * 0.007;
  const ceiling = 85 * season;
  const clickCost = SOURCES.searchCostPerLead.value * (1 + (effect.searchCost ?? 0));
  const calls = {
    organic: COMPANY.newCalls * season * organic * known * word * (0.8 + webPull * 0.2) * focus.calls,
    search: ceiling * (1 - Math.exp(-cost('search') / (clickCost * ceiling))) * webPull * (0.9 + focus.calls * 0.1),
    local: state.local * 0.5 * season * webPull * focus.calls,
    mail: [0, 9, 15][size('mail')] * season * known * focus.calls,
    social: [0, 2, 4][size('social')] * known * focus.calls,
  };
  const callsTotal = calls.organic + calls.search + calls.local + calls.mail + calls.social;

  // 2. Someone answers, and some say yes.
  const answer = size('phones') ? 0.93 : level.answer;
  const answered = callsTotal * answer;
  const change = PRICE[plan.price];
  // The better the reputation, the less a price change moves people.
  const priceFeel = Math.exp(-change * (7 - trust * 0.055));
  const book = clamp((0.5 + focus.book + (trust - 54) * 0.0026 * focus.trustWeight) * priceFeel, 0.1, 0.85);
  const booked = answered * book;

  // 3. Regulars call back, more of them if they are reminded.
  const steady = Math.sqrt(priceFeel);
  const regularBase = state.customers * COMPANY.regularRate * focus.repeat * QUARTERS[state.quarter].demand * steady * (1 + (effect.regular ?? 0));
  const reminderJobs = size('reminders') ? state.customers * 0.017 * (state.remindedLast ? 0.65 : 1) * (setup.focus === 'upkeep' ? 1.45 : 1) * steady : 0;
  const regularWanted = regularBase + reminderJobs;

  // 4. The crews can only do so much. Regulars go first.
  const slots = COMPANY.slots + (size('crew') ? 60 : 0) + (effect.slots ?? 0);
  const regularJobs = Math.min(regularWanted, slots);
  const newJobs = Math.min(booked, (slots - regularJobs) / focus.slots);
  const turnedAway = regularWanted - regularJobs + booked - newJobs;

  // 5. Money.
  const revenue = (regularJobs * COMPANY.regularTicket + newJobs * focus.ticket) * (1 + change);
  const extra = 1 + (effect.jobCost ?? 0);
  const jobCosts = (regularJobs * COMPANY.regularTicket * COMPANY.regularCost + newJobs * focus.ticket * focus.cost) * extra;
  const profit = revenue - jobCosts - COMPANY.overhead - spend;

  const report: Report = { quarter: state.quarter, spend, calls, callsTotal, answered, booked,
    regularJobs, reminderJobs: Math.min(reminderJobs, regularJobs), newJobs, turnedAway, revenue, jobCosts, overhead: COMPANY.overhead, profit,
    slotsUsed: regularJobs + newJobs * focus.slots, slots, trust, customers: state.customers, awareness };

  // 6. What carries into the next quarter.
  const floor = (state.trucks || size('trucks')) ? 26 : 14;
  const next: State = {
    quarter: state.quarter + 1,
    budget: state.budget - spend + level.budget,
    customers: state.customers * (1 - COMPANY.attrition * (size('reminders') ? 0.6 : 1)) + newJobs * 0.8,
    trust: clamp(trust + (size('reviews') ? (92 - trust) * 0.2 : -1.5) + (plan.price === 'higher' ? -2.5 : 0) - Math.min(8, turnedAway * 0.12), 5, 98),
    website, awareness: floor + (awareness - floor) * 0.82,
    local: clamp(state.local * 0.86 + (size('local') ? 26 : 0), 0, 100),
    organic: organic * level.erosion,
    trucks: state.trucks || size('trucks') > 0, siteFixed: state.siteFixed || size('website') > 0,
    remindedLast: size('reminders') > 0, answered: size('phones') > 0, lastTurnedAway: turnedAway,
  };
  return { next, report };
}

/* ---- A whole year ---- */
export type Year = { states: State[]; reports: Report[]; events: (GameEvent | undefined)[]; profit: number; end: State };
/** Replays a list of plans. Anything unaffordable or not on offer is refused, so a posted year can be trusted. */
export function playYear(setup: Setup, plans: Plan[], strict = true): Year {
  let state = start(setup);
  const states: State[] = [], reports: Report[] = [], events: (GameEvent | undefined)[] = [], seen: string[] = [];
  for (const plan of plans.slice(0, 4)) {
    const event = eventFor(state, setup, seen);
    if (strict) {
      if (event && !event.choices.some(choice => choice.id === plan.event)) throw new Error('That event needs an answer.');
      if (!(plan.price in PRICE)) throw new Error('Unknown price.');
      for (const [id, size] of Object.entries(plan.moves)) {
        if (!(id in MOVES) || !Number.isInteger(size) || MOVES[id as MoveId].costs[size!] === undefined || (size && !canBuy(state, id as MoveId))) throw new Error('That move is not on offer.');
      }
      if (spendOf(plan, event) > state.budget) throw new Error('That plan costs more than the budget.');
    }
    if (event) seen.push(event.id);
    const { next, report } = playQuarter(state, plan, setup, event);
    states.push(state); reports.push(report); events.push(event); state = next;
  }
  return { states, reports, events, profit: reports.reduce((sum, report) => sum + report.profit, 0), end: state };
}

/** How well set up the company is for next year, 0 to 100. */
export function health(state: State) {
  const part = (value: number, low: number, high: number) => clamp((value - low) / (high - low), 0, 1);
  return 100 * (0.35 * part(state.trust, 35, 82) + 0.35 * part(state.customers, 700, 960) + 0.15 * part(state.awareness, 14, 40) + 0.15 * part(state.local, 0, 65));
}
