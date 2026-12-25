import { FOCUS, LEVELS, MAX_YEARS, STAFF_IDS, playYear, seasonOf, stars, yearOf, type Plan, type Report, type Setup, type State } from '@/game/model';

/* Saving a run, and the plain sentences about how a season went. */
const KEY = 'marketing-game-v1';
export type Saved = { setup: Setup; plans: Plan[]; draft: Plan; view: 'plan' | 'review' | 'end' };

/** A saved run is only trusted if it still plays. */
export function load(): Saved | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null;
    if (!saved || !(saved.setup.level in LEVELS) || !(saved.setup.focus in FOCUS) || !['plan', 'review', 'end'].includes(saved.view)) return;
    if (typeof saved.draft?.moves !== 'object' || !saved.draft.price) return;
    const played = playYear(saved.setup, saved.plans).reports.length;
    if (saved.view === 'plan' ? played >= MAX_YEARS * 4 : saved.view === 'end' ? !played || seasonOf(played) : !played) return;
    // Nothing has been chosen yet, so there is nothing to come back to.
    if (saved.view === 'plan' && !played && !Object.values(saved.draft.moves).some(Boolean)) return;
    return saved;
  } catch { return undefined; }
}
export function save(saved: Saved) { try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* Private windows can refuse storage; the year still plays. */ } }

const whole = (value: number) => Math.round(value).toLocaleString('en-US');
const about = (value: number) => `$${(Math.round(value / 100) * 100).toLocaleString('en-US')}`;

/** The two plainest reasons a season went the way it did, biggest first. */
export function reasons(report: Report, state: State) {
  const perJob = (report.revenue - report.jobCosts) / Math.max(1, report.regularJobs + report.newJobs);
  const missed = (report.callsTotal - report.answered) * report.booked / Math.max(1, report.answered);
  return [
    { size: missed * perJob, text: `${whole(report.callsTotal - report.answered)} calls rang out. At the rate you win jobs, that’s about ${whole(missed)} jobs, or ${about(missed * perJob)}, that went to someone else.` },
    { size: report.turnedAway * perJob * 1.3, text: `Your crews were full, so ${whole(report.turnedAway)} jobs were turned away. Extra ads can’t help until you can do more work, and people who wait leave worse reviews.` },
    { size: report.reminderJobs * 290, text: `Reminders brought back ${whole(report.reminderJobs)} past customers. They already trust you, so they cost the least to win.` },
    { size: (report.slots - report.slotsUsed) * 60, text: `You had room for about ${whole(report.slots - report.slotsUsed)} more ${state.focus === 'projects' ? 'small jobs' : 'jobs'}. Your trucks and office cost the same either way, so filled days are where profit comes from.` },
  ].filter(item => item.size > 1200).sort((a, b) => b.size - a.size).slice(0, 2).map(item => item.text);
}

/** What the truck says as a season opens. It looks at what just happened before it says anything general. */
export function tipFor(state: State, last: Report | undefined, setup: Setup) {
  const missed = last && 1 - last.answered / Math.max(1, last.callsTotal);
  if (!last) return setup.level === 'hard' ? 'Money is tight and our rating is so-so. Start with the leaks: calls we miss and people we already know.' : 'A new year. Look at what happens after the phone rings before you pay for more calls.';
  const people = STAFF_IDS.reduce((sum, id) => sum + state.team[id], 0), room = last.slots - last.slotsUsed;
  if (state.quarter === 4) return 'We have an office now. People you hire there stay until you let them go, and they’re paid every season, busy or not.';
  if (last.turnedAway >= 1) return `We turned away ${whole(last.turnedAway)} jobs last season. Think about another crew before you buy more calls.`;
  if (state.team.crews && room > 60) return `The crews had room for ${whole(room)} more jobs last season. Bring in more work, or have fewer crews.`;
  if (missed! > 0.15) return `${whole(last.callsTotal - last.answered)} calls rang out last season. Those people wanted to hire us.`;
  if (yearOf(state.quarter) && seasonOf(state.quarter) === 0) return people ? 'A new year. We pay the same wages in the slow months, so think about what will keep everyone busy.' : 'A new year. More people know us now. Can we do the work if they all call?';
  if (seasonOf(state.quarter) === 1) return 'Work picks up now. Reviews and local search you start this season pay off by summer.';
  if (seasonOf(state.quarter) === 2) return stars(state.trust) < 4 ? 'The busiest months are here, and people are comparing ratings. Ours could be better.' : 'The busiest months of the year are here. Make sure we can handle the calls we pay for.';
  return state.remindedLast ? 'Things slow down in fall. We wrote to past customers last season, so another reminder will do a little less.' : 'Things slow down in fall. Past customers are the ones who carry us through.';
}
