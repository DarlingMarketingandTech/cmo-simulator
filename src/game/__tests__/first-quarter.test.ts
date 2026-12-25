import { FIRST_SEED, TRADES, emptyPlan, moveCost, playQuarter, start, type Plan, type Setup } from '../model';

/* The walkthrough promises these things out loud, so the model has to keep them true. */
const setup: Setup = { level: 'easy', focus: 'urgent', seed: FIRST_SEED };
const winter = (moves: Plan['moves']) => playQuarter(start(setup), { ...emptyPlan(), moves }, setup).report;

describe('the first quarter walkthrough', () => {
  const quiet = winter({});
  it('loses about one call in four before anything is chosen', () => { const missed = 1 - quiet.answered / quiet.callsTotal; expect(missed).toBeGreaterThan(0.2); expect(missed).toBeLessThan(0.3); });
  it('almost stops the missed calls once the answering service is hired', () => { const { answered, callsTotal } = winter({ phones: 1 }); expect(answered / callsTotal).toBeGreaterThan(0.9); });
  it('pays more with each step it suggests, inside the budget', () => {
    const steps = [{}, { phones: 1 }, { phones: 1, search: 1 }, { phones: 1, search: 1, reminders: 1 }].map(moves => winter(moves).profit);
    steps.slice(1).forEach((profit, i) => expect(profit).toBeGreaterThan(steps[i]));
    expect(moveCost(TRADES.home, 'phones', 1) + moveCost(TRADES.home, 'search', 1) + moveCost(TRADES.home, 'reminders', 1)).toBeLessThan(start(setup).budget);
  });
  it('gets less from each extra dollar of search ads', () => { const [none, small, , large] = [0, 1, 2, 3].map(search => winter({ phones: 1, search }).newJobs); expect((small - none) / 1500).toBeGreaterThan((large - small) / 4500); });
});
