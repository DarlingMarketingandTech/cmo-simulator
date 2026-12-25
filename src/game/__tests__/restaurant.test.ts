import { FIRST_SEED, STAFF_IDS, TRADES, budgetUsed, canBuy, emptyPlan, eventFor, movesOf, playQuarter, playYear, recentNews, seasonOf, start, type FocusId, type LevelId, type Plan, type Setup, type Year } from '../model';
import { BEST, explainQuarter, quietYear, runByStaff, scoreYear, yearByMove } from '../score';
import { COPY } from '../copy';

/* What the restaurant has to teach, checked by playing it: weekends fill themselves and weeknights don't, a first visit
 * earns little until people come back, and easy sales are not the same as profit. */
const trade = TRADES.restaurant, IDS = movesOf(trade), LEVELS: LevelId[] = ['easy', 'normal', 'hard'], FOCUSES = trade.focus;
const at = (level: LevelId, focus: FocusId, seed = 8): Setup => ({ trade: 'restaurant', level, focus, seed });
const every = (check: (setup: Setup) => void) => { for (const level of LEVELS) for (const focus of FOCUSES) check(at(level, focus)); };
const random = (seed: number) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Plays wished-for plans, dropping what isn't on offer or can't be paid for. */
function play(setup: Setup, wishes: Plan[]): { year: Year; plans: Plan[] } {
  const plans: Plan[] = [];
  wishes.forEach((wish, quarter) => {
    const so = playYear(setup, plans), state = so.end, event = eventFor(state, setup, recentNews(so.events));
    const plan: Plan = { price: wish.price, moves: { ...wish.moves } };
    if (quarter > 3 && wish.team) plan.team = { ...wish.team };
    if (quarter && seasonOf(quarter) === 0 && wish.focus) plan.focus = wish.focus;
    for (const id of IDS) if (!canBuy(state, id)) delete plan.moves[id];
    if (event) plan.event = event.choices.some(choice => choice.id === wish.event) ? wish.event : event.choices.at(-1)!.id;
    for (const id of STAFF_IDS) if (plan.team && budgetUsed(state, plan, event) > state.budget) delete plan.team[id];
    for (const id of [...IDS].reverse()) if (budgetUsed(state, plan, event) > state.budget) delete plan.moves[id];
    plans.push(plan);
  });
  return { year: playYear(setup, plans), plans };
}
const plan = (moves: Plan['moves'], more: Partial<Plan> = {}): Plan => ({ moves, price: 'same', ...more });
const run = (item: Plan, quarters = 4) => Array.from({ length: quarters }, () => item);
const good: Plan['moves'] = { phones: 1, website: 1, reviews: 1, reminders: 1, local: 1, special: 1 };
/** What adding one thing to every season of the year is worth. */
const adds = (setup: Setup, base: Plan['moves'], extra: Plan['moves']) => play(setup, run(plan({ ...base, ...extra }))).year.profit - play(setup, run(plan(base))).year.profit;

test('sensible marketing beats no marketing, in one year and in four, and doing nothing earns almost no points', () => every(setup => {
  const year = play(setup, run(plan(good))).year, quiet = quietYear(setup);
  expect(year.profit).toBeGreaterThan(quiet.profit + 25000);
  expect(scoreYear(setup, year).total).toBeGreaterThan(300);
  expect(quiet.end.customers).toBeLessThan(trade.customers * 1.2); expect(quiet.end.trust).toBeLessThan(quiet.states[0].trust);
  const long = play(setup, Array.from({ length: 16 }, (_, q) => plan({ ...good, social: 1 }, { team: { crews: q > 7 ? 1 : 0 } }))).year;
  expect(long.profit).toBeGreaterThan(quietYear(setup, 16).profit + 200000);
  expect(scoreYear(setup, long).total).toBeGreaterThan(340);
  expect(scoreYear(setup, quietYear(setup, 16)).total).toBeLessThan(80);
}));
test('margins are thin: without marketing the middle level keeps a few cents of each dollar, like the published figure', () => {
  const margins = FOCUSES.map(focus => { const year = quietYear(at('normal', focus)); return year.profit / year.reports.reduce((sum, report) => sum + report.revenue, 0); });
  expect(margins.reduce((sum, value) => sum + value, 0) / 3).toBeGreaterThan(0.015); expect(margins.reduce((sum, value) => sum + value, 0) / 3).toBeLessThan(0.045);
});
test('weekends are nearly full before any marketing, and weeknights are not', () => every(setup => {
  for (const { nights } of quietYear(setup).reports) {
    expect(nights!.weekend.used / nights!.weekend.room).toBeGreaterThan(0.65);
    expect(nights!.week.used / nights!.week.room).toBeLessThan(nights!.weekend.used / nights!.weekend.room - 0.15);
  }
}));
test('online booking moves people from a full Saturday to an open weeknight', () => {
  const setup = at('easy', 'nights'), busy = { ...good, social: 2 } as const;
  const [without, withIt] = [{ ...busy, phones: 0 }, busy].map(moves => play(setup, run(plan(moves))).year.reports.reduce((sum, report) => sum + report.nights!.moved, 0));
  expect(withIt).toBeGreaterThan(without * 2);
});
test('the weeknight special pays when weeknights are empty', () => { for (const level of LEVELS) expect(adds(at(level, 'neighbors'), {}, { special: 1 })).toBeGreaterThan(5000); });
test('extra weekend staff pays when people are being turned away, and not otherwise', () => {
  expect(adds(at('easy', 'nights'), good, { crew: 1 })).toBeGreaterThan(3000);
  every(setup => expect(adds(setup, {}, { crew: 1 })).toBeLessThan(-5000));
});
test('the same search ads lose money on single dinners and make money on parties', () => {
  expect(adds(at('normal', 'nights'), {}, { search: 1 })).toBeLessThan(0);
  expect(adds(at('normal', 'parties'), good, { search: 1 })).toBeGreaterThan(2000);
  every(setup => expect(adds(setup, {}, { search: 3 })).toBeLessThan(adds(setup, {}, { reviews: 1 })));
});
test('delivery apps bring a lot of sales and very little profit', () => every(setup => {
  const base = play(setup, run(plan({}))).year, year = play(setup, run(plan({ delivery: 1 }))).year, sales = (item: Year) => item.reports.reduce((sum, report) => sum + report.revenue, 0);
  expect(sales(year) - sales(base)).toBeGreaterThan(15000);
  expect((year.profit - base.profit) / (sales(year) - sales(base))).toBeLessThan(0.2);
}));
test('coupons bring crowds, and asking for reviews is worth more', () => every(setup => {
  const mail = play(setup, run(plan({ mail: 2 }))).year, base = play(setup, run(plan({}))).year;
  expect(mail.reports[0].newJobs).toBeGreaterThan(base.reports[0].newJobs * 1.08);
  expect(adds(setup, {}, { mail: 2 })).toBeLessThan(adds(setup, {}, { reviews: 1 }));
}));
test('cutting prices to fill the room loses money', () => every(setup => expect(play(setup, run(plan(good, { price: 'lower' }))).year.profit).toBeLessThan(play(setup, run(plan(good))).year.profit + 1000)));
test('cooks and servers pay when the room is full, and cost money when it isn’t', () => {
  const setup = at('easy', 'nights'), full = { ...good, social: 2 } as const, team = (crews: number) => (_: unknown, q: number) => plan(full, { team: { crews: q > 4 ? crews : 0 } });
  expect(play(setup, Array.from({ length: 16 }, team(1))).year.profit).toBeGreaterThan(play(setup, Array.from({ length: 16 }, team(0))).year.profit + 10000);
  every(base => expect(play(base, run(plan({}, { team: { crews: 1 } }), 16)).year.profit).toBeLessThan(play(base, run(plan({}), 16)).year.profit - 50000));
  const { plans } = play(setup, Array.from({ length: 16 }, team(1))); expect(runByStaff(setup, plans)[0]).toMatchObject({ id: 'crews' });
});
test('the money adds up, nobody seats more tables than there are, and no random run beats the marks', () => {
  const next = random(5), seen = new Set<string>();
  every(base => { for (let n = 0; n < 80; n++) {
    const setup = { ...base, seed: n }, years = 1 + n % 4;
    const { year, plans } = play(setup, Array.from({ length: years * 4 }, () => plan(
      Object.fromEntries(IDS.filter(() => next() < 0.45).map(id => [id, Math.floor(next() * trade.moves[id]!.costs.length)])),
      { price: next() < 0.6 ? 'same' : 'higher', focus: next() < 0.3 ? FOCUSES[Math.floor(next() * 3)] : undefined, team: Object.fromEntries(STAFF_IDS.filter(() => next() < 0.3).map(id => [id, Math.floor(next() * (trade.staff[id].most + 1))])) })));
    year.events.forEach(event => event && seen.add(event.id));
    for (const report of year.reports) {
      expect(report.profit).toBeCloseTo(report.revenue - report.jobCosts - report.overhead - report.wages - report.spend, 5);
      const { week, weekend } = report.nights!; for (const night of [week, weekend]) { expect(night.used).toBeLessThanOrEqual(night.room + 0.001); expect(night.used).toBeGreaterThan(0); }
      expect(report.answered).toBeLessThanOrEqual(report.callsTotal); expect(report.booked).toBeLessThanOrEqual(report.answered); expect(report.turnedAway).toBeGreaterThanOrEqual(0);
    }
    const { total, profitPoints } = scoreYear(setup, year); expect(total).toBeGreaterThanOrEqual(0); expect(total).toBeLessThanOrEqual(1000); expect(profitPoints).toBeLessThan(700);
    explainQuarter(setup, year, plans, year.reports.length - 1); yearByMove(setup, plans);
  } });
  expect([...seen].sort()).toEqual(trade.events.map(event => event.id).sort());
});
test('every choice, event, hire, level and kind of guest has words, and every event has a free answer', () => {
  const words = COPY.restaurant;
  expect(Object.keys(words.moves).sort()).toEqual([...IDS].sort());
  for (const id of IDS) expect(words.moves[id]!.sizes).toHaveLength(trade.moves[id]!.costs.length);
  expect(Object.keys(words.events).sort()).toEqual(trade.events.map(event => event.id).sort());
  for (const event of trade.events) { expect(event.choices.some(choice => !choice.effect.cost)).toBe(true); expect(Object.keys(words.events[event.id].choices).sort()).toEqual(event.choices.map(choice => choice.id).sort()); }
  for (const focus of FOCUSES) for (const level of LEVELS) { expect(words.focus[focus]).toBeDefined(); expect(BEST.restaurant[level][focus]).toBeGreaterThan(0); }
});
test('a restaurant can’t buy what only a home services company can, or the other way round', () => {
  expect(() => playYear(at('easy', 'neighbors'), [plan({ trucks: 1 })])).toThrow('offer');
  expect(() => playYear({ level: 'easy', focus: 'urgent', seed: 8 }, [plan({ patio: 1 })])).toThrow('offer');
});

/* The walkthrough promises these things out loud, so the model has to keep them true. */
describe('the first season walkthrough', () => {
  const setup = at('easy', 'neighbors', FIRST_SEED), winter = (moves: Plan['moves']) => playQuarter(start(setup), { ...emptyPlan(), moves }, setup).report, quiet = winter({});
  it('has about half its weeknight tables empty, and most of its weekend full', () => { const { week, weekend } = quiet.nights!; expect(week.used / week.room).toBeGreaterThan(0.45); expect(week.used / week.room).toBeLessThan(0.58); expect(weekend.used / weekend.room).toBeGreaterThan(0.75); });
  it('loses about one person in four who tries to book', () => { const lost = 1 - quiet.answered / quiet.callsTotal; expect(lost).toBeGreaterThan(0.2); expect(lost).toBeLessThan(0.3); });
  it('earns more with each step it suggests, inside the budget', () => {
    const steps: Plan['moves'][] = [{}, { special: 1 }, { special: 1, phones: 1 }, { special: 1, phones: 1, reminders: 1 }], profit = steps.map(moves => winter(moves).profit);
    profit.slice(1).forEach((value, i) => expect(value).toBeGreaterThan(profit[i]));
    expect(budgetUsed(start(setup), plan({ ...steps[3], website: 1, reviews: 1 }))).toBeLessThan(start(setup).budget);
  });
});
