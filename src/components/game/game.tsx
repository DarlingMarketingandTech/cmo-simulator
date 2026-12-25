"use client";

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { EVENT_COPY, FOCUS_COPY, GAME_NAME, GROUPS, LEVEL_COPY, MOVE_COPY, PRICE_COPY, rankFor } from '@/game/copy';
import { FIRST_SEED, LEVELS, MOVE_IDS, MOVES, QUARTERS, SOURCES, canBuy, emptyPlan, eventFor, moveCost, playYear, spendOf, stars,
  type FocusId, type GameEvent, type LevelId, type MoveId, type Plan, type PriceId, type Report, type Setup, type State } from '@/game/model';
import { explainQuarter, scoreYear, yearByMove, type Alternative } from '@/game/score';
import { Street } from './street';

const KEY = 'marketing-game-v1';
type Saved = { setup: Setup; plans: Plan[]; draft: Plan; view: 'plan' | 'review' | 'end' };

const money = (value: number) => `${Math.round(value) < 0 ? '−' : ''}$${Math.abs(Math.round(value)).toLocaleString('en-US')}`;
const about = (value: number) => money(Math.round(value / 100) * 100);
const whole = (value: number) => Math.round(value).toLocaleString('en-US');

/** A saved year is only trusted if it still plays. */
function load(): Saved | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Saved | null;
    if (!saved || !(saved.setup.level in LEVELS) || !(saved.setup.focus in FOCUS_COPY) || !['plan', 'review', 'end'].includes(saved.view)) return;
    const year = playYear(saved.setup, saved.plans);
    if (saved.view === 'plan' ? year.end.quarter > 3 : !saved.plans.length) return;
    if (typeof saved.draft.moves !== 'object') return;
    return saved;
  } catch { return undefined; }
}

function Choice<T extends string>({ legend, name, options, value, onChange }: { legend: string; name: string; options: { id: T; name: string; text: string }[]; value: T; onChange: (id: T) => void }) {
  return <fieldset className="pick"><legend>{legend}</legend>{options.map(option => <label key={option.id}>
    <input type="radio" name={name} checked={value === option.id} onChange={() => onChange(option.id)} />
    <span><b>{option.name}</b>{option.text}</span></label>)}</fieldset>;
}

function SetupScreen({ onStart }: { onStart: (setup: Setup) => void }) {
  const [level, setLevel] = useState<LevelId>('easy'), [focus, setFocus] = useState<FocusId>('urgent');
  return <section className="screen" aria-labelledby="screen-title">
    <h1 id="screen-title" tabIndex={-1}>You run a home services company.</h1>
    <p className="lede">Three trucks, 800 past customers and a phone that could ring more. You have one year and a marketing budget. Whatever you don’t spend carries over, and it counts as profit.</p>
    <Choice legend="Who do you want more of?" name="focus" value={focus} onChange={setFocus} options={(Object.keys(FOCUS_COPY) as FocusId[]).map(id => ({ id, ...FOCUS_COPY[id] }))} />
    <Choice legend="How is the company doing?" name="level" value={level} onChange={setLevel} options={(Object.keys(LEVEL_COPY) as LevelId[]).map(id => ({ id, ...LEVEL_COPY[id] }))} />
    <button className="go" onClick={() => onStart({ level, focus, seed: FIRST_SEED })}>Start in winter</button>
  </section>;
}

function EventCard({ event, value, left, onChange }: { event: GameEvent; value?: string; left: number; onChange: (id: string) => void }) {
  const copy = EVENT_COPY[event.id];
  const paid = event.choices.find(choice => choice.id === value)?.effect.cost ?? 0;
  return <fieldset className="event"><legend>{copy.title}</legend><p>{copy.text}</p>
    <div className="event-choices">{event.choices.map(choice => { const cost = choice.effect.cost ?? 0; return <label key={choice.id}>
      <input type="radio" name="event" checked={value === choice.id} disabled={value !== choice.id && cost > left + paid} onChange={() => onChange(choice.id)} />
      <span><b>{copy.choices[choice.id].name}</b><em>{cost ? money(cost) : 'Free'}</em>{copy.choices[choice.id].text}</span></label>; })}</div>
  </fieldset>;
}

function MoveRow({ id, state, size, left, tips, onChange }: { id: MoveId; state: State; size: number; left: number; tips: boolean; onChange: (size: number) => void }) {
  const copy = MOVE_COPY[id], own = !canBuy(state, id);
  return <li className={size ? 'move is-on' : 'move'}>
    <div className="move-text"><h3 id={`move-${id}`}>{copy.name}</h3><p>{copy.text}</p>{tips && !own && <p className="tip">{copy.tip}</p>}</div>
    {own ? <p className="move-done">{copy.once}</p> : <div className="sizes" role="radiogroup" aria-labelledby={`move-${id}`}>
      {MOVES[id].costs.map((cost, index) => <label key={cost}>
        <input type="radio" name={id} checked={size === index} disabled={index !== size && cost > left + moveCost(id, size)} onChange={() => onChange(index)} />
        <span>{copy.sizes[index]}{cost > 0 && <small>{money(cost)}</small>}</span></label>)}
    </div>}
  </li>;
}

function Gauges({ state, before }: { state: State; before?: State }) {
  const rows = [
    { label: 'Rating', value: `${stars(state.trust).toFixed(1)} stars`, change: before && state.trust - before.trust, small: 1 },
    { label: 'Past customers', value: whole(state.customers), change: before && state.customers - before.customers, small: 3 },
    { label: 'People who know your name', value: `${Math.round(state.awareness)} in 100`, change: before && state.awareness - before.awareness, small: 1 },
  ];
  return <dl className="gauges">{rows.map(row => <div key={row.label}><dt>{row.label}</dt><dd>{row.value}
    {row.change !== undefined && Math.abs(row.change) >= row.small && <i className={row.change > 0 ? 'up' : 'down'}>{row.change > 0 ? 'up' : 'down'}</i>}</dd></div>)}</dl>;
}

function PlanScreen({ setup, state, event, draft, setDraft, onRun }: { setup: Setup; state: State; event?: GameEvent; draft: Plan; setDraft: (plan: Plan) => void; onRun: () => void }) {
  const quarter = QUARTERS[state.quarter], spend = spendOf(draft, event), left = state.budget - spend;
  const needsAnswer = Boolean(event && !event.choices.some(choice => choice.id === draft.event));
  return <section className="screen" aria-labelledby="screen-title">
    <h1 id="screen-title" tabIndex={-1}>{quarter.name}: spend it or keep it</h1>
    <p className="lede">{quarter.months}. {['A steady start. Nothing you fix now is wasted later.', 'Work picks up.', 'The busiest months of the year.', 'Things slow down. What you built has to carry you.'][state.quarter]}</p>
    <Gauges state={state} />
    {event && <EventCard event={event} value={draft.event} left={left} onChange={id => setDraft({ ...draft, event: id })} />}
    {GROUPS.map(group => <div className="group" key={group.title}><h2>{group.title}</h2><ul>{group.moves.map(id => <MoveRow key={id} id={id} state={state} size={canBuy(state, id) ? draft.moves[id] ?? 0 : 0} left={left} tips={setup.level === 'easy'}
      onChange={size => setDraft({ ...draft, moves: { ...draft.moves, [id]: size } })} />)}</ul></div>)}
    <div className="group"><h2>Set your prices</h2><ul><li className={draft.price === 'same' ? 'move' : 'move is-on'}>
      <div className="move-text"><h3 id="move-price">Prices this quarter</h3><p>Lower prices win more jobs and earn less on every one.</p>{setup.level === 'easy' && <p className="tip">People forgive a higher price when your rating is strong.</p>}</div>
      <div className="sizes" role="radiogroup" aria-labelledby="move-price">{(Object.keys(PRICE_COPY) as PriceId[]).map(id => <label key={id}>
        <input type="radio" name="price" checked={draft.price === id} onChange={() => setDraft({ ...draft, price: id })} /><span>{PRICE_COPY[id].name}</span></label>)}</div>
    </li></ul></div>
    <div className="till">
      <p aria-live="polite"><b>{money(left)}</b> left of {money(state.budget)}</p>
      <button className="go" disabled={needsAnswer} onClick={onRun}>{needsAnswer ? 'Answer the news first' : `Run ${quarter.name.toLowerCase()}`}</button>
    </div>
  </section>;
}

function Path({ report }: { report: Report }) {
  const steps = [
    { n: money(report.spend), text: 'spent' }, { n: whole(report.callsTotal), text: 'new people called' }, { n: whole(report.answered), text: 'got an answer' },
    { n: whole(report.newJobs), text: 'became jobs' }, { n: whole(report.regularJobs), text: 'jobs from regulars' }, { n: money(report.profit), text: report.profit < 0 ? 'lost' : 'profit' },
  ];
  return <ol className="path">{steps.map(step => <li key={step.text}><b>{step.n}</b><span>{step.text}</span></li>)}</ol>;
}

function phrase(best: Alternative) {
  if (best.kind === 'price') return PRICE_COPY[best.price!].phrase;
  const copy = MOVE_COPY[best.id!];
  if (best.kind === 'drop') return best.size ? `less on ${copy.without}` : `skipping ${copy.name.toLowerCase()}`;
  return copy.sizes.length > 2 ? `the ${copy.sizes[best.size!].toLowerCase()} option for ${copy.without}` : copy.without;
}
/** The two or three plainest reasons this quarter went the way it did, biggest first. */
function reasons(report: Report, setup: Setup) {
  const perJob = (report.revenue - report.jobCosts) / Math.max(1, report.regularJobs + report.newJobs);
  const closeRate = report.booked / Math.max(1, report.answered), missed = (report.callsTotal - report.answered) * closeRate;
  const list = [
    { size: missed * perJob, text: `${whole(report.callsTotal - report.answered)} calls rang out. At the rate you win jobs, that’s about ${whole(missed)} jobs, or ${about(missed * perJob)}, that went to someone else.` },
    { size: report.turnedAway * perJob * 1.3, text: `Your crews were full, so ${whole(report.turnedAway)} jobs were turned away. Extra ads can’t help until you can do more work, and people who wait leave worse reviews.` },
    { size: report.reminderJobs * 290, text: `Reminders brought back ${whole(report.reminderJobs)} past customers. They already trust you, so they cost the least to win.` },
    { size: (report.slots - report.slotsUsed) * 60, text: `You had room for about ${whole((report.slots - report.slotsUsed))} more ${setup.focus === 'projects' ? 'small jobs' : 'jobs'}. Your trucks and office cost the same either way, so filled days are where profit comes from.` },
  ];
  return list.filter(item => item.size > 1200).sort((a, b) => b.size - a.size).slice(0, 2);
}

function ReviewScreen({ setup, plans, onNext }: { setup: Setup; plans: Plan[]; onNext: () => void }) {
  const quarter = plans.length - 1;
  const year = useMemo(() => playYear(setup, plans), [setup, plans]);
  const told = useMemo(() => explainQuarter(setup, year, plans, quarter), [setup, year, plans, quarter]);
  const report = year.reports[quarter], last = quarter === 3, name = QUARTERS[quarter].name;
  return <section className="screen" aria-labelledby="screen-title">
    <h1 id="screen-title" tabIndex={-1}>{name} {report.profit >= 0 ? 'made' : 'lost'} {money(Math.abs(report.profit))}</h1>
    <Street key={quarter} report={report} />
    <Path report={report} />
    <h2>Why it went that way</h2>
    <ul className="why">{reasons(report, setup).map(item => <li key={item.text}>{item.text}</li>)}</ul>
    {told.moves.length > 0 && <><h2>What each move did</h2>
      <div className="table"><table><thead><tr><th scope="col">Move</th><th scope="col">Cost</th><th scope="col">{last ? 'Profit it added' : `Added in ${name.toLowerCase()}`}</th>{!last && <th scope="col">By year end</th>}</tr></thead>
        <tbody>{told.moves.map(move => <tr key={move.id}><th scope="row">{MOVE_COPY[move.id].name}</th><td>{money(move.cost)}</td><td className={move.now < 0 ? 'neg' : 'pos'}>{about(move.now)}</td>{!last && <td className={move.byYearEnd < 0 ? 'neg' : 'pos'}>{about(move.byYearEnd)}</td>}</tr>)}</tbody></table></div>
      <p className="note">Each figure compares this quarter with the same quarter without that move, after paying for it.{!last && ' “By year end” assumes you do nothing new after this.'}</p></>}
    {told.best && <div className="ifonly"><h2>One different choice</h2><p>With everything else the same, <b>{phrase(told.best)}</b> would have left you about <b>{about(told.best.gain)}</b> better off by the end of the year.</p></div>}
    <h2>Where that leaves you</h2>
    <Gauges state={year.end} before={year.states[quarter]} />
    <button className="go" onClick={onNext}>{last ? 'See how the year went' : `Plan ${QUARTERS[quarter + 1].name.toLowerCase()}`}</button>
  </section>;
}

/** What a move leaves behind after the year is over. */
const LASTING: MoveId[] = ['reviews', 'website', 'local', 'trucks'];

function EndScreen({ setup, plans, onAgain }: { setup: Setup; plans: Plan[]; onAgain: (setup?: Setup) => void }) {
  const year = useMemo(() => playYear(setup, plans), [setup, plans]);
  const score = useMemo(() => scoreYear(setup, year), [setup, year]), moves = useMemo(() => yearByMove(setup, plans), [setup, plans]);
  const rank = rankFor(score.total), spent = year.reports.reduce((sum, report) => sum + report.spend, 0);
  const full = year.reports.filter(report => report.turnedAway >= 1).length;
  const top = Math.max(1, ...year.reports.map(report => Math.abs(report.profit)));
  return <section className="screen" aria-labelledby="screen-title">
    <p className="score"><b>{score.total}</b> out of 1,000</p>
    <h1 id="screen-title" tabIndex={-1}>{rank.name}</h1>
    <p className="lede">{rank.text}</p>
    <div className="verdict"><p>You spent <b>{money(spent)}</b> on marketing and running the company made <b>{money(year.profit)}</b>.</p>
      <p>With no marketing at all, the same company would have made <b>{money(score.quiet)}</b>. {score.gain >= 0
        ? <>After paying for everything, your marketing left you <b className="pos">{money(score.gain)}</b> ahead.</>
        : <>Your marketing left you <b className="neg">{money(-score.gain)}</b> behind.</>}</p></div>
    <ol className="bars">{year.reports.map((report, i) => <li key={i}><span>{QUARTERS[i].name}</span><i style={{ width: `${Math.abs(report.profit) / top * 100}%` }} className={report.profit < 0 ? 'neg' : ''} /><b>{money(report.profit)}</b></li>)}</ol>
    {moves.length > 0 && <><h2>What earned its keep</h2>
      <div className="table"><table><thead><tr><th scope="col">Move</th><th scope="col">Spent</th><th scope="col">Profit it added</th></tr></thead>
        <tbody>{moves.map(move => <tr key={move.id}><th scope="row">{MOVE_COPY[move.id].name}</th><td>{money(move.cost)}</td><td className={move.gain < 0 ? 'neg' : 'pos'}>{about(move.gain)}</td></tr>)}</tbody></table></div>
      <p className="note">Each figure compares your year with the same year without that move, after paying for it. The moves lean on each other, so they don’t add up to your total.{moves.some(move => move.gain < 0 && LASTING.includes(move.id)) && ' This table also stops in December. Reviews, the website, local search and lettered trucks keep working next year.'}{full > 0 && ` Your crews were full in ${full === 1 ? 'one quarter' : `${full} quarters`}, and calls you can’t serve add nothing.`}</p></>}
    <h2>How the score works</h2>
    <p>{score.profitPoints} of 700 points came from profit, compared with doing no marketing. {score.healthPoints} of 300 came from the shape you left the company in: its rating, past customers, how many people know its name and its place in local search. Sales alone earn nothing.</p>
    <Gauges state={year.end} before={year.states[0]} />
    <div className="again"><button className="go" onClick={() => onAgain(setup)}>Run this company again</button>
      <button className="plain" onClick={() => onAgain({ ...setup, seed: Math.floor(Math.random() * 1e6) + 100 })}>Same company, different events</button>
      <button className="plain" onClick={() => onAgain()}>Change the company or level</button></div>
  </section>;
}

export function Game() {
  const [saved, setSaved] = useState<Saved>(), [ready, setReady] = useState(false);
  const top = useRef<HTMLDivElement>(null), moved = useRef(false);
  useEffect(() => { setSaved(load()); setReady(true); }, []);
  const year = useMemo(() => saved && playYear(saved.setup, saved.plans), [saved]);
  const go = (next?: Saved) => {
    moved.current = true; setSaved(next);
    try { if (next) localStorage.setItem(KEY, JSON.stringify(next)); else localStorage.removeItem(KEY); } catch { /* Private windows can refuse storage; the game still plays. */ }
  };
  const step = saved ? `${saved.view}-${saved.plans.length}` : 'setup';
  // A new screen starts at its top, and a screen reader hears its title.
  useEffect(() => { if (!moved.current) return; window.scrollTo(0, 0); top.current?.querySelector<HTMLElement>('#screen-title')?.focus({ preventScroll: true }); }, [step]);
  const begin = (setup: Setup) => go({ setup, plans: [], draft: emptyPlan(), view: 'plan' });

  const state = year?.end, event = saved?.view === 'plan' && state ? eventFor(state, saved.setup, year!.events.flatMap(item => item ? [item.id] : [])) : undefined;
  const done = saved?.plans.length ?? 0;
  return <div className="game" ref={top}>
    <header className="bar"><Link href="/">{GAME_NAME}</Link>
      <ol aria-label="The year so far">{QUARTERS.map((quarter, i) => <li key={quarter.name} className={i < done ? 'done' : saved && i === done ? 'now' : ''} aria-current={saved && i === (saved.view === 'plan' ? done : done - 1) ? 'step' : undefined}>{quarter.name}</li>)}</ol></header>
    <main>{!ready ? <p className="screen">Opening the year…</p> : !saved || !state ? <SetupScreen onStart={begin} />
      : saved.view === 'plan' ? <PlanScreen setup={saved.setup} state={state} event={event} draft={saved.draft} setDraft={draft => go({ ...saved, draft })}
        onRun={() => { const moves = Object.fromEntries(MOVE_IDS.filter(id => saved.draft.moves[id] && canBuy(state, id)).map(id => [id, saved.draft.moves[id]]));
          go({ ...saved, plans: [...saved.plans, { ...saved.draft, moves, ...(event ? {} : { event: undefined }) }], view: 'review' }); }} />
      : saved.view === 'review' ? <ReviewScreen setup={saved.setup} plans={saved.plans} onNext={() => go({ ...saved, view: done === 4 ? 'end' : 'plan', draft: emptyPlan() })} />
      : <EndScreen setup={saved.setup} plans={saved.plans} onAgain={setup => setup ? begin(setup) : go()} />}</main>
    <footer className="foot"><p>An educational simulation with a made-up company. It simplifies real life and doesn’t predict your results. Your year is saved only in this browser.</p>
      <p>The starting cost of a call from a search ad (${SOURCES.searchCostPerLead.value}) comes from <a href={SOURCES.searchCostPerLead.href}>{SOURCES.searchCostPerLead.label}</a>. Profit without marketing is set near the {Math.round(SOURCES.netShare.value * 1000) / 10}% of sales in <a href={SOURCES.netShare.href}>{SOURCES.netShare.label}</a> on the first level. Everything else is a setting in the simulation.</p>
      <p>Made by <a href="https://darlingmartech.com/">Darling MarTech</a>.</p></footer>
  </div>;
}
