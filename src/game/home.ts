import { PRICE, canBuy, clamp, nextAllowance, readPlan, seasonOf, yearOf, type FocusId, type GameEvent, type Level, type LevelId, type Plan, type Report, type Setup, type State, type Trade } from './trade';

/* The home services company: three trucks, calls that have to be answered, and crews that can only do so many jobs. */

const sources = {
  /** Average cost per lead from search ads, home and home improvement, 2026. */
  searchCostPerLead: { value: 90.92, label: 'LocaliQ search advertising benchmarks, 2026', href: 'https://localiq.com/blog/search-advertising-benchmarks/' },
  /** Specialty trade contractors, sole proprietors, tax year 2023: net income as a share of receipts. */
  netShare: { value: 0.157, label: 'IRS Statistics of Income, sole proprietorships, 2023', href: 'https://www.irs.gov/pub/irs-soi/23sp02is.xls' },
} as const;

const DEMAND = [0.95, 1, 1.25, 0.85] as const;

type HomeFocus = Extract<FocusId, 'urgent' | 'projects' | 'upkeep'>;
const levels: Record<LevelId, Level> = {
  easy: { budget: 11000, answer: 0.74, trust: 62, website: 55, erosion: 0.975 },
  normal: { budget: 9000, answer: 0.66, trust: 54, website: 45, erosion: 0.955 },
  hard: { budget: 7000, answer: 0.56, trust: 45, website: 34, erosion: 0.93 },
};

/** Who the company aims at. New customers differ; the regulars it already has stay the same. */
type Focus = { ticket: number; cost: number; calls: number; book: number; slots: number; trustWeight: number; repeat: number };
const FOCUS: Record<HomeFocus, Focus> = {
  urgent: { ticket: 560, cost: 0.53, calls: 1.2, book: 0.07, slots: 1, trustWeight: 0.6, repeat: 0.95 },
  projects: { ticket: 1240, cost: 0.55, calls: 0.66, book: -0.08, slots: 1.6, trustWeight: 1.9, repeat: 0.95 },
  upkeep: { ticket: 520, cost: 0.55, calls: 0.95, book: 0.03, slots: 0.9, trustWeight: 1, repeat: 1.09 },
};

const COMPANY = {
  customers: 800, regularRate: 0.15, regularTicket: 650, regularCost: 0.55,
  newCalls: 110, slots: 225, overhead: 31500, attrition: 0.06,
};


/** What each size of a move costs. Index 0 is always "not this quarter". `once` moves are bought one time. */
const moves: Trade['moves'] = {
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
const staff: Trade['staff'] = {
  office: { hire: 1500, wage: 2600, most: 1 },
  crews: { hire: 5000, wage: 5600, most: 3 },
  marketer: { hire: 2000, wage: 2600, most: 1 },
};

const events: GameEvent[] = [
  { id: 'heatwave', when: s => seasonOf(s.quarter) === 2, choices: [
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
  { id: 'rival', when: s => seasonOf(s.quarter) === 3 || (seasonOf(s.quarter) === 1 && s.awareness < 25), choices: [
    { id: 'whyus', effect: { cost: 600, awareness: 4, trust: 2 } },
    { id: 'match', effect: { jobCost: 0.06 } },
    { id: 'ignore', effect: { organic: -0.1 } }] },
  { id: 'adprices', when: s => s.quarter > 0 && s.local < 45, choices: [
    { id: 'tune', effect: { cost: 350, searchCost: 0.06 } },
    { id: 'pay', effect: { searchCost: 0.3 } }] },
  { id: 'truck', when: s => s.quarter > 0, choices: [
    { id: 'repair', effect: { cost: 1400 } },
    { id: 'wait', effect: { slots: -30 } }] },
  // From the second year, the company is known and has people to lose.
  { id: 'coldsnap', when: s => yearOf(s.quarter) > 0 && seasonOf(s.quarter) === 0, choices: [
    { id: 'nights', effect: { cost: 1800, demand: 0.18, slots: 35 } },
    { id: 'regulars', effect: { demand: 0.04, regular: 0.07, trust: 2 } }] },
  { id: 'poached', when: s => s.team.crews > 0, choices: [
    { id: 'raise', effect: { cost: 1500, trust: 1 } },
    { id: 'goodbye', effect: { slots: -35, trust: -2 } }] },
  { id: 'rentals', when: s => yearOf(s.quarter) > 0 && s.trust >= 55, choices: [
    { id: 'yes', effect: { cost: 300, regular: 0.16, jobCost: 0.025 } },
    { id: 'no', effect: { trust: 1 } }] },
  { id: 'paper', when: s => yearOf(s.quarter) > 0 && s.trust >= 68, choices: [
    { id: 'photos', effect: { cost: 400, awareness: 9, trust: 1 } },
    { id: 'quote', effect: { awareness: 4 } }] },
  { id: 'materials', when: s => yearOf(s.quarter) > 0, choices: [
    { id: 'stock', effect: { cost: 1600 } },
    { id: 'absorb', effect: { jobCost: 0.035 } }] },
];

function playQuarter(state: State, plan: Plan, setup: Setup, event?: GameEvent): { next: State; report: Report } {
  const level = levels[setup.level], aim = plan.focus ?? state.focus, focus = FOCUS[aim as HomeFocus], turned = aim !== state.focus;
  const { effect, size, cost, team, hands, spend, gone, wages } = readPlan(HOME, state, plan, event);
  const reach = 1 + hands('marketer') * 0.5, desk = hands('office');
  const season = DEMAND[seasonOf(state.quarter)] * (1 + (effect.demand ?? 0));

  const website = size('website') ? Math.max(state.website, 82) : state.website;
  const webPull = 0.6 + website / 112;
  const trust = clamp(state.trust + (effect.trust ?? 0) - gone * 3, 5, 98);
  const awareness = clamp(state.awareness + (size('trucks') ? 12 : 0) + [0, 4, 8][size('social')] + [0, 2, 4][size('mail')] + (effect.awareness ?? 0) - (turned ? 6 : 0) + hands('marketer') * 3, 0, 100);
  const organic = clamp(state.organic * (1 + (effect.organic ?? 0)) * (turned ? 0.88 : 1), 0.3, 2);

  // 1. New people call.
  const known = 1 + (awareness - 18) * 0.011;
  const word = 1 + (trust - 54) * 0.007;
  const ceiling = 85 * season;
  const clickCost = sources.searchCostPerLead.value * (1 + (effect.searchCost ?? 0));
  const calls = {
    organic: COMPANY.newCalls * season * organic * known * word * (0.8 + webPull * 0.2) * focus.calls,
    search: ceiling * (1 - Math.exp(-cost('search') / (clickCost * ceiling))) * webPull * (0.9 + focus.calls * 0.1) * reach,
    local: state.local * 0.5 * season * webPull * focus.calls,
    mail: [0, 9, 15][size('mail')] * season * known * focus.calls * reach,
    social: [0, 2, 4][size('social')] * known * focus.calls * reach,
  };
  const callsTotal = calls.organic + calls.search + calls.local + calls.mail + calls.social;

  // 2. Someone answers, and some say yes.
  const base = size('phones') ? 0.93 : level.answer, answer = Math.max(base, base + (0.95 - base) * desk);
  const answered = callsTotal * answer;
  const change = PRICE[plan.price];
  // The better the reputation, the less a price change moves people.
  const priceFeel = Math.exp(-change * (7 - trust * 0.055));
  const book = clamp((0.5 + focus.book + desk * 0.04 + (trust - 54) * 0.0026 * focus.trustWeight) * priceFeel, 0.1, 0.85);
  const booked = answered * book;

  // 3. Regulars call back, more of them if they are reminded.
  const steady = Math.sqrt(priceFeel);
  const regularBase = state.customers * COMPANY.regularRate * focus.repeat * DEMAND[seasonOf(state.quarter)] * steady * (1 + (effect.regular ?? 0) + desk * 0.05);
  const reminderJobs = size('reminders') ? state.customers * 0.017 * (state.remindedLast ? 0.65 : 1) * (aim === 'upkeep' ? 1.45 : 1) * steady : 0;
  const regularWanted = regularBase + reminderJobs;

  // 4. The crews can only do so much. Regulars go first.
  const slots = COMPANY.slots + (size('crew') ? 60 : 0) + hands('crews') * 60 + (effect.slots ?? 0);
  const regularJobs = Math.min(regularWanted, slots);
  const newJobs = Math.min(booked, (slots - regularJobs) / focus.slots);
  const turnedAway = regularWanted - regularJobs + booked - newJobs;

  // 5. Money.
  const revenue = (regularJobs * COMPANY.regularTicket + newJobs * focus.ticket) * (1 + change);
  const extra = 1 + (effect.jobCost ?? 0);
  const jobCosts = (regularJobs * COMPANY.regularTicket * COMPANY.regularCost + newJobs * focus.ticket * focus.cost) * extra;
  const profit = revenue - jobCosts - COMPANY.overhead - wages - spend;

  const report: Report = { quarter: state.quarter, spend, calls, callsTotal, answered, booked,
    regularJobs, reminderJobs: Math.min(reminderJobs, regularJobs), newJobs, turnedAway, revenue, jobCosts, overhead: COMPANY.overhead, wages, profit,
    slotsUsed: regularJobs + newJobs * focus.slots, slots, trust, customers: state.customers, awareness };

  // 6. What carries into the next quarter.
  const floor = (!canBuy(state, 'trucks') || size('trucks')) ? 26 : 14;
  const yearProfit = state.yearProfit + profit, newYear = seasonOf(state.quarter) === 3, later = yearOf(state.quarter) > 0;
  const allowance = newYear ? nextAllowance(HOME, setup.level, yearProfit) : state.allowance;
  // A website goes out of date. After a couple of years it can be fixed again.
  const site = later && website > 60 ? website - 1.6 : website;
  const owned = (['trucks', 'website'] as const).filter(id => (!canBuy(state, id) || size(id) > 0) && (id === 'trucks' || site > 71));
  const next: State = {
    trade: 'home', owned,
    quarter: state.quarter + 1,
    // What is left at the end of a year is the owner's to keep, and the new year brings its own money.
    budget: newYear ? allowance : state.budget - spend + allowance,
    customers: state.customers * (1 - COMPANY.attrition * (size('reminders') ? 0.6 : 1)) + newJobs * 0.8,
    trust: clamp(trust + (size('reviews') ? (92 - trust) * 0.2 : -1.5) + (plan.price === 'higher' ? -2.5 : 0) - Math.min(8, turnedAway * 0.12), 5, 98),
    website: site, awareness: floor + (awareness - floor) * 0.82,
    local: clamp(state.local * 0.86 + (size('local') ? 26 + hands('marketer') * 5 : 0), 0, 100),
    // Once people have dealt with the company for a year, callers drift away more slowly.
    organic: organic * (later ? Math.sqrt(level.erosion) : level.erosion),
    remindedLast: size('reminders') > 0, lastTurnedAway: turnedAway, team, focus: aim, allowance, yearProfit: newYear ? 0 : yearProfit,
  };
  return { next, report };
}

export const HOME: Trade = { id: 'home', sources, demand: DEMAND, levels, focus: ['urgent', 'projects', 'upkeep'], moves, staff, events, playQuarter,
  customers: COMPANY.customers, reinvest: 0.115, budgetCap: 26000, healthy: [700, 960, 130] };
