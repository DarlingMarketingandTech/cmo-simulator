import { STAFF_IDS, TRADES, budgetUsed, canBuy, emptyPlan, eventFor, movesOf, playYear, recentNews, seasonOf, type FocusId, type LevelId, type Plan, type Setup, type Year } from '../model';
import { explainQuarter, quietYear, runByStaff, scoreYear } from '../score';

const { events: EVENTS, moves: MOVES, staff: STAFF } = TRADES.home, MOVE_IDS = movesOf(TRADES.home);

/* What longer runs promise: good marketing keeps paying, hiring pays when there is work for people to do and costs
 * money when there isn't, and changing direction has a price and can be worth it. */
const LEVELS: LevelId[] = ['easy', 'normal', 'hard'], FOCUSES: FocusId[] = ['urgent', 'projects', 'upkeep'];
const every = (check: (setup: Setup) => void) => { for (const level of LEVELS) for (const focus of FOCUSES) check({ level, focus, seed: 8 }); };
const random = (seed: number) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Plays wished-for plans, dropping what isn't on offer or can't be paid for. */
function play(setup: Setup, wishes: Plan[]): { year: Year; plans: Plan[] } {
  const plans: Plan[] = [];
  wishes.forEach((wish, quarter) => {
    const so = playYear(setup, plans), state = so.end, event = eventFor(state, setup, recentNews(so.events));
    const plan: Plan = { price: wish.price, moves: { ...wish.moves } };
    if (quarter > 3 && wish.team) plan.team = { ...wish.team };
    if (quarter && seasonOf(quarter) === 0 && wish.focus) plan.focus = wish.focus;
    for (const id of MOVE_IDS) if (!canBuy(state, id)) delete plan.moves[id];
    if (event) plan.event = event.choices.some(choice => choice.id === wish.event) ? wish.event : event.choices.at(-1)!.id;
    for (const id of STAFF_IDS) if (plan.team && budgetUsed(state, plan, event) > state.budget) delete plan.team[id];
    for (const id of [...MOVE_IDS].reverse()) if (budgetUsed(state, plan, event) > state.budget) delete plan.moves[id];
    plans.push(plan);
  });
  return { year: playYear(setup, plans), plans };
}
const seasons: Plan['moves'][] = [{ phones: 1, website: 1, reviews: 1, reminders: 1, local: 1 }, { phones: 1, reviews: 1, search: 2, local: 1, trucks: 1 }, { phones: 1, reviews: 1, reminders: 1, local: 1, crew: 1 }, { phones: 1, reviews: 1, reminders: 1, search: 2, local: 1 }];
const run = (years: number, team?: (quarter: number) => Plan['team'], change?: (quarter: number) => Partial<Plan>): Plan[] => Array.from({ length: years * 4 }, (_, q) => ({ moves: seasons[q % 4], price: 'same', team: team?.(q), ...change?.(q) }));
const madeIn = (year: Year, n: number) => year.reports.slice(n * 4, n * 4 + 4).reduce((sum, report) => sum + report.profit, 0);

test('good marketing pulls further ahead of no marketing every year', () => every(setup => {
  const { year } = play(setup, run(4)), quiet = quietYear(setup, 16);
  for (const n of [1, 2, 3]) expect(madeIn(year, n) - madeIn(quiet, n)).toBeGreaterThan(madeIn(year, n - 1) - madeIn(quiet, n - 1) - 6000);
  expect(year.profit).toBeGreaterThan(quiet.profit + 200000);
  expect(madeIn(quiet, 3)).toBeLessThan(madeIn(quiet, 0) * 0.6);
}));
test('a crew pays when there is more work than people, and not when there is nothing for it to do', () => {
  const busy: Setup = { level: 'easy', focus: 'urgent', seed: 8 };
  expect(play(busy, run(4, () => ({ crews: 1 }))).year.profit).toBeGreaterThan(play(busy, run(4)).year.profit + 40000);
  every(setup => {
    const idle = (team?: Plan['team']) => play(setup, Array.from({ length: 16 }, () => ({ ...emptyPlan(), team }))).year.profit;
    expect(idle({ crews: 1 })).toBeLessThan(idle() - 50000);
    // Hiring everyone at once loses to hiring as many crews as the work needs, whichever number that is.
    const sized = [0, 1, 2, 3].map(crews => play(setup, run(4, q => ({ crews, ...(q > 7 ? { office: 1 } : {}) }))).year.profit);
    expect(play(setup, run(4, () => ({ crews: 3, office: 1, marketer: 1 }))).year.profit).toBeLessThan(Math.max(...sized) - 10000);
  });
});
test('letting an idle crew go beats keeping it, and hiring for one busy season costs more than bringing help in', () => {
  const setup: Setup = { level: 'normal', focus: 'projects', seed: 8 };
  const crew = (until: number) => play(setup, Array.from({ length: 12 }, (_, q) => ({ ...emptyPlan(), team: { crews: q >= 4 && q < until ? 1 : 0 } }))).year.profit;
  expect(crew(6)).toBeGreaterThan(crew(12) + 10000);
  expect(STAFF.crews.hire + STAFF.crews.wage * 1.5).toBeGreaterThan(MOVES.crew!.costs[1]);
});
test('every kind of hire can earn its wage, and letting people go costs goodwill', () => {
  // Bigger projects and plenty of marketing: enough calls to answer, enough ads to look after, enough crews to do the work.
  const setup: Setup = { level: 'easy', focus: 'projects', seed: 8 };
  const { plans, year } = play(setup, run(4, q => ({ crews: q < 7 ? 1 : q < 10 ? 2 : 3, ...(q > 6 ? { office: 1 } : {}), ...(q > 8 ? { marketer: 1 } : {}) }), q => q > 6 ? { moves: { ...seasons[q % 4], phones: 0, search: 3, mail: 2, social: 1 } } : {}));
  for (const { gain, id } of runByStaff(setup, plans)) expect([id, gain > 5000]).toEqual([id, true]);
  const before = plans.slice(0, 13), next = { ...plans[13], team: { crews: 0 } };
  expect(playYear(setup, [...before, next]).reports[13].trust).toBeLessThan(year.reports[13].trust - 4);
});
test('changing customers costs calls at first', () => every(setup => {
  if (setup.focus === 'urgent') return;
  const { plans } = play(setup, run(2)), first = plans.slice(0, 4);
  const stay = playYear(setup, [...first, { ...plans[4], focus: setup.focus }]).reports[4], [other] = FOCUSES.filter(id => id !== setup.focus);
  const moved = playYear(setup, [...first, { ...plans[4], focus: other }]);
  expect(moved.reports[4].awareness).toBeLessThan(stay.awareness);
  expect(moved.end.focus).toBe(other);
}));
test('a good year brings a bigger budget than a bad one, and leftovers do not carry over', () => every(setup => {
  const good = play(setup, run(1)).year.end, quiet = quietYear(setup).end;
  expect(good.allowance).toBeGreaterThan(quiet.allowance);
  expect(quiet.budget).toBe(quiet.allowance);
}));
test('a website goes out of date and can be fixed again', () => {
  const { states } = play({ level: 'normal', focus: 'urgent', seed: 8 }, run(4)).year;
  expect(canBuy(states[8], 'website')).toBe(false);
  expect(states.some((state, quarter) => quarter > 8 && canBuy(state, 'website'))).toBe(true);
});
test('hiring waits for the second year, and only what is on offer is accepted', () => {
  const setup: Setup = { level: 'easy', focus: 'urgent', seed: 8 }, { plans } = play(setup, run(1)), four = playYear(setup, plans);
  const event = eventFor(four.end, setup, recentNews(four.events)), base: Plan = { ...emptyPlan(), event: event?.choices.at(-1)?.id };
  expect(() => playYear(setup, [{ ...emptyPlan(), team: { crews: 1 } }])).toThrow('hire');
  expect(() => playYear(setup, [{ ...emptyPlan(), focus: 'projects' }])).toThrow('change');
  expect(() => playYear(setup, [...plans, { ...base, team: { crews: 4 } }])).toThrow('hire');
  expect(() => playYear(setup, [...plans, { ...base, team: { crews: 3 } }])).toThrow('budget');
  expect(playYear(setup, [...plans, { ...base, team: { crews: 1 } }]).end.team.crews).toBe(1);
  expect(playYear(setup, Array.from({ length: 20 }, () => emptyPlan()), false).reports).toHaveLength(16);
});
test('news stays away for more than a year, the money adds up, and no random run beats the marks', () => {
  const next = random(21), seen = new Set<string>();
  every(base => { for (let n = 0; n < 60; n++) {
    const setup = { ...base, seed: n }, years = 2 + n % 3;
    const { year, plans } = play(setup, Array.from({ length: years * 4 }, () => ({
      moves: Object.fromEntries(MOVE_IDS.filter(() => next() < 0.5).map(id => [id, Math.floor(next() * MOVES[id]!.costs.length)])), price: next() < 0.6 ? 'same' : 'higher',
      team: Object.fromEntries(STAFF_IDS.filter(() => next() < 0.3).map(id => [id, Math.floor(next() * (STAFF[id].most + 1))])), focus: next() < 0.3 ? FOCUSES[Math.floor(next() * 3)] : undefined })));
    year.events.forEach((event, quarter) => { if (event) { seen.add(event.id); expect(recentNews(year.events.slice(0, quarter))).not.toContain(event.id); } });
    for (const report of year.reports) { expect(report.profit).toBeCloseTo(report.revenue - report.jobCosts - report.overhead - report.wages - report.spend, 5); expect(report.slotsUsed).toBeLessThanOrEqual(report.slots + 0.001); }
    for (const state of year.states) expect(state.budget).toBeGreaterThanOrEqual(0);
    const { total, profitPoints } = scoreYear(setup, year); expect(total).toBeLessThanOrEqual(1000); expect(profitPoints).toBeLessThan(700);
    const at = year.reports.length - 2, { best } = explainQuarter(setup, year, plans, at);
    if (best?.kind === 'hire') { const plan = plans[at]; expect(budgetUsed(year.states[at], { ...plan, team: { ...plan.team, [best.staff!]: (plan.team?.[best.staff!] ?? year.states[at].team[best.staff!]) + 1 } }, year.events[at])).toBeLessThanOrEqual(year.states[at].budget); }
  } });
  expect([...seen].sort()).toEqual(EVENTS.map(event => event.id).sort());
});
test('sensible four-year runs earn a good score and doing nothing earns almost none', () => every(setup => {
  expect(scoreYear(setup, play(setup, run(4, q => ({ crews: q > 5 ? 1 : 0 }))).year).total).toBeGreaterThan(420);
  expect(scoreYear(setup, quietYear(setup, 16)).total).toBeLessThan(80);
}));
