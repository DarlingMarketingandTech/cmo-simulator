import { PRICE, canBuy, clamp, nextAllowance, readPlan, seasonOf, yearOf, type FocusId, type GameEvent, type Level, type LevelId, type MoveId, type Plan, type Report, type Setup, type State, type Trade } from './trade';

/* The neighborhood restaurant. It works on thin margins and lots of small checks, so three things decide a season:
 *  - Fridays and Saturdays are nearly full already, and weeknights are not. Marketing that only fills the weekend turns people away.
 *  - A first visit earns very little. Marketing pays when those people come back.
 *  - Discounts and delivery apps bring sales more easily than they bring profit.
 * Everything is counted in tables: one party of two or three people, sitting down once. */

const sources: Trade['sources'] = {
  /** Average cost per lead from search ads, restaurants and food, 2026. */
  searchCostPerLead: { value: 30.57, label: 'LocaliQ search advertising benchmarks, 2026', href: 'https://localiq.com/blog/search-advertising-benchmarks/' },
  /** Restaurants and drinking places, sole proprietors, tax year 2023: net income less deficit as a share of receipts. */
  netShare: { value: 0.034, label: 'IRS Statistics of Income, sole proprietorships, 2023', href: 'https://www.irs.gov/pub/irs-soi/23sp02is.xls' },
};
/** What a delivery app keeps of each order. A setting, in the middle of the 15% to 30% the big apps publish. */
export const APP_SHARE = 0.25;
const DEMAND = [0.9, 1.03, 1, 1.07] as const;

const levels: Record<LevelId, Level> = {
  easy: { budget: 8000, answer: 0.74, trust: 62, website: 55, erosion: 0.985 },
  normal: { budget: 6500, answer: 0.66, trust: 54, website: 45, erosion: 0.97 },
  hard: { budget: 5000, answer: 0.56, trust: 45, website: 34, erosion: 0.95 },
};

/** Who the restaurant goes after. `check` is a new table's bill, `cost` the food and hourly staff in it, `tables` how much
 * of the room one booking takes, `weekend` the part that wants a Friday or Saturday, and `stay` how many become regulars. */
type RestaurantFocus = Extract<FocusId, 'neighbors' | 'nights' | 'parties'>;
type Focus = { check: number; cost: number; lookers: number; book: number; tables: number; weekend: number; trustWeight: number; stay: number };
const FOCUS: Record<RestaurantFocus, Focus> = {
  neighbors: { check: 54, cost: 0.61, lookers: 1, book: 0.05, tables: 1, weekend: 0.3, trustWeight: 0.8, stay: 0.26 },
  nights: { check: 88, cost: 0.6, lookers: 0.85, book: -0.02, tables: 1, weekend: 0.68, trustWeight: 1.9, stay: 0.17 },
  parties: { check: 460, cost: 0.64, lookers: 0.17, book: -0.1, tables: 3.4, weekend: 0.42, trustWeight: 1.5, stay: 0.9 },
};
const PLACE = {
  regulars: 1400, visits: 1.5, regularCheck: 56, regularCost: 0.6, regularWeekend: 0.36, attrition: 0.075,
  lookers: 1500, weekRoom: 3000, weekendRoom: 1060, overhead: 51500,
};

const moves: Trade['moves'] = {
  phones: { costs: [0, 800] },
  special: { costs: [0, 400] },
  crew: { costs: [0, 3400] },
  patio: { costs: [0, 3600], once: true },
  search: { costs: [0, 900, 2000, 4000] },
  social: { costs: [0, 600, 1500] },
  reminders: { costs: [0, 350] },
  mail: { costs: [0, 1000, 2200] },
  website: { costs: [0, 2600], once: true },
  reviews: { costs: [0, 300] },
  local: { costs: [0, 900] },
  delivery: { costs: [0, 300] },
};
const staff: Trade['staff'] = {
  office: { hire: 1200, wage: 3200, most: 1 },
  crews: { hire: 3500, wage: 8800, most: 3 },
  marketer: { hire: 1500, wage: 2600, most: 1 },
};

const later = (s: State) => yearOf(s.quarter) > 0;
const events: GameEvent[] = [
  { id: 'streetfair', when: s => seasonOf(s.quarter) === 2, choices: [
    { id: 'booth', effect: { cost: 700, awareness: 8, demand: 0.03 } },
    { id: 'window', effect: { demand: 0.05 } }] },
  { id: 'badreview', when: s => s.quarter > 0 && s.trust < 60, choices: [
    { id: 'makeright', effect: { cost: 250, trust: 4 } },
    { id: 'reply', effect: { trust: -2 } },
    { id: 'ignore', effect: { trust: -8 } }] },
  { id: 'backlog', when: s => s.quarter > 0 && s.lastTurnedAway > 140, choices: [
    { id: 'callback', effect: { cost: 300, regular: 0.03, trust: 3 } },
    { id: 'moveon', effect: { trust: -4 } }] },
  { id: 'neighbors', when: s => s.quarter > 0 && s.trust >= 60, choices: [
    { id: 'groupday', effect: { cost: 500, demand: 0.08, awareness: 6, trust: 1 } },
    { id: 'thanks', effect: { demand: 0.02 } }] },
  { id: 'rival', when: s => seasonOf(s.quarter) === 3 || (seasonOf(s.quarter) === 1 && s.awareness < 25), choices: [
    { id: 'whyus', effect: { cost: 600, awareness: 4, trust: 2 } },
    { id: 'match', effect: { jobCost: 0.05 } },
    { id: 'ignore', effect: { organic: -0.1 } }] },
  { id: 'viral', when: s => s.quarter > 0 && s.trust >= 56, choices: [
    { id: 'ready', effect: { cost: 1500, demand: 0.12, slots: 220, awareness: 6 } },
    { id: 'share', effect: { demand: 0.12, awareness: 3 } }] },
  { id: 'cooler', when: s => s.quarter > 0, choices: [
    { id: 'repair', effect: { cost: 1500 } },
    { id: 'limp', effect: { jobCost: 0.05, trust: -2 } }] },
  { id: 'adprices', when: s => s.quarter > 0 && s.local < 45, choices: [
    { id: 'tune', effect: { cost: 350, searchCost: 0.06 } },
    { id: 'pay', effect: { searchCost: 0.3 } }] },
  // From the second year, the restaurant is known and has people to lose.
  { id: 'snow', when: s => later(s) && seasonOf(s.quarter) === 0, choices: [
    { id: 'soup', effect: { cost: 600, regular: 0.05, trust: 3 } },
    { id: 'close', effect: { regular: -0.04 } }] },
  { id: 'poached', when: s => s.team.crews > 0, choices: [
    { id: 'raise', effect: { cost: 1200, trust: 1 } },
    { id: 'goodbye', effect: { slots: -220, trust: -3 } }] },
  { id: 'lunches', when: s => later(s) && s.trust >= 55, choices: [
    { id: 'yes', effect: { cost: 300, regular: 0.08, jobCost: 0.012 } },
    { id: 'no', effect: { trust: 1 } }] },
  { id: 'critic', when: s => later(s) && s.trust >= 68, choices: [
    { id: 'invite', effect: { cost: 400, awareness: 10, trust: 1 } },
    { id: 'quiet', effect: { awareness: 5 } }] },
  { id: 'eggs', when: later, choices: [
    { id: 'menu', effect: { cost: 900 } },
    { id: 'absorb', effect: { jobCost: 0.035 } }] },
];

function playQuarter(state: State, plan: Plan, setup: Setup, event?: GameEvent): { next: State; report: Report } {
  const level = levels[setup.level], aim = plan.focus ?? state.focus, focus = FOCUS[aim as RestaurantFocus], turned = aim !== state.focus;
  const { effect, size, cost, team, hands, spend, gone, wages } = readPlan(RESTAURANT, state, plan, event);
  const at = seasonOf(state.quarter), manager = hands('office'), reach = 1 + hands('marketer') * 0.5, owns = (id: MoveId) => !canBuy(state, id) || size(id) > 0;
  /** A patio is worth most in summer and nothing in January. */
  const outside = owns('patio') ? [0, 0.7, 1, 0.5][at] : 0;
  const season = DEMAND[at] * (1 + (effect.demand ?? 0)) * (1 + outside * 0.05);

  const website = size('website') ? Math.max(state.website, 82) : state.website, webPull = 0.6 + website / 112;
  const trust = clamp(state.trust + (effect.trust ?? 0) - gone * 3, 5, 98);
  const awareness = clamp(state.awareness + (size('patio') ? 8 : 0) + [0, 4, 8][size('social')] + [0, 3, 6][size('mail')] + (effect.awareness ?? 0) - (turned ? 6 : 0) + hands('marketer') * 3, 0, 100);
  const organic = clamp(state.organic * (1 + (effect.organic ?? 0)) * (turned ? 0.88 : 1), 0.3, 2);

  // 1. New people look for somewhere to eat.
  const known = 1 + (awareness - 18) * 0.011, word = 1 + (trust - 54) * 0.007;
  const ceiling = 420 * season, clickCost = sources.searchCostPerLead.value * (1 + (effect.searchCost ?? 0));
  const calls = {
    organic: PLACE.lookers * season * organic * known * word * (0.65 + webPull * 0.35) * focus.lookers,
    // Someone who books a party searches for it, so the same ads find proportionally more of them.
    search: ceiling * (1 - Math.exp(-cost('search') / (clickCost * ceiling))) * webPull * (aim === 'parties' ? 0.75 : 0.9 + focus.lookers * 0.1) * reach,
    local: state.local * 7.5 * season * webPull * focus.lookers,
    mail: [0, 190, 330][size('mail')] * season * known * Math.max(0.25, focus.lookers) * reach,
    social: [0, 45, 90][size('social')] * known * webPull * focus.lookers * reach,
    delivery: 0,
  };
  const looking = calls.organic + calls.search + calls.local + calls.mail + calls.social;

  // 2. They get through, or they don't, and some choose this place.
  const base = size('phones') ? 0.92 : level.answer, answer = Math.max(base, base + (0.95 - base) * manager * 0.5);
  const change = PRICE[plan.price], priceFeel = Math.exp(-change * (8.6 - trust * 0.06)), steady = priceFeel ** 0.55;
  const book = clamp((0.46 + focus.book + manager * 0.03 + (trust - 54) * 0.0026 * focus.trustWeight) * priceFeel, 0.1, 0.85);
  const through = looking * answer, wanted = through * book;
  const couponShare = calls.mail / Math.max(1, looking);

  // 3. Regulars. Notes and specials bring them in on the slow nights.
  const visits = state.customers * PLACE.visits * DEMAND[at] * steady * (1 + (effect.regular ?? 0) + manager * 0.03 + outside * 0.03);
  const special = size('special') ? (aim === 'neighbors' ? 0.2 : 0.14) : 0;
  const reminderJobs = size('reminders') ? state.customers * 0.075 * (state.remindedLast ? 0.65 : 1) * steady : 0;
  const orders = size('delivery') ? 270 * DEMAND[at] * known * word * steady : 0;
  // Some people who would have come in order from the couch instead.
  const moved = orders ? visits * 0.045 : 0;

  // 4. Two very different kinds of night. Regulars get their table first.
  const slots = effect.slots ?? 0, crews = hands('crews'), turns = 1 + manager * 0.03;
  const weekendRoom = (PLACE.weekendRoom + outside * 210 + (size('crew') ? 290 : 0) + crews * 290 + slots * 0.5) * turns - orders * 0.4 * 0.45;
  const weekRoom = (PLACE.weekRoom + outside * 260 + crews * 330 + slots * 0.5) * turns - orders * 0.6 * 0.45;
  const oldWeekend = (visits - moved) * PLACE.regularWeekend, oldWeek = (visits - moved) * (1 - PLACE.regularWeekend) * (1 + special) + reminderJobs;
  const newWeekend = wanted * focus.weekend * focus.tables, newWeek = wanted * (1 - focus.weekend) * focus.tables * (1 + special * 0.8);
  const over = Math.max(0, oldWeekend + newWeekend - weekendRoom);
  // People who can see open tables pick another night. People who can't, eat somewhere else.
  const shifted = over * (size('phones') ? 0.42 : 0.14);
  const weekendServed = Math.min(oldWeekend + newWeekend, weekendRoom), oldAtWeekend = Math.min(oldWeekend, weekendRoom), newAtWeekend = weekendServed - oldAtWeekend;
  const weekWanted = oldWeek + newWeek + shifted, weekServed = Math.min(weekWanted, weekRoom), oldAtWeek = Math.min(oldWeek, weekRoom);
  const shiftedIn = Math.min(shifted, weekRoom - oldAtWeek), newAtWeek = weekServed - oldAtWeek;
  const turnedAway = (over - shifted + weekWanted - weekServed) / focus.tables;

  // 5. Money.
  const regularJobs = oldAtWeekend + oldAtWeek, dined = (newAtWeekend + newAtWeek) / focus.tables, check = focus.check * (1 - couponShare * 0.22);
  const specialTables = special ? (oldAtWeek * 0.3 + newAtWeek / focus.tables * 0.3) : 0;
  const revenue = (regularJobs * PLACE.regularCheck * (1 - [0, 0.006, 0.012][size('mail')]) + dined * check + orders * 38 - specialTables * 7) * (1 + change);
  const extra = 1 + (effect.jobCost ?? 0);
  const jobCosts = (regularJobs * PLACE.regularCheck * PLACE.regularCost + dined * focus.check * focus.cost + orders * 38 * 0.5) * extra + orders * 38 * APP_SHARE * (1 + change);
  // On a slow week the owner closes early, and when it stays slow, closes on Mondays too. A quiet room costs less to run.
  const served = weekServed + weekendServed, overhead = PLACE.overhead - Math.max(0, 2100 - served) * 9 - Math.max(0, 1900 - served) * 14;
  const profit = revenue - jobCosts - overhead - wages - spend;

  const newJobs = dined + orders;
  const report: Report = { quarter: state.quarter, spend, calls: { ...calls, delivery: orders }, callsTotal: looking + orders, answered: through + orders, booked: wanted + orders,
    regularJobs, reminderJobs: Math.min(reminderJobs, regularJobs), newJobs, turnedAway, revenue, jobCosts, overhead, wages, profit,
    slotsUsed: served, slots: weekRoom + weekendRoom, trust, customers: state.customers, awareness,
    nights: { week: { used: weekServed, room: weekRoom }, weekend: { used: weekendServed, room: weekendRoom }, moved: shiftedIn, delivered: orders } };

  // 6. What carries into the next quarter.
  const yearProfit = state.yearProfit + profit, newYear = at === 3, grown = later(state), floor = owns('patio') ? 21 : 14;
  const allowance = newYear ? nextAllowance(RESTAURANT, setup.level, yearProfit) : state.allowance;
  const site = grown && website > 60 ? website - 1.6 : website;
  // First-timers come back if the place is good. People who came for a coupon mostly wait for the next one.
  const stay = focus.stay * (0.45 + trust / 105) * (1 - couponShare * 0.6);
  const next: State = {
    trade: 'restaurant', owned: (['patio', 'website'] as const).filter(id => owns(id) && (id === 'patio' || site > 71)),
    quarter: state.quarter + 1,
    // What is left at the end of a year is the owner's to keep, and the new year brings its own money.
    budget: newYear ? allowance : state.budget - spend + allowance,
    customers: state.customers * (1 - PLACE.attrition * (size('reminders') ? 0.85 : 1) * (1.3 - trust / 180)) + dined * stay + orders * 0.03,
    // A room that can't cope with its guests pays for it in reviews.
    trust: clamp(trust + (size('reviews') ? (92 - trust) * 0.2 : -1) + manager * 1.2 + (plan.price === 'higher' ? -2.5 : 0) - Math.min(8, turnedAway * focus.tables * 0.012), 5, 98),
    website: site, awareness: floor + (awareness - floor) * 0.82,
    local: clamp(state.local * 0.86 + (size('local') ? 26 + hands('marketer') * 5 : 0), 0, 100),
    organic: organic * (grown ? Math.sqrt(level.erosion) : level.erosion),
    remindedLast: size('reminders') > 0, lastTurnedAway: turnedAway * focus.tables, team, focus: aim, allowance, yearProfit: newYear ? 0 : yearProfit,
  };
  return { next, report };
}

export const RESTAURANT: Trade = { id: 'restaurant', sources, demand: DEMAND, levels, focus: ['neighbors', 'nights', 'parties'], moves, staff, events, playQuarter,
  customers: PLACE.regulars, reinvest: 0.12, budgetCap: 20000, healthy: [1150, 2000, 250] };
