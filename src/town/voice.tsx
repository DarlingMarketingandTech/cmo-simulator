"use client";

import { createContext, useContext } from 'react';
import { COPY, type Copy } from '@/game/copy';
import { FIRST_SEED, STAFF_IDS, TRADES, seasonOf, stars, tradeOf, yearOf, type FocusId, type MoveId, type Report, type Setup, type StaffId, type State, type Trade, type TradeId } from '@/game/model';
import { Pot, Truck, type IconId } from './icons';
import type { Beat, PlaceId } from './town';

/* What each business's town and its guide say: the buildings, the walkthrough, the captions while a season runs, the tips
 * and the reasons afterwards. The names of choices and news are in src/game/copy.ts. */
export type Mood = 'calm' | 'glad' | 'worried';
export type Step = { say: (left: number) => React.ReactNode; mood?: Mood; place?: PlaceId; move?: MoveId; next?: string; demo?: true; start?: true };
type Reason = { /** Roughly how much money it moved, to put the biggest first. */ size: number; text: string };
export type Voice = {
  tourSetup: Setup; tour: Step[]; Face: (props: { mood?: Mood }) => React.ReactNode;
  place: Record<PlaceId, { name: string; line: string; icon: IconId; moves: (MoveId | 'price')[] }>;
  /** When the money comes back, in two words. */
  pays: Partial<Record<MoveId, string>>;
  /** Drawings for choices that mean something else here. */
  icons: Partial<Record<MoveId | StaffId, IconId>>; focusIcons: Partial<Record<FocusId, IconId>>;
  captions: Partial<Record<Beat['kind'], { text: string; mood: Mood }>>; opening: string[];
  counts: { jobs: string; rival: string; missed: string; full: string }; customers: string; price: string;
  /** Said at the end of a run in which there was more work than the business could do. */
  full: string; lasting: string;
  reasons: (report: Report, state: State) => Reason[]; tip: (state: State, last: Report | undefined, setup: Setup) => string;
};
const money = (value: number) => `$${Math.round(value).toLocaleString('en-US')}`;
const whole = (value: number) => Math.round(value).toLocaleString('en-US');
const about = (value: number) => `$${(Math.round(value / 100) * 100).toLocaleString('en-US')}`;

function homeReasons(report: Report, state: State): Reason[] {
  const perJob = (report.revenue - report.jobCosts) / Math.max(1, report.regularJobs + report.newJobs);
  const missed = (report.callsTotal - report.answered) * report.booked / Math.max(1, report.answered);
  return [
    { size: missed * perJob, text: `${whole(report.callsTotal - report.answered)} calls rang out. At the rate you win jobs, that’s about ${whole(missed)} jobs, or ${about(missed * perJob)}, that went to someone else.` },
    { size: report.turnedAway * perJob * 1.3, text: `Your crews were full, so ${whole(report.turnedAway)} jobs were turned away. Extra ads can’t help until you can do more work, and people who wait leave worse reviews.` },
    { size: report.reminderJobs * 290, text: `Reminders brought back ${whole(report.reminderJobs)} past customers. They already trust you, so they cost the least to win.` },
    { size: (report.slots - report.slotsUsed) * 60, text: `You had room for about ${whole(report.slots - report.slotsUsed)} more ${state.focus === 'projects' ? 'small jobs' : 'jobs'}. Your trucks and office cost the same either way, so filled days are where profit comes from.` },
  ];
}

function homeTip(state: State, last: Report | undefined, setup: Setup) {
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

const HOME: Voice = {
  tourSetup: { trade: 'home', level: 'easy', focus: 'urgent', seed: FIRST_SEED }, Face: Truck,
  place: {
  shop: { name: 'Your shop', line: 'Who answers, who shows up and what it costs.', icon: 'trucks', moves: ['phones', 'crew', 'trucks', 'price'] },
  ads: { name: 'Ad board', line: 'Reach people who don’t know you yet.', icon: 'search', moves: ['search', 'social'] },
  post: { name: 'Post office', line: 'Reach past customers and their neighbors.', icon: 'reminders', moves: ['reminders', 'mail'] },
  online: { name: 'Online', line: 'What people see when they look you up.', icon: 'local', moves: ['website', 'reviews', 'local'] },
  team: { name: 'Your office', line: 'People who stay. Wages come out of profit every season.', icon: 'office', moves: [] },
},
  pays: { phones: 'Pays now', website: 'Pays all year', reviews: 'Pays later', reminders: 'Pays now', search: 'Pays now', local: 'Pays later', mail: 'Pays now', social: 'Pays later', trucks: 'Pays all year', crew: 'If you’re full' },
  icons: {}, focusIcons: { urgent: 'phones', projects: 'crew', upkeep: 'reminders' },
  /* A step with a place or a move waits until the player has really done it. */
  tour: [
  { say: () => <>I’m your first truck. That yellow building is <b>your shop</b>, and everyone in these houses could be a customer.</>, next: 'Show me' },
  { say: () => <>It’s January and heaters are quitting. Hear the phones? About <b>one call in four</b> rings out, and that person calls somebody else.</>, mood: 'worried', next: 'Let’s fix that', demo: true },
  { say: () => <>Tap <b>your shop</b>.</>, place: 'shop' },
  { say: () => <>Hire the <b>answering service</b>. It picks up whenever we can’t.</>, move: 'phones' },
  { say: () => <>There’s the dish on our roof. Now almost every caller gets a person, so it’s safe to pay for <b>more calls</b>.</>, mood: 'glad', next: 'Get more calls' },
  { say: () => <>Tap the <b>ad board</b>.</>, place: 'ads' },
  { say: () => <>Start with a <b>small</b> search ad. Every extra dollar here buys a little less than the last one.</>, move: 'search' },
  { say: () => <>Good. The people who cost the least to win already know us. Try the <b>post office</b>.</>, place: 'post' },
  { say: () => <>Send past customers a <b>reminder</b>. It’s the cheapest thing on the list.</>, move: 'reminders' },
  { say: left => <>You have <b>{money(left)}</b> left. Look around and spend more, or keep it: what you don’t spend counts as profit. Run the winter when you’re ready.</>, start: true },
],
  captions: {
  start: { text: 'Here we go. Blue phones are new callers, hearts are regulars.', mood: 'calm' },
  job: { text: 'Job done. A lit window is a happy customer.', mood: 'glad' },
  missed: { text: 'That one rang out. Nobody was free to answer.', mood: 'worried' },
  rival: { text: 'They chose the purple trucks. Better reviews win more of these.', mood: 'worried' },
  full: { text: 'We’re full, so that job got away. More ads can’t fix this one.', mood: 'worried' },
},
  opening: ['A new year. Heaters are on and the phones are going.', 'Spring is moving. Watch who calls back.', 'Summer, the busiest months of the year.', 'Fall slows down. Regulars carry us now.'],
  counts: { jobs: 'Jobs done', rival: 'Chose someone else', missed: 'Rang out', full: 'Turned away' }, customers: 'Past customers', price: 'Lower wins more jobs and earns less on each one.',
  full: 'Your crews were full in', lasting: 'reviews, the website, local search and lettered trucks', reasons: homeReasons, tip: homeTip,
};

/* ---- The restaurant. Its guide is the soup pot on the roof. ---- */
function restaurantReasons(report: Report, state: State): Reason[] {
  const { week, weekend, moved, delivered } = report.nights!, empty = week.room - week.used;
  const perTable = (report.revenue - report.jobCosts) / Math.max(1, report.regularJobs + report.newJobs);
  const lost = (report.callsTotal - report.answered) * (report.booked - delivered) / Math.max(1, report.answered - delivered), app = delivered * 38 * 0.25;
  return [
    { size: lost * perTable, text: `${whole(report.callsTotal - report.answered)} people gave up before they could book. At the rate you win people over, that’s about ${whole(lost)} tables, or ${about(lost * perTable)} after food and staff.` },
    { size: report.turnedAway * perTable * 1.4, text: weekend.used / weekend.room > week.used / week.room + 0.02 ? `Fridays and Saturdays were full, so ${whole(report.turnedAway)} parties were turned away${week.used / week.room < 0.9 ? ' while weeknight tables sat empty' : ''}. More ads can’t help on a full night, and a long wait costs you stars.` : `You were full most nights and turned ${whole(report.turnedAway)} parties away. More ads can’t help until you can seat more people, or charge a little more.` },
    { size: empty * 5, text: `About ${whole(empty / 100) === '0' ? 'a few' : whole(Math.round(empty / 50) * 50)} weeknight tables sat empty. Rent and the kitchen cost the same either way, so those are the tables worth filling first.` },
    { size: report.reminderJobs * perTable, text: `Your notes brought regulars in for ${whole(report.reminderJobs)} extra weeknight tables. They already like you, so they cost the least to win.` },
    { size: moved * perTable, text: `When the weekend was full, ${whole(moved)} tables moved to a weeknight instead of going somewhere else.` },
    { size: app, text: `The delivery apps brought ${whole(delivered)} orders and kept about ${about(app)} of what people paid.` },
  ].filter(item => state.quarter >= 0 && item.size > 0);
}
function restaurantTip(state: State, last: Report | undefined, setup: Setup) {
  if (!last) return setup.level === 'hard' ? 'Money is tight and our rating is so-so. Start with the leaks: people who can’t reach us, and regulars we never write to.' : 'A new year. Saturdays look after themselves. Think about how to fill a Tuesday.';
  const people = STAFF_IDS.reduce((sum, id) => sum + state.team[id], 0), { week, weekend } = last.nights!, empty = week.room - week.used, lost = 1 - last.answered / Math.max(1, last.callsTotal);
  if (state.quarter === 4) return 'We have an office now. People you hire there stay until you let them go, and they’re paid every season, full room or not.';
  if (last.turnedAway >= 60) return week.used / week.room < 0.85 ? `We turned away ${whole(last.turnedAway)} parties last season, and weeknights still had room. Online booking shows people the open nights.` : `We were full and turned away ${whole(last.turnedAway)} parties. We need more hands, or prices that match how good we are.`;
  if (state.team.crews && week.used / week.room < 0.55) return `Weeknights had ${whole(empty)} empty tables last season. Bring in more people, or have fewer cooks and servers.`;
  if (lost > 0.15) return `${whole(last.callsTotal - last.answered)} people gave up before they could book last season. They already wanted to eat here.`;
  if (yearOf(state.quarter) && seasonOf(state.quarter) === 0) return people ? 'A new year. Wages are the same in quiet January, so think about what fills the room.' : 'A new year. More people know us now. Can we seat them if they all come on Saturday?';
  if (seasonOf(state.quarter) === 1) return 'People start going out again. A patio opened now is busy until fall.';
  if (seasonOf(state.quarter) === 2) return stars(state.trust) < 4 ? 'Summer. People compare ratings before they pick a place. Ours could be better.' : 'Summer. The nights are long and people want to sit outside.';
  return weekend.used / weekend.room > 0.95 ? 'Fall brings birthdays and holiday dinners. The weekend is already full, so point people at the weeknights.' : 'Fall brings birthdays and holiday dinners. Make it easy to book a table.';
}
const RESTAURANT: Voice = {
  tourSetup: { trade: 'restaurant', level: 'easy', focus: 'neighbors', seed: FIRST_SEED }, Face: Pot,
  place: {
    shop: { name: 'Your restaurant', line: 'How people get a table, and what they pay for dinner.', icon: 'plate', moves: ['phones', 'special', 'crew', 'patio', 'price'] },
    ads: { name: 'Ad board', line: 'Reach people who don’t know you yet.', icon: 'search', moves: ['search', 'social'] },
    post: { name: 'Post office', line: 'Reach your regulars and their neighbors.', icon: 'reminders', moves: ['reminders', 'mail'] },
    online: { name: 'Online', line: 'What people see when they’re hungry and holding a phone.', icon: 'local', moves: ['website', 'reviews', 'local', 'delivery'] },
    team: { name: 'Your office', line: 'People who stay. Wages come out of profit every season.', icon: 'office', moves: [] },
  },
  pays: { phones: 'Pays now', special: 'Pays now', crew: 'If you’re full', patio: 'Spring to fall', website: 'Pays all year', reviews: 'Pays later', reminders: 'Pays now', search: 'If they come back', local: 'Pays later', mail: 'Busy, not rich', social: 'Pays later', delivery: 'Pays a little' },
  icons: { phones: 'booking', mail: 'coupon', crews: 'cooks', crew: 'cooks', social: 'photos' }, focusIcons: { neighbors: 'people', nights: 'candle', parties: 'cake' },
  tour: [
    { say: () => <>I’m the soup pot. I’ve been on this roof since we opened. This is <b>your restaurant</b>, and everyone in these houses eats dinner somewhere.</>, next: 'Show me' },
    { say: () => <>It’s January. Saturdays are nearly full. On weeknights about <b>half our tables</b> sit empty, and the rent is the same.</>, mood: 'worried', next: 'Let’s fill them', demo: true },
    { say: () => <>Tap <b>your restaurant</b>.</>, place: 'shop' },
    { say: () => <>Put on a <b>weeknight special</b>. It only runs when we have room, so it won’t crowd out Saturday.</>, move: 'special' },
    { say: () => <>Now <b>online booking</b>. One person in four gives up before they reach us, and they already wanted dinner here.</>, move: 'phones' },
    { say: () => <>There’s the board out front and the bell on our roof. Now we’re ready for <b>more people</b>, and the easiest ones to win have eaten here before.</>, mood: 'glad', next: 'Find them' },
    { say: () => <>Tap the <b>post office</b>.</>, place: 'post' },
    { say: () => <><b>Write to your regulars</b>. It’s the cheapest thing on the list, and they’ll come on a weeknight.</>, move: 'reminders' },
    { say: () => <>One more. Tap <b>Online</b>.</>, place: 'online' },
    { say: () => <>Ask for <b>reviews</b>. It won’t change much this winter. By summer it brings more people in, and more of them come back.</>, move: 'reviews' },
    { say: left => <>You have <b>{money(left)}</b> left. Look around and spend more, or keep it: what you don’t spend counts as profit. Run the winter when you’re ready.</>, start: true },
  ],
  captions: {
    start: { text: 'Here we go. Forks are new people looking for dinner, hearts are regulars.', mood: 'calm' },
    job: { text: 'Table served. A lit window is a happy guest.', mood: 'glad' },
    missed: { text: 'That one couldn’t get through to book, so they gave up.', mood: 'worried' },
    rival: { text: 'They picked the purple place. Better reviews win more of these.', mood: 'worried' },
    full: { text: 'No table free, so they drove off. More ads can’t fix this one.', mood: 'worried' },
  },
  opening: ['A new year. It’s cold out, so people need a good reason to leave home.', 'Spring. People are walking past again.', 'Summer. Long evenings and full weekends.', 'Fall. Birthdays, holidays and hot soup.'],
  counts: { jobs: 'Served', rival: 'Ate somewhere else', missed: 'Couldn’t book', full: 'Turned away' }, customers: 'Regulars', price: 'Lower fills more tables and leaves less from each one.',
  full: 'You turned people away in', lasting: 'reviews, the website, local search and the patio', reasons: restaurantReasons, tip: restaurantTip,
};

export const VOICES: Record<TradeId, Voice> = { home: HOME, restaurant: RESTAURANT };
/** The two plainest reasons a season went the way it did, biggest first. */
export const reasonsFor = (trade: TradeId, report: Report, state: State) => VOICES[trade].reasons(report, state).filter(item => item.size > 1200).sort((a, b) => b.size - a.size).slice(0, 2).map(item => item.text);

/** The business on screen: its numbers, its words and its voice. */
export type Business = { trade: Trade; copy: Copy; voice: Voice };
export const businessOf = (setup: Setup): Business => { const trade = tradeOf(setup); return { trade, copy: COPY[trade.id], voice: VOICES[trade.id] }; };
const Context = createContext<Business>({ trade: TRADES.home, copy: COPY.home, voice: HOME });
export const BusinessProvider = Context.Provider;
export const useBusiness = () => useContext(Context);
