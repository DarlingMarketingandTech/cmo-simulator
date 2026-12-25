"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EVENT_COPY, FOCUS_COPY, GAME_NAME, LEVEL_COPY, MOVE_COPY, PRICE_COPY, TAGLINE, rankFor } from '@/game/copy';
import { FIRST_SEED, MOVES, MOVE_IDS, QUARTERS, SOURCES, canBuy, emptyPlan, eventFor, moveCost, playQuarter, playYear, spendOf, stars, type FocusId, type GameEvent, type LevelId, type MoveId, type Plan, type PriceId, type Report, type Setup, type State } from '@/game/model';
import { explainQuarter, scoreYear, yearByMove, type Alternative } from '@/game/score';
import { load, reasons, save, tipFor, type Saved } from './year';
import { Icon, Truck } from './icons';
import { play as noise, sound } from './sound';
import type { Beat, PlaceId, SeasonId, Tally, Town } from './town';

/* A year, played inside the town. The numbers all come from src/game; this file only shows them. */
const TOUR_SETUP: Setup = { level: 'easy', focus: 'urgent', seed: FIRST_SEED };
const money = (value: number) => `${Math.round(value) < 0 ? '−' : ''}$${Math.abs(Math.round(value)).toLocaleString('en-US')}`;
const about = (value: number) => money(Math.round(value / 100) * 100);

const PLACE: Record<PlaceId, { name: string; line: string; icon: MoveId; moves: (MoveId | 'price')[] }> = {
  shop: { name: 'Your shop', line: 'Who answers, who shows up and what it costs.', icon: 'trucks', moves: ['phones', 'crew', 'trucks', 'price'] },
  ads: { name: 'Ad board', line: 'Reach people who don’t know you yet.', icon: 'search', moves: ['search', 'social'] },
  post: { name: 'Post office', line: 'Reach past customers and their neighbors.', icon: 'reminders', moves: ['reminders', 'mail'] },
  online: { name: 'Online', line: 'What people see when they look you up.', icon: 'local', moves: ['website', 'reviews', 'local'] },
};
const PLACE_IDS = Object.keys(PLACE) as PlaceId[];
/** When the money comes back, in two words. */
const PAYS: Record<MoveId, string> = { phones: 'Pays now', website: 'Pays all year', reviews: 'Pays later', reminders: 'Pays now', search: 'Pays now', local: 'Pays later', mail: 'Pays now', social: 'Pays later', trucks: 'Pays all year', crew: 'If you’re full' };

type Phase = 'title' | 'setup' | 'plan' | 'running' | 'results' | 'end';
const SEASON: SeasonId[] = ['winter', 'spring', 'summer', 'fall'];
const MONTHS = [['January', 'February', 'March'], ['April', 'May', 'June'], ['July', 'August', 'September'], ['October', 'November', 'December']];
type Step = { say: (left: number) => React.ReactNode; mood?: 'calm' | 'glad' | 'worried'; place?: PlaceId; move?: MoveId; next?: string; demo?: true; start?: true };
/** The walkthrough. A step with a place or a move waits until the player has really done it. */
const TOUR: Step[] = [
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
];
const CAPTIONS: Partial<Record<Beat['kind'], { text: string; mood: 'calm' | 'glad' | 'worried' }>> = {
  start: { text: 'Here we go. Blue phones are new callers, hearts are regulars.', mood: 'calm' },
  job: { text: 'Job done. A lit window is a happy customer.', mood: 'glad' },
  missed: { text: 'That one rang out. Nobody was free to answer.', mood: 'worried' },
  rival: { text: 'They chose the purple trucks. Better reviews win more of these.', mood: 'worried' },
  full: { text: 'We’re full, so that job got away. More ads can’t fix this one.', mood: 'worried' },
};

/** Counts towards a number instead of jumping to it. */
function useCount(value: number, still: boolean, begin = value) {
  const [shown, setShown] = useState(still ? value : begin), from = useRef(begin);
  useEffect(() => { if (still) { setShown(value); return; } const began = performance.now(), first = from.current; let frame = 0;
    const step = (now: number) => { const t = Math.min(1, (now - began) / 450); from.current = first + (value - first) * (1 - (1 - t) ** 3); setShown(from.current); if (t < 1) frame = requestAnimationFrame(step); };
    frame = requestAnimationFrame(step); return () => cancelAnimationFrame(frame); }, [value, still]);
  return shown;
}

function Guide({ mood, children, onNext, next, onSkip, high }: { mood?: 'calm' | 'glad' | 'worried'; children: React.ReactNode; next?: string; onNext?: () => void; onSkip?: () => void; high?: boolean }) {
  return <div className={`guide${high ? ' is-high' : ''}`}><Truck mood={mood} />
    <div className="bubble"><p aria-live="polite">{children}</p>
      {(next || onSkip) && <div className="bubble-row">{next && <button className="chunk small" onClick={onNext}>{next}</button>}{onSkip && <button className="quiet" onClick={onSkip}>Skip the walkthrough</button>}</div>}</div></div>;
}

function MoveCard({ id, size, left, target, owned, onChange }: { id: MoveId; size: number; left: number; target: boolean; owned: boolean; onChange: (size: number) => void }) {
  if (owned) return <li className="card is-on"><span className="tile"><Icon id={id} /></span><div className="card-text"><h3>{MOVE_COPY[id].name}</h3><p>{MOVE_COPY[id].once}</p></div></li>;
  const copy = MOVE_COPY[id], costs = MOVES[id].costs, many = costs.length > 2, room = left + moveCost(id, size);
  return <li className={`card${size ? ' is-on' : ''}${target ? ' is-target' : ''}`}>
    <span className="tile"><Icon id={id} /></span>
    <div className="card-text"><h3>{copy.name}</h3><p>{copy.text}</p><span className="pays">{PAYS[id]}</span></div>
    {many ? <div className="steps" role="group" aria-label={copy.name}>{costs.map((cost, i) => i > 0 && <button key={cost} className={i <= size ? 'is-in' : ''} aria-pressed={i === size} disabled={cost > room} onClick={() => onChange(i === size ? 0 : i)}><b>{copy.sizes[i]}</b>{money(cost)}</button>)}</div>
      : <button className={size ? 'buy is-in' : 'buy'} aria-pressed={size > 0} aria-label={`${copy.name}, ${money(costs[1])}`} disabled={!size && costs[1] > room} onClick={() => onChange(size ? 0 : 1)}>{size ? 'Added' : money(costs[1])}</button>}
  </li>;
}
function PriceCard({ value, onChange }: { value: PriceId; onChange: (id: PriceId) => void }) {
  return <li className={`card${value !== 'same' ? ' is-on' : ''}`}><span className="tile"><Icon id="price" /></span><div className="card-text"><h3>Your prices</h3><p>Lower wins more jobs and earns less on each one.</p></div>
    <div className="steps" role="group" aria-label="Your prices">{(Object.keys(PRICE_COPY) as PriceId[]).map(id => <button key={id} className={id === value ? 'is-in' : ''} aria-pressed={id === value} onClick={() => onChange(id)}><b>{PRICE_COPY[id].name}</b></button>)}</div></li>;
}

/** A native dialog, so the page behind it is out of reach and Escape closes it. */
function Panel({ title, onClose, children, className = '' }: { title: string; onClose: () => void; children: React.ReactNode; className?: string }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { const element = box.current!; if (!element.open) element.showModal(); element.querySelector('h2')?.focus(); }, []);
  return <dialog ref={box} className={`panel ${className}`} aria-labelledby="panel-title" onClose={onClose} onClick={event => { if (event.target === box.current) box.current?.close(); }}><div className="panel-in">
    <header><h2 id="panel-title" tabIndex={-1}>{title}</h2><button className="round" aria-label="Close" onClick={() => box.current?.close()}><Cross /></button></header>{children}</div></dialog>;
}
const Cross = () => <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="3.500" strokeLinecap="round" /></svg>;

function About({ onClose }: { onClose: () => void }) {
  return <Panel title="How it works" onClose={onClose}><div className="prose">
    <p>You run a made-up home services company for one year. Each season you get a budget, decide where it goes, and watch what happens. What you don’t spend counts as profit, so spending the most never wins by itself.</p>
    <h3>What you’ll find out</h3>
    <ul><li>Why the same ad can pay off for one company and lose money for another.</li><li>What pays now, like reminders, and what takes longer and keeps going, like reviews and local search.</li><li>When to stop, because calls you can’t serve are wasted.</li></ul>
    <h3>Where the numbers come from</h3>
    <p>The starting cost of a call from a search ad (${SOURCES.searchCostPerLead.value}) comes from <a href={SOURCES.searchCostPerLead.href}>{SOURCES.searchCostPerLead.label}</a>. Profit without marketing is set near the {Math.round(SOURCES.netShare.value * 1000) / 10}% of sales in <a href={SOURCES.netShare.href}>{SOURCES.netShare.label}</a> on the first level. Everything else is a setting in the simulation.</p>
    <p>It’s an educational simulation. It simplifies real life and doesn’t predict your results. Your year is saved only in this browser.</p>
    <p>Made by <a href="https://darlingmartech.com/">Darling MarTech</a>.</p></div></Panel>;
}

function Pick<T extends string>({ legend, name, options, icons, value, onChange }: { legend: string; name: string; options: Record<T, { name: string; text: string }>; icons: Record<T, Parameters<typeof Icon>[0]['id']>; value: T; onChange: (id: T) => void }) {
  return <fieldset className="pick"><legend>{legend}</legend>{(Object.keys(options) as T[]).map(id => <label key={id} className={`card${value === id ? ' is-on' : ''}`}>
    <input type="radio" name={name} checked={value === id} onChange={() => { noise('tap'); onChange(id); }} /><span className="tile"><Icon id={icons[id]} /></span><span className="card-text"><b>{options[id].name}</b>{options[id].text}</span></label>)}</fieldset>;
}
function SetupPanel({ onStart, onClose }: { onStart: (setup: Setup) => void; onClose: () => void }) {
  const [level, setLevel] = useState<LevelId>('easy'), [focus, setFocus] = useState<FocusId>('urgent');
  return <Panel title="Your company" onClose={onClose}><p>Three trucks, 800 past customers and a phone that could ring more.</p>
    <Pick legend="Who do you want more of?" name="focus" options={FOCUS_COPY} icons={{ urgent: 'phones', projects: 'crew', upkeep: 'reminders' }} value={focus} onChange={setFocus} />
    <Pick legend="How is the company doing?" name="level" options={LEVEL_COPY} icons={{ easy: 'coin', normal: 'trucks', hard: 'price' }} value={level} onChange={setLevel} />
    <button className="chunk big" onClick={() => onStart({ level, focus, seed: FIRST_SEED })}>Start in winter</button></Panel>;
}

function News({ event, value, left, onChange, onClose }: { event: GameEvent; value?: string; left: number; onChange: (id: string) => void; onClose: () => void }) {
  const copy = EVENT_COPY[event.id], paid = event.choices.find(choice => choice.id === value)?.effect.cost ?? 0;
  return <Panel title={copy.title} onClose={onClose} className="news"><p>{copy.text}</p>
    <div className="answers" role="group" aria-label="What will you do?">{event.choices.map(choice => { const cost = choice.effect.cost ?? 0; return <button key={choice.id} className={value === choice.id ? 'answer is-in' : 'answer'} aria-pressed={value === choice.id} disabled={cost > left + paid} onClick={click => { onChange(choice.id); click.currentTarget.closest('dialog')?.close(); }}>
      <span><b>{copy.choices[choice.id].name}</b>{copy.choices[choice.id].text}</span><em>{cost ? money(cost) : 'Free'}</em></button>; })}</div></Panel>;
}

/** What a choice leaves behind after the year is over. */
const LASTING: MoveId[] = ['reviews', 'website', 'local', 'trucks'];

function phrase(best: Alternative) {
  if (best.kind === 'price') return PRICE_COPY[best.price!].phrase;
  const copy = MOVE_COPY[best.id!];
  if (best.kind === 'drop') return best.size ? `spending less on ${copy.without}` : `skipping “${copy.name}”`;
  return copy.sizes.length > 2 ? `the ${copy.sizes[best.size!].toLowerCase()} option for ${copy.without}` : copy.without;
}
const Stars = ({ lit }: { lit: number }) => <p className="stars" role="img" aria-label={`${lit} of 3 stars`}>{[1, 2, 3].map(n => <span key={n} className={n <= lit ? 'is-lit' : ''} style={{ animationDelay: `${0.25 + n * 0.22}s` }}><Icon id="star" size={n === 2 ? 84 : 64} /></span>)}</p>;
function Standing({ now, before }: { now: State; before: State }) {
  const rows = [
    { icon: 'star', label: 'Rating', value: stars(now.trust).toFixed(1), change: now.trust - before.trust, small: 1 },
    { icon: 'people', label: 'Past customers', value: String(Math.round(now.customers)), change: now.customers - before.customers, small: 3 },
    { icon: 'heart', label: 'Know your name', value: `${Math.round(now.awareness)}%`, change: now.awareness - before.awareness, small: 1 },
  ] as const;
  return <dl className="standing">{rows.map(row => <div key={row.label}><dt>{row.label}</dt><dd><Icon id={row.icon} size={22} />{row.value}</dd>{Math.abs(row.change) >= row.small && <dd className={row.change > 0 ? 'up' : 'down'}>{row.change > 0 ? '▲ Going up' : '▼ Going down'}</dd>}</div>)}</dl>;
}
/** Two amounts side by side. A loss is drawn as a red bar of the same scale. */
function Race({ rows }: { rows: { name: string; value: number; yours?: boolean }[] }) {
  const top = Math.max(1, ...rows.map(row => Math.abs(row.value)));
  return <div className="race">{rows.map(row => <div key={row.name}><span>{row.name}</span><i className={row.value < 0 ? 'loss' : row.yours ? 'yours' : ''} style={{ width: `${Math.max(2, Math.abs(row.value) / top * 100)}%` }} /><b>{money(row.value)}</b></div>)}</div>;
}

function Results({ setup, plans, still, onNext, onAgain }: { setup: Setup; plans: Plan[]; still: boolean; onNext: () => void; onAgain?: () => void }) {
  const at = plans.length - 1, name = QUARTERS[at].name, year = useMemo(() => playYear(setup, plans), [setup, plans]), told = useMemo(() => explainQuarter(setup, year, plans, at), [setup, year, plans, at]);
  const report = year.reports[at], state = year.states[at], event = year.events[at];
  const quiet = useMemo(() => playQuarter(state, { ...emptyPlan(), event: plans[at].event }, setup, event).report.profit, [state, plans, at, setup, event]);
  const later = told.moves.reduce((sum, move) => sum + Math.max(0, move.byYearEnd), 0), gain = report.profit - quiet;
  // One star for showing up, one if the season's choices are on course to pay, one if every choice did.
  const lit = told.moves.length ? 1 + Number(gain > 0 || later > 1500) + Number(told.moves.length > 1 && told.moves.every(move => move.byYearEnd > 0 || move.now > 0)) : 1;
  const total = useCount(report.profit, still, 0), why = reasons(report, setup);
  useEffect(() => { noise('win'); }, []);
  return <section className="results" aria-labelledby="results-title"><div className="results-in">
    <Stars lit={lit} /><h1 id="results-title" tabIndex={-1}>{name} {report.profit >= 0 ? 'made' : 'lost'} <b className={report.profit < 0 ? 'down' : ''}>{money(Math.abs(total))}</b></h1>
    <Race rows={[{ name: `Your ${name.toLowerCase()}`, value: report.profit, yours: true }, { name: 'With no marketing', value: quiet }]} />
    {told.moves.length > 0 ? <><h2>What each choice brought back</h2><ul className="paid">{told.moves.map((move, i) => <li key={move.id} style={{ animationDelay: `${0.5 + i * 0.1}s` }}><span className="tile"><Icon id={move.id} /></span><div><h3>{MOVE_COPY[move.id].name}</h3>
      <p>{move.now > 0 ? <>You put in {money(move.cost)} and got <b className="up">{about(move.now + move.cost)}</b> back.</> : move.byYearEnd > 0 ? <>You put in {money(move.cost)}. This one takes longer: by December it’s worth <b className="up">{about(move.byYearEnd)}</b> more than it cost.</> : move.now + move.cost > 50 ? <>You put in {money(move.cost)} and got only <b className="down">{about(move.now + move.cost)}</b> back this season.{LASTING.includes(move.id) && ' It keeps working after December.'}</> : <>You put in {money(move.cost)} and got <b className="down">nothing</b> back this season.</>}</p></div></li>)}</ul></>
      : <p className="plain-note">You kept every dollar this season, and the people who couldn’t find you went to someone else.</p>}
    {why.length > 0 && <><h2>Why it went that way</h2><ul className="why">{why.map(text => <li key={text}>{text}</li>)}</ul></>}
    {told.best && <div className="lesson"><Truck mood="glad" /><div><h2>What I’d try</h2><p>With everything else the same, <b>{phrase(told.best)}</b> would have been worth about <b>{about(told.best.gain)}</b> more by December.</p></div></div>}
    <h2>Where that leaves you</h2><Standing now={year.end} before={state} />
    <div className="end-row"><button className="chunk" onClick={onNext}>{at === 3 ? 'See your whole year' : `On to ${QUARTERS[at + 1].name.toLowerCase()}`}</button>{onAgain && <button className="quiet dark" onClick={onAgain}>Play {name.toLowerCase()} again</button>}</div>
    <p className="fine">Each figure compares this season with the same one without that choice, after paying for it. A made-up company in an educational simulation. It doesn’t predict your results.</p>
  </div></section>;
}

function YearEnd({ setup, plans, still, onAgain, onSetup }: { setup: Setup; plans: Plan[]; still: boolean; onAgain: (setup: Setup) => void; onSetup: () => void }) {
  const year = useMemo(() => playYear(setup, plans), [setup, plans]), score = useMemo(() => scoreYear(setup, year), [setup, year]), moves = useMemo(() => yearByMove(setup, plans), [setup, plans]);
  const rank = rankFor(score.total, score.gain), spent = year.reports.reduce((sum, report) => sum + report.spend, 0), full = year.reports.filter(report => report.turnedAway >= 1).length, total = useCount(score.total, still, 0);
  useEffect(() => { noise('win'); }, []);
  return <section className="results" aria-labelledby="results-title"><div className="results-in">
    <Stars lit={1 + Number(score.total >= 400) + Number(score.total >= 600)} />
    <div className="score"><h1 id="results-title" tabIndex={-1}>{rank.name}</h1><p>{rank.text}</p><p className="points"><b>{Math.round(total)}</b> out of 1,000</p></div>
    <Race rows={[{ name: 'Your year', value: year.profit, yours: true }, { name: 'With no marketing', value: score.quiet }]} />
    <p className="verdict">You spent {money(spent)} on marketing. After paying for all of it, you finished {score.gain >= 0 ? <><b className="up">{money(score.gain)}</b> ahead.</> : <><b className="down">{money(-score.gain)}</b> behind.</>}</p>
    <h2>Season by season</h2><Race rows={year.reports.map((report, i) => ({ name: QUARTERS[i].name, value: report.profit, yours: true }))} />
    {moves.length > 0 && <><h2>What earned its keep</h2><ul className="paid tight">{moves.map(move => <li key={move.id}><span className="tile"><Icon id={move.id} size={32} /></span><div><h3>{MOVE_COPY[move.id].name}</h3><p>You spent {money(move.cost)}</p></div><b className={move.gain < 0 ? 'down' : 'up'}>{move.gain > 0 ? '+' : ''}{about(move.gain)}</b></li>)}</ul>
      <p className="fine left">Profit each choice added, after paying for it. They lean on each other, so they don’t add up to your total.{moves.some(move => move.gain < 0 && LASTING.includes(move.id)) && ' This stops in December, and reviews, the website, local search and lettered trucks keep working next year.'}{full > 0 && ` Your crews were full in ${full === 1 ? 'one season' : `${full} seasons`}, and calls you can’t serve add nothing.`}</p></>}
    <h2>What you built</h2><Standing now={year.end} before={year.states[0]} />
    <div className="lesson"><Truck mood="glad" /><div><h2>How the score works</h2><p>{score.profitPoints} of 700 points came from profit, compared with doing no marketing. {score.healthPoints} of 300 came from the shape you left the company in.</p></div></div>
    <div className="end-row stack"><button className="chunk" onClick={() => onAgain(setup)}>Play this year again</button><button className="quiet dark" onClick={() => onAgain({ ...setup, seed: Math.floor(Math.random() * 1e6) + 100 })}>Same company, different news</button><button className="quiet dark" onClick={onSetup}>Change the company or level</button></div>
    <p className="fine">A made-up company in an educational simulation. It doesn’t predict your results.</p>
  </div></section>;
}

const ZERO: Tally = { jobs: 0, missed: 0, rival: 0, full: 0, month: 0 };
const OPENING = ['Here we go. Blue phones are new callers, hearts are regulars.', 'Spring is moving. Watch who calls back.', 'Summer, the busiest months of the year.', 'Fall slows down. Regulars carry us now.'];

export function Play() {
  const canvas = useRef<HTMLCanvasElement>(null), town = useRef<Town | null>(null), marks = useRef<Partial<Record<PlaceId, HTMLButtonElement | null>>>({}), sheet = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>('title'), [setup, setSetup] = useState<Setup>(TOUR_SETUP), [plans, setPlans] = useState<Plan[]>([]), [plan, setPlan] = useState<Plan>(emptyPlan), [found, setFound] = useState<Saved>();
  const [open, setOpen] = useState<PlaceId | null>(null), [step, setStep] = useState(0), [touring, setTouring] = useState(false), [tip, setTip] = useState(true), [news, setNews] = useState(false), [about_, setAbout] = useState(false);
  const [tally, setTally] = useState<Tally>(ZERO), [caption, setCaption] = useState(CAPTIONS.start!), [fast, setFast] = useState(false), [quiet, setQuiet] = useState(false), [flat, setFlat] = useState(false), [still, setStill] = useState(false), [ready, setReady] = useState(false);
  // While a season runs and its results show, `plans` already holds it, so the season on screen is the last one played.
  const planning = phase === 'plan', year = useMemo(() => playYear(setup, plans), [setup, plans]), at = planning || !plans.length ? Math.min(plans.length, 3) : plans.length - 1;
  const state = planning || !plans.length ? year.end : year.states[at], event = useMemo(() => planning ? eventFor(year.end, setup, year.events.flatMap(item => item ? [item.id] : [])) : year.events[at], [planning, year, setup, at]);
  const current = planning ? plan : plans[at] ?? plan, left = state.budget - spendOf(current, event), shownLeft = useCount(left, still);
  const now = touring && planning ? TOUR[step] : undefined, name = QUARTERS[at].name, unanswered = Boolean(planning && event && !event.choices.some(choice => choice.id === plan.event));
  // If a building is closed before its choice is made, the walkthrough points back at it.
  const goal = now?.place ?? (now?.move && PLACE_IDS.find(id => PLACE[id].moves.includes(now.move!)));
  const repeat = useMemo(() => { const last = plans.at(-1); if (!planning || !last) return; const moves = Object.fromEntries(Object.entries(last.moves).filter(([id, size]) => size && canBuy(state, id as MoveId))) as Plan['moves']; const next: Plan = { ...plan, moves, price: last.price }; return Object.keys(moves).length && spendOf(next, event) <= state.budget ? next : undefined; }, [plans, planning, state, plan, event]);
  const shown = useMemo(() => ({ ...current.moves, ...(state.siteFixed ? { website: 1 } : {}), ...(state.trucks ? { trucks: 1 } : {}) }), [current, state]);

  useEffect(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; setStill(calm); setFound(load()); let gone = false; const element = canvas.current!;
    const watch = new ResizeObserver(() => town.current?.resize());
    // The town is the heavy part, so the page shows its title before it arrives.
    import('./town').then(({ Town }) => { if (gone) return; const made = new Town(element, calm); town.current = made; watch.observe(element); setReady(true);
      made.onFrame = spots => { for (const id of PLACE_IDS) { const mark = marks.current[id], half = (mark?.offsetWidth ?? 0) / 2 + 8; if (mark && half > 8) mark.style.transform = `translate(${Math.min(Math.max(spots[id].x, half), element.clientWidth - half).toFixed(1)}px,${spots[id].y.toFixed(1)}px) translate(-50%,-100%)`; } };
    }).catch(() => { if (!gone) { setFlat(true); setReady(true); } });
    return () => { gone = true; watch.disconnect(); town.current?.dispose(); town.current = null; };
  }, []);
  useEffect(() => { town.current?.setMoves(shown); }, [shown, ready]);
  useEffect(() => { town.current?.setSeason(SEASON[at]); }, [at, ready]);
  useEffect(() => { if (now?.demo) { town.current?.demo(); noise('ring'); } }, [now]);
  useEffect(() => { town.current?.focus(open); if (open) sheet.current?.focus({ preventScroll: true }); else requestAnimationFrame(() => { if (document.activeElement === document.body) document.querySelector<HTMLElement>('.bubble .chunk, .mark.is-target')?.focus({ preventScroll: true }); }); }, [open, step]);
  useEffect(() => { if (phase === 'plan') save({ setup, plans, draft: plan, view: 'plan' }); else if (phase === 'results') save({ setup, plans, draft: emptyPlan(), view: 'review' }); else if (phase === 'end') save({ setup, plans, draft: emptyPlan(), view: 'end' }); }, [phase, setup, plans, plan]);
  useEffect(() => { if (phase === 'results' || phase === 'end') document.getElementById('results-title')?.focus({ preventScroll: true }); }, [phase]);

  const begin = (next: Setup, tour = false) => { noise('win'); setSetup(next); setPlans([]); setPlan(emptyPlan()); setTouring(tour); setStep(0); setTip(true); setOpen(null); setPhase('plan'); town.current?.focus(null); };
  const resume = (saved: Saved) => { noise('win'); setSetup(saved.setup); setPlans(saved.plans); setPlan(saved.draft); setTouring(false); setTip(true); setPhase(saved.view === 'plan' ? 'plan' : saved.view === 'review' ? 'results' : 'end'); };
  const show = useCallback((id: PlaceId | null) => { noise(id ? 'open' : 'tap'); setOpen(id); if (touring && id && TOUR[step]?.place === id) setStep(step + 1); }, [touring, step]);
  const close = () => { const from = open; show(null); requestAnimationFrame(() => from && marks.current[from]?.focus()); };
  const choose = (id: MoveId, size: number) => { noise(size ? 'buy' : 'undo'); navigator.vibrate?.(size ? 12 : 6); setPlan(old => ({ ...old, moves: { ...old.moves, [id]: size } })); if (now?.move === id && size) { setStep(step + 1); if (!TOUR[step + 1]?.move) setTimeout(() => setOpen(null), 700); } };
  const run = () => {
    const moves = Object.fromEntries(MOVE_IDS.filter(id => plan.moves[id] && canBuy(state, id)).map(id => [id, plan.moves[id]])), next = [...plans, { ...plan, moves, event: event ? plan.event : undefined }], report: Report = playYear(setup, next).reports[at];
    setOpen(null); setTouring(false); setTally(ZERO); setCaption({ text: OPENING[at], mood: 'calm' }); setPlans(next); setPhase('running'); noise('open');
    if (!town.current) return setPhase('results'); town.current.focus(null); town.current.speed = fast ? 2.5 : 1; let told = 0;
    town.current.play(report, beat => { setTally(beat.tally); if (beat.kind === 'end') return setPhase('results');
      // After winter the pictures speak for themselves, so only the surprises get a caption.
      if (beat.first && beat.kind !== 'start' && CAPTIONS[beat.kind] && (at === 0 || beat.kind === 'full' || told++ < 1)) setCaption(CAPTIONS[beat.kind]!);
      if (beat.kind === 'job' || beat.kind === 'missed' || beat.kind === 'rival') noise(beat.kind); if (beat.kind === 'full') noise('missed'); }); };
  const forward = () => { noise('win'); if (plans.length === 4) return setPhase('end'); setPlan(emptyPlan()); setTip(true); setPhase('plan'); town.current?.focus(null); };
  const again = () => { setPlan({ ...emptyPlan() }); setPlans(plans.slice(0, -1)); setTip(true); setPhase('plan'); town.current?.focus(null); };
  const turned = year.reports[at]?.turnedAway ?? 0;

  return <div className={`town phase-${phase}${flat ? ' is-flat' : ''}`} onKeyDown={key => { if (key.key === 'Escape' && open) close(); }}>
    <canvas ref={canvas} aria-hidden="true" />
    <div className="town-ui">
      {(phase === 'title' || phase === 'setup') && <main className="title"><h1><span>Marketing</span> <span>Campaign</span> <span>Simulator</span></h1><p>{TAGLINE}.</p>
        <div className="title-go">{found ? <><button className="chunk big" disabled={!ready} onClick={() => resume(found)}>{found.view === 'end' ? 'See your year' : `Continue in ${QUARTERS[found.view === 'plan' ? found.plans.length : found.plans.length - 1].name.toLowerCase()}`}</button><button className="chunk small pale" disabled={!ready} onClick={() => setPhase('setup')}>Start a new year</button></>
          : <><button className="chunk big" disabled={!ready} onClick={() => begin(TOUR_SETUP, true)}>{ready ? 'Start your year' : 'Building the town…'}</button><button className="chunk small pale" disabled={!ready} onClick={() => setPhase('setup')}>Choose your company</button></>}</div>
        <small>Free and educational. <button onClick={() => setAbout(true)}>How it works</button></small></main>}
      {phase === 'setup' && <SetupPanel onStart={next => begin(next)} onClose={() => setPhase(old => old === 'setup' ? 'title' : old)} />}
      {about_ && <About onClose={() => setAbout(false)} />}

      {(phase === 'plan' || phase === 'running') && <header className="hud">
        <h1 className="sr-only">{GAME_NAME}: {name}</h1>
        <div className="purse"><Icon id="coin" size={34} /><span><small>{name} budget</small><b>{money(shownLeft)}</b></span></div>
        <dl><div><dt className="sr-only">Rating</dt><dd className="gold"><Icon id="star" size={18} />{stars(state.trust).toFixed(1)}</dd></div><div><dt className="sr-only">Past customers</dt><dd><Icon id="people" size={18} />{Math.round(state.customers)}</dd></div></dl>
        <button className="round" aria-pressed={!quiet} aria-label="Sound" onClick={() => { sound.on = quiet; setQuiet(!quiet); noise('tap'); }}><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M3 9v6h4l6 5V4L7 9z" fill="currentColor" />{quiet ? <path d="m16 9 6 6m0-6-6 6" stroke="currentColor" strokeWidth="2.500" strokeLinecap="round" /> : <path d="M16 8.500a5 5 0 0 1 0 7M18.500 5.500a9 9 0 0 1 0 13" fill="none" stroke="currentColor" strokeWidth="2.500" strokeLinecap="round" />}</svg></button>
      </header>}

      {planning && <main>
        <div className="marks" hidden={Boolean(open)}>{PLACE_IDS.map(id => { const count = PLACE[id].moves.filter(move => move === 'price' ? plan.price !== 'same' : shown[move]).length;
          return <button key={id} ref={element => { marks.current[id] = element; }} className={`mark${goal === id ? ' is-target' : ''}`} hidden={Boolean(now && !now.start && goal !== id)} onClick={() => show(id)}><Icon id={PLACE[id].icon} size={30} /><span>{PLACE[id].name}</span>{count > 0 && <i aria-label={`${count} chosen`}>{count}</i>}</button>; })}</div>
        {open && <section className="sheet" ref={sheet} tabIndex={-1} aria-labelledby="sheet-title"><header><div><h2 id="sheet-title">{PLACE[open].name}</h2><p>{PLACE[open].line}</p></div><button className="round" aria-label="Back to the town" onClick={close}><Cross /></button></header>
          <ul>{PLACE[open].moves.map(id => id === 'price' ? <PriceCard key={id} value={plan.price} onChange={price => { noise('tap'); setPlan({ ...plan, price }); }} /> : <MoveCard key={id} id={id} owned={!canBuy(state, id)} size={plan.moves[id] ?? 0} left={left} target={now?.move === id} onChange={size => choose(id, size)} />)}</ul></section>}
        {now && !(open && now.next) && <Guide key={step} mood={now.mood} high={Boolean(open)} next={now.next} onNext={() => { noise('tap'); setStep(step + 1); }} onSkip={now.start || open ? undefined : () => { noise('tap'); setTouring(false); setTip(false); }}>{now.say(left)}</Guide>}
        {!now && !open && tip && <Guide key={`tip-${at}`} mood="calm" next="Got it" onNext={() => { noise('tap'); setTip(false); }}>{tipFor(state, year.reports.at(-1), setup)}</Guide>}
        {!open && (!now || now.start) && <div className="launch">{event && !unanswered && <button className="chunk small pale" onClick={() => setNews(true)}>Change your answer</button>}{repeat && !Object.values(plan.moves).some(Boolean) && <button className="chunk small pale" onClick={() => { noise('buy'); setPlan(repeat); }}>Same as last season</button>}
          {unanswered ? <button className="chunk big is-target is-news" onClick={() => { noise('ring'); setNews(true); }}>There’s news</button> : <button className={`chunk big${now?.start ? ' is-target' : ''}`} onClick={run}>Run the {name.toLowerCase()}</button>}</div>}
        {news && event && <News event={event} value={plan.event} left={left} onChange={id => { noise('buy'); setPlan({ ...plan, event: id }); }} onClose={() => setNews(false)} />}
      </main>}

      {phase === 'running' && <main className="live"><Guide mood={caption.mood}>{caption.text}</Guide>
        <div className="score-strip"><div className="months" role="img" aria-label={MONTHS[at][tally.month]}>{MONTHS[at].map((month, i) => <span key={month} className={i <= tally.month ? 'is-in' : ''}>{month}</span>)}</div>
          <dl><div className="jobs"><dt>Jobs done</dt><dd>{tally.jobs}</dd></div><div className="rival"><dt>Chose someone else</dt><dd>{tally.rival}</dd></div><div className="missed"><dt>Rang out</dt><dd>{tally.missed}</dd></div>{turned >= 1 && <div className="full"><dt>Turned away</dt><dd>{tally.full}</dd></div>}</dl>
          <div className="live-row"><button className="quiet dark" aria-pressed={fast} onClick={() => { setFast(!fast); if (town.current) town.current.speed = fast ? 1 : 2.5; }}>{fast ? 'Normal speed' : 'Speed up'}</button><button className="quiet dark" onClick={() => town.current?.finish()}>Skip to the results</button></div></div></main>}

      {phase === 'results' && <main><Results key={at} setup={setup} plans={plans} still={still} onNext={forward} onAgain={again} /></main>}
      {phase === 'end' && <main><YearEnd setup={setup} plans={plans} still={still} onAgain={next => begin(next)} onSetup={() => { setFound(load()); setPhase('setup'); }} /></main>}
    </div>
  </div>;
}
