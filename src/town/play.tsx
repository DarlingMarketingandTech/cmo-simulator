"use client";

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { GAME_NAME, MOVE_COPY, PRICE_COPY, TAGLINE } from '@/game/copy';
import { FIRST_SEED, MOVES, emptyPlan, moveCost, playQuarter, playYear, spendOf, stars, start, type MoveId, type Plan, type PriceId, type Report, type Setup } from '@/game/model';
import { explainQuarter } from '@/game/score';
import { Icon, Truck } from './icons';
import { play as noise, sound } from './sound';
import type { Beat, PlaceId, Tally, Town } from './town';

/* The first quarter, played inside the town. The numbers all come from src/game; this file only shows them. */
const SETUP: Setup = { level: 'easy', focus: 'urgent', seed: FIRST_SEED };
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

type Phase = 'title' | 'plan' | 'running' | 'results' | 'next';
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

function useCount(value: number, still: boolean) {
  const [shown, setShown] = useState(value), from = useRef(value);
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

function MoveCard({ id, size, left, target, onChange }: { id: MoveId; size: number; left: number; target: boolean; onChange: (size: number) => void }) {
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

function Results({ plan, report, still, onNext, onAgain }: { plan: Plan; report: Report; still: boolean; onNext: () => void; onAgain: () => void }) {
  const told = useMemo(() => explainQuarter(SETUP, playYear(SETUP, [plan]), [plan], 0), [plan]);
  const quiet = useMemo(() => playQuarter(start(SETUP), emptyPlan(), SETUP).report.profit, []);
  const gain = report.profit - quiet, earned = 1 + Number(gain > 2000) + Number(gain > 2000 && told.moves.length > 2 && told.moves.every(move => move.byYearEnd > 0)), total = useCount(report.profit, still);
  const top = Math.max(report.profit, quiet), missed = report.callsTotal - report.answered, lost = report.answered - report.booked;
  useEffect(() => { noise('win'); }, []);
  const best = told.best, hint = best && (best.kind === 'price' ? PRICE_COPY[best.price!].phrase : best.kind === 'drop' ? `leaving out ${MOVE_COPY[best.id!].without}` : MOVE_COPY[best.id!].without);
  return <section className="results" aria-labelledby="results-title"><div className="results-in">
    <p className="stars" role="img" aria-label={`${earned} of 3 stars`}>{[1, 2, 3].map(n => <span key={n} className={n <= earned ? 'is-lit' : ''} style={{ animationDelay: `${0.25 + n * 0.22}s` }}><Icon id="star" size={n === 2 ? 84 : 64} /></span>)}</p>
    <h1 id="results-title" tabIndex={-1}>Winter made <b>{money(total)}</b></h1>
    <div className="race"><div><span>Your winter</span><i style={{ width: `${report.profit / top * 100}%` }} className="yours" /><b>{money(report.profit)}</b></div><div><span>With no marketing</span><i style={{ width: `${quiet / top * 100}%` }} /><b>{money(quiet)}</b></div></div>
    {told.moves.length > 0 ? <><h2>What each choice brought back</h2><ul className="paid">{told.moves.map((move, i) => <li key={move.id} style={{ animationDelay: `${0.5 + i * 0.12}s` }}><span className="tile"><Icon id={move.id} /></span><div><h3>{MOVE_COPY[move.id].name}</h3>
      <p>{move.now > 0 ? <>You put in {money(move.cost)} and got <b className="up">{about(move.now + move.cost)}</b> back.</> : move.byYearEnd > 0 ? <>You put in {money(move.cost)}. It takes longer, and is worth <b className="up">{about(move.byYearEnd)}</b> more than it cost by December.</> : <>You put in {money(move.cost)} and got only <b className="down">{about(Math.max(0, move.now + move.cost))}</b> back.</>}</p></div></li>)}</ul></>
      : <p className="plain-note">You kept every dollar, and the calls you missed went to someone else.</p>}
    <div className="lesson"><Truck mood="glad" /><div><h2>{missed > lost * 0.6 ? 'The phone is still the leak' : 'What to try next'}</h2>
      <p>{Math.round(missed)} calls rang out and {Math.round(lost)} people chose someone else.{hint && <> With everything else the same, <b>{hint}</b> would have been worth about <b>{about(best!.gain)}</b> more by December.</>}</p></div></div>
    <div className="end-row"><button className="chunk" onClick={onNext}>On to spring</button><button className="quiet dark" onClick={onAgain}>Play winter again</button></div>
    <p className="fine">A made-up company in an educational simulation. It doesn’t predict your results.</p>
  </div></section>;
}


export function Play() {
  const canvas = useRef<HTMLCanvasElement>(null), town = useRef<Town | null>(null), marks = useRef<Partial<Record<PlaceId, HTMLButtonElement | null>>>({}), sheet = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<Phase>('title'), [plan, setPlan] = useState<Plan>(emptyPlan), [open, setOpen] = useState<PlaceId | null>(null), [step, setStep] = useState(0), [touring, setTouring] = useState(true);
  const [tally, setTally] = useState<Tally>({ jobs: 0, missed: 0, rival: 0, full: 0, month: 0 }), [caption, setCaption] = useState(CAPTIONS.start!), [fast, setFast] = useState(false), [quiet, setQuiet] = useState(false), [flat, setFlat] = useState(false), [still, setStill] = useState(false), [ready, setReady] = useState(false);
  const state = useMemo(() => start(SETUP), []), report = useMemo(() => playQuarter(state, plan, SETUP).report, [state, plan]);
  const spend = spendOf(plan), left = state.budget - spend, shownLeft = useCount(left, still), now = touring && phase === 'plan' ? TOUR[step] : undefined;
  // If a building is closed before its choice is made, the walkthrough points back at it.
  const goal = now?.place ?? (now?.move && PLACE_IDS.find(id => PLACE[id].moves.includes(now.move!)));

  useEffect(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; setStill(calm); let gone = false; const element = canvas.current!;
    const watch = new ResizeObserver(() => town.current?.resize());
    // The town is the heavy part, so the page shows its title before it arrives.
    import('./town').then(({ Town }) => { if (gone) return; const made = new Town(element, calm); town.current = made; watch.observe(element); setReady(true);
      made.onFrame = spots => { for (const id of PLACE_IDS) { const mark = marks.current[id], half = (mark?.offsetWidth ?? 0) / 2 + 8; if (mark && half > 8) mark.style.transform = `translate(${Math.min(Math.max(spots[id].x, half), element.clientWidth - half).toFixed(1)}px,${spots[id].y.toFixed(1)}px) translate(-50%,-100%)`; } };
      if (process.env.NODE_ENV !== 'production' || new URLSearchParams(location.search).has('test')) (window as unknown as { town: Town }).town = made;
    }).catch(() => { if (!gone) { setFlat(true); setReady(true); } });
    return () => { gone = true; watch.disconnect(); town.current?.dispose(); town.current = null; };
  }, []);
  useEffect(() => { town.current?.setMoves(plan.moves); }, [plan, ready]);
  useEffect(() => { if (now?.demo) { town.current?.demo(); noise('ring'); } }, [now]);
  useEffect(() => { town.current?.focus(open); if (open) sheet.current?.focus({ preventScroll: true }); else requestAnimationFrame(() => { if (document.activeElement === document.body) document.querySelector<HTMLElement>('.bubble .chunk, .mark.is-target')?.focus({ preventScroll: true }); }); }, [open, step]);

  const show = useCallback((id: PlaceId | null) => { noise(id ? 'open' : 'tap'); setOpen(id); if (touring && id && TOUR[step]?.place === id) setStep(step + 1); }, [touring, step]);
  const close = () => { const from = open; show(null); requestAnimationFrame(() => from && marks.current[from]?.focus()); };
  const choose = (id: MoveId, size: number) => { noise(size ? 'buy' : 'undo'); navigator.vibrate?.(size ? 12 : 6); setPlan(old => ({ ...old, moves: { ...old.moves, [id]: size } })); if (now?.move === id && size) { setStep(step + 1); if (!TOUR[step + 1]?.move) setTimeout(() => setOpen(null), 700); } };
  const run = () => { setOpen(null); setTouring(false); setTally({ jobs: 0, missed: 0, rival: 0, full: 0, month: 0 }); setCaption(CAPTIONS.start!); setPhase('running'); noise('open');
    const finish = () => { setPhase('results'); requestAnimationFrame(() => document.getElementById('results-title')?.focus({ preventScroll: true })); };
    if (!town.current) return finish(); town.current.focus(null); town.current.speed = fast ? 2.5 : 1;
    town.current.play(report, beat => { setTally(beat.tally); if (beat.kind === 'end') return finish(); if (beat.first && CAPTIONS[beat.kind]) setCaption(CAPTIONS[beat.kind]!); if (beat.kind === 'job' || beat.kind === 'missed' || beat.kind === 'rival') noise(beat.kind); if (beat.kind === 'full') noise('missed'); }); };
  const again = () => { setPlan(emptyPlan()); setPhase('plan'); town.current?.setSeason('winter'); town.current?.focus(null); };
  const month = ['January', 'February', 'March'][tally.month];

  return <div className={`town phase-${phase}${flat ? ' is-flat' : ''}`} onKeyDown={event => { if (event.key === 'Escape' && open) close(); }}>
    <canvas ref={canvas} aria-hidden="true" />
    <div className="town-ui">
      {phase === 'title' && <main className="title"><h1><span>Marketing</span> <span>Campaign</span> <span>Simulator</span></h1><p>{TAGLINE}.</p>
        <button className="chunk big" disabled={!ready} onClick={() => { noise('win'); setPhase('plan'); }}>{ready ? 'Start your year' : 'Building the town…'}</button><small>Free and educational. No account.</small></main>}

      {phase !== 'title' && phase !== 'results' && <header className="hud">
        <h1 className="sr-only">{GAME_NAME}: winter</h1>
        <div className="purse"><Icon id="coin" size={34} /><span><small>Budget left</small><b>{money(shownLeft)}</b></span></div>
        <dl><div><dt className="sr-only">Rating</dt><dd className="gold"><Icon id="star" size={18} />{stars(state.trust).toFixed(1)}</dd></div><div><dt className="sr-only">Past customers</dt><dd><Icon id="people" size={18} />{Math.round(state.customers)}</dd></div></dl>
        <button className="round" aria-pressed={!quiet} aria-label="Sound" onClick={() => { sound.on = quiet; setQuiet(!quiet); noise('tap'); }}><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M3 9v6h4l6 5V4L7 9z" fill="currentColor" />{quiet ? <path d="m16 9 6 6m0-6-6 6" stroke="currentColor" strokeWidth="2.500" strokeLinecap="round" /> : <path d="M16 8.500a5 5 0 0 1 0 7M18.500 5.500a9 9 0 0 1 0 13" fill="none" stroke="currentColor" strokeWidth="2.500" strokeLinecap="round" />}</svg></button>
      </header>}

      {phase === 'plan' && <main>
        <div className="marks" hidden={Boolean(open)}>{PLACE_IDS.map(id => { const count = PLACE[id].moves.filter(move => move === 'price' ? plan.price !== 'same' : plan.moves[move]).length;
          return <button key={id} ref={element => { marks.current[id] = element; }} className={`mark${goal === id ? ' is-target' : ''}`} hidden={Boolean(now && !now.start && goal !== id)} onClick={() => show(id)}><Icon id={PLACE[id].icon} size={30} /><span>{PLACE[id].name}</span>{count > 0 && <i aria-label={`${count} chosen`}>{count}</i>}</button>; })}</div>
        {open && <section className="sheet" ref={sheet} tabIndex={-1} aria-labelledby="sheet-title"><header><div><h2 id="sheet-title">{PLACE[open].name}</h2><p>{PLACE[open].line}</p></div><button className="round" aria-label="Back to the town" onClick={close}><svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeWidth="3.500" strokeLinecap="round" /></svg></button></header>
          <ul>{PLACE[open].moves.map(id => id === 'price' ? <PriceCard key={id} value={plan.price} onChange={price => { noise('tap'); setPlan({ ...plan, price }); }} /> : <MoveCard key={id} id={id} size={plan.moves[id] ?? 0} left={left} target={now?.move === id} onChange={size => choose(id, size)} />)}</ul></section>}
        {now && !(open && now.next) && <Guide key={step} mood={now.mood} high={Boolean(open)} next={now.next} onNext={() => { noise('tap'); setStep(step + 1); }} onSkip={now.start || open ? undefined : () => { noise('tap'); setTouring(false); }}>{now.say(left)}</Guide>}
        {!open && (!now || now.start) && <div className="launch"><button className={`chunk big${now?.start ? ' is-target' : ''}`} onClick={run}>Run the winter</button></div>}
      </main>}

      {phase === 'running' && <main className="live"><Guide mood={caption.mood}>{caption.text}</Guide>
        <div className="score-strip"><div className="months" role="img" aria-label={month}>{['January', 'February', 'March'].map((name, i) => <span key={name} className={i <= tally.month ? 'is-in' : ''}>{name}</span>)}</div>
          <dl><div className="jobs"><dt>Jobs done</dt><dd>{tally.jobs}</dd></div><div className="rival"><dt>Chose someone else</dt><dd>{tally.rival}</dd></div><div className="missed"><dt>Rang out</dt><dd>{tally.missed}</dd></div>{report.turnedAway >= 1 && <div className="full"><dt>Turned away</dt><dd>{tally.full}</dd></div>}</dl>
          <div className="live-row"><button className="quiet dark" aria-pressed={fast} onClick={() => { setFast(!fast); if (town.current) town.current.speed = fast ? 1 : 2.5; }}>{fast ? 'Normal speed' : 'Speed up'}</button><button className="quiet dark" onClick={() => town.current?.finish()}>Skip to the results</button></div></div></main>}

      {phase === 'results' && <main><Results plan={plan} report={report} still={still} onAgain={again} onNext={() => { noise('win'); town.current?.setSeason('spring'); town.current?.focus(null); setPhase('next'); }} /></main>}

      {phase === 'next' && <main className="after"><div className="after-card"><Truck mood="glad" /><h2>Spring is here</h2><p>This preview of the new look ends after winter. The rest of the year plays out the same way, with news to answer and results that build on each other.</p><button className="chunk" onClick={again}>Play winter again</button><Link className="quiet dark" href="/simulate">Play the full year in the current version</Link></div></main>}
    </div>
  </div>;
}
