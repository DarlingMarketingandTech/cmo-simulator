import Link from 'next/link';
import { Street } from '@/components/game/street';
import { GAME_NAME, TAGLINE } from '@/game/copy';
import { emptyPlan, playQuarter, start } from '@/game/model';

// The same company's first winter, with nothing done and with three fixes. Both come from the game's own model.
const setup = { level: 'normal', focus: 'urgent', seed: 8 } as const;
const before = playQuarter(start(setup), emptyPlan(), setup).report;
const after = playQuarter(start(setup), { ...emptyPlan(), moves: { phones: 1, reminders: 1, search: 1 } }, setup).report;

export default function Home() {
  return <div className="game home">
    <header className="bar"><b>{GAME_NAME}</b><span>{TAGLINE}</span></header>
    <main>
      <section className="hero">
        <div><h1>Light up the street.</h1>
          <p className="lede">Run a home services company for one year. Decide where the marketing money goes, then watch which windows light up and find out why the others stayed dark.</p>
          <p><Link className="go" href="/play">Play a year</Link></p>
          <p className="note">Free, about ten minutes, no account.</p></div>
        <div className="compare">
          <div><h2>One winter, no marketing</h2><Street report={before} still /></div>
          <div><h2>The same winter, three choices</h2><Street report={after} still /></div>
        </div>
      </section>
      <section className="learn"><h2>What you’ll find out</h2><dl>
        <div><dt>Why ads sometimes lose money</dt><dd>The same ad can pay off or burn cash. It depends on what happens after the phone rings.</dd></div>
        <div><dt>What pays now and what pays later</dt><dd>Reminders work this month. Reviews and local search take longer and keep going.</dd></div>
        <div><dt>When to stop</dt><dd>A full schedule wastes new calls. Spending the most never wins the year by itself.</dd></div></dl></section>
    </main>
    <footer className="foot"><p>A free learning resource from <a href="https://darlingmartech.com/">Darling MarTech</a>. The company and its results are made up, and the game doesn’t predict yours.</p></footer>
  </div>;
}
