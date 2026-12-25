import { TRADES, budgetUsed, canBuy, emptyPlan, eventFor, movesOf, playYear, type FocusId, type LevelId, type MoveId, type Plan, type Setup, type Year } from '../model';
import { BEST, explainQuarter, quietYear, scoreYear, yearByMove } from '../score';
import { COPY } from '../copy';

const { events: EVENTS, moves: MOVES } = TRADES.home, MOVE_IDS = movesOf(TRADES.home), EVENT_COPY = COPY.home.events, BEST_HOME = BEST.home;

/* The promise of the game, checked by playing thousands of years: sensible marketing pays, careless
 * marketing loses, spending the most is not a strategy, and doing nothing slowly shrinks the company. */
const LEVELS: LevelId[] = ['easy', 'normal', 'hard'], FOCUSES: FocusId[] = ['urgent', 'projects', 'upkeep'];
const every = (check: (setup: Setup) => void) => { for (const level of LEVELS) for (const focus of FOCUSES) check({ level, focus, seed: 7 }); };
const random = (seed: number) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Plays wished-for plans, dropping what the budget can't cover and answering events the free way unless told otherwise. */
function play(setup: Setup, wishes: Plan[]): { year: Year; plans: Plan[] } {
  const plans: Plan[] = [];
  for (let quarter = 0; quarter < 4; quarter++) {
    const so = playYear(setup, plans), state = so.end;
    const event = eventFor(state, setup, so.events.flatMap(item => item ? [item.id] : []));
    const plan: Plan = { ...wishes[quarter], moves: { ...wishes[quarter].moves } };
    for (const id of MOVE_IDS) if (!canBuy(state, id)) delete plan.moves[id];
    if (!event) delete plan.event;
    else if (!event.choices.some(choice => choice.id === plan.event)) plan.event = event.choices.at(-1)!.id;
    for (const id of [...MOVE_IDS].reverse()) if (budgetUsed(state, plan, event) > state.budget) delete plan.moves[id];
    plans.push(plan);
  }
  return { year: playYear(setup, plans), plans };
}
const plan = (moves: Plan['moves'], price: Plan['price'] = 'same'): Plan => ({ moves, price });
const same = (item: Plan) => [item, item, item, item];
const sensible = [plan({ phones: 1, website: 1, reviews: 1, reminders: 1, local: 1 }), plan({ phones: 1, reviews: 1, search: 2, local: 1, trucks: 1 }),
  plan({ phones: 1, reviews: 1, reminders: 1, local: 1, crew: 1 }), plan({ phones: 1, reviews: 1, reminders: 1, search: 2, local: 1 })];

test('sensible marketing beats no marketing by a clear margin, on every level and with every kind of customer', () => {
  every(setup => {
    const { year } = play(setup, sensible), quiet = quietYear(setup);
    expect(year.profit).toBeGreaterThan(quiet.profit + 10000);
    expect(scoreYear(setup, year).total).toBeGreaterThan(300);
  });
});
test('buying big ads while calls go unanswered, or cutting prices to win work, loses to sensible marketing and scores low', () => {
  every(setup => {
    const good = play(setup, sensible).year.profit;
    for (const careless of [same(plan({ search: 3 })), same(plan({ search: 2 }, 'lower')), same(plan({ mail: 2, social: 2, search: 1 }))]) {
      const { year } = play(setup, careless);
      expect(year.profit).toBeLessThan(good - 9000);
      expect(scoreYear(setup, year).total).toBeLessThan(400);
    }
  });
  const setup: Setup = { level: 'normal', focus: 'urgent', seed: 7 };
  expect(play(setup, same(plan({ search: 3 }))).year.profit).toBeLessThan(quietYear(setup).profit - 2000);
});
test('fixing the phones turns the same ads from a loss into a gain', () => {
  const setup: Setup = { level: 'hard', focus: 'urgent', seed: 7 };
  const worth = (moves: Plan['moves']) => play(setup, same(plan({ ...moves, search: 1 }))).year.profit - play(setup, same(plan(moves))).year.profit;
  expect(worth({})).toBeLessThan(0);
  expect(worth({ phones: 1, website: 1, reviews: 1 })).toBeGreaterThan(0);
});
test('doing nothing slowly shrinks the company', () => {
  every(setup => {
    const year = quietYear(setup);
    expect(year.end.customers).toBeLessThan(year.states[0].customers);
    expect(year.end.trust).toBeLessThan(year.states[0].trust);
    // Winter against fall, adjusted for the season: fewer jobs for the same demand.
    expect(year.reports[3].callsTotal / 0.85).toBeLessThan(year.reports[0].callsTotal / 0.95);
  });
});
test('spending the most is not a strategy, and the best mark is really the best', () => {
  const next = random(11);
  every(setup => {
    const years = Array.from({ length: 700 }, () => play(setup, Array.from({ length: 4 }, () => plan(
      Object.fromEntries(MOVE_IDS.filter(() => next() < 0.45).map(id => [id, Math.floor(next() * MOVES[id]!.costs.length)])) as Plan['moves'],
      next() < 0.7 ? 'same' : next() < 0.5 ? 'higher' : 'lower'))).year);
    const spent = (year: Year) => year.reports.reduce((sum, report) => sum + report.spend, 0);
    const bySpend = [...years].sort((a, b) => spent(b) - spent(a)), mean = (list: Year[]) => list.reduce((sum, year) => sum + year.profit, 0) / list.length;
    // The top tenth by spending averages below the good plan, and no random year beats the mark for 700 points.
    expect(mean(bySpend.slice(0, 70))).toBeLessThan(play(setup, sensible).year.profit);
    expect(Math.max(...years.map(year => year.profit))).toBeLessThan(BEST_HOME[setup.level][setup.focus]!);
    for (const year of years.slice(0, 100)) {
      const { total } = scoreYear(setup, year);
      expect(total).toBeGreaterThanOrEqual(0); expect(total).toBeLessThanOrEqual(1000);
    }
  });
});
test('a patient search gets close to the best mark but not past it', () => {
  const next = random(3), setup: Setup = { level: 'normal', focus: 'urgent', seed: 7 };
  let top = play(setup, sensible);
  for (let i = 0; i < 4000; i++) {
    const wishes = top.plans.map(item => ({ ...item, moves: { ...item.moves } })), quarter = Math.floor(next() * 4), id = MOVE_IDS[Math.floor(next() * MOVE_IDS.length)];
    if (next() < 0.75) wishes[quarter].moves[id] = Math.floor(next() * MOVES[id]!.costs.length);
    else if (next() < 0.5) wishes[quarter].price = (['lower', 'same', 'higher'] as const)[Math.floor(next() * 3)];
    else { const event = top.year.events[quarter]; if (event) wishes[quarter].event = event.choices[Math.floor(next() * event.choices.length)].id; }
    const tried = play(setup, wishes);
    if (tried.year.profit >= top.year.profit) top = tried;
  }
  expect(top.year.profit).toBeLessThanOrEqual(BEST_HOME.normal.urgent! * 1.02);
  expect(top.year.profit).toBeGreaterThan(BEST_HOME.normal.urgent! * 0.88);
});
test('events always leave a free answer, follow from the state, and never repeat in a year', () => {
  for (const event of EVENTS) {
    expect(event.choices.some(choice => !choice.effect.cost)).toBe(true);
    expect(Object.keys(EVENT_COPY[event.id].choices).sort()).toEqual(event.choices.map(choice => choice.id).sort());
  }
  for (let seed = 0; seed < 200; seed++) for (const level of LEVELS) {
    const { year } = play({ level, focus: 'urgent', seed }, sensible);
    const ids = year.events.flatMap(event => event ? [event.id] : []);
    expect(new Set(ids).size).toBe(ids.length);
    expect(year.events[0]).toBeUndefined();
    year.events.forEach((event, quarter) => { if (event?.id === 'heatwave') expect(quarter).toBe(2); if (event?.id === 'badreview') expect(year.states[quarter].trust).toBeLessThan(60); });
  }
});
test('the same choices always give the same year, and an impossible plan is refused', () => {
  const setup: Setup = { level: 'normal', focus: 'projects', seed: 42 }, { plans, year } = play(setup, sensible);
  expect(playYear(setup, plans)).toEqual(year);
  const bad = (first: Plan) => () => playYear(setup, [first]);
  expect(bad(plan({ search: 3, crew: 1 }))).toThrow('budget');
  expect(bad(plan({ search: 9 }))).toThrow('offer');
  expect(bad(plan({ yacht: 1 } as Plan['moves']))).toThrow('offer');
  expect(() => playYear(setup, [plans[0], { ...emptyPlan() }])).toThrow('answer');
});
test('the money adds up, and nobody does more jobs than the crews can handle', () => {
  every(setup => {
    for (const report of play(setup, sensible).year.reports) {
      expect(report.profit).toBeCloseTo(report.revenue - report.jobCosts - report.overhead - report.wages - report.spend, 5);
      expect(report.slotsUsed).toBeLessThanOrEqual(report.slots + 0.001);
      expect(report.answered).toBeLessThanOrEqual(report.callsTotal);
      expect(report.booked).toBeLessThanOrEqual(report.answered);
    }
  });
});
test('explanations are true: the suggested change really earns what it says', () => {
  const setup: Setup = { level: 'normal', focus: 'urgent', seed: 7 }, { plans, year } = play(setup, same(plan({ search: 3 })));
  const told = explainQuarter(setup, year, plans, 3);
  expect(told.moves.map(move => move.id)).toEqual(['search']);
  expect(told.best).toBeDefined();
  const changed: Plan = told.best!.kind === 'price' ? { ...plans[3], price: told.best!.price! } : { ...plans[3], moves: { ...plans[3].moves, [told.best!.id as MoveId]: told.best!.size } };
  expect(playYear(setup, [...plans.slice(0, 3), changed]).profit - year.profit).toBeCloseTo(told.best!.gain, 5);
  expect(yearByMove(setup, plans)[0]).toMatchObject({ id: 'search' });
});
