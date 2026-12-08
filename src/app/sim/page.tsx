'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { hasResumableSavedRun } from '@/components/simulation/SimulationProvider';
import { useSimulation } from '@/hooks/useSimulation';

const SAVED_RUN_KEY = 'cmo-sim-state-v2';

const STEP_LABELS: Record<string, string> = {
  setup: 'Setup',
  strategy: 'Strategy',
  'q1-plan': 'Q1 plan',
  'q1-review': 'Q1 review',
  'q2-plan': 'Q2 plan',
  'q2-review': 'Q2 review',
  'q3-plan': 'Q3 plan',
  'q3-review': 'Q3 review',
  'q4-plan': 'Q4 plan',
  'q4-review': 'Q4 review',
  'final-menu': 'Final menu',
};

type SavedTactic = { name?: string; cost?: number };
type SavedRun = {
  playStep?: string;
  totalBudget?: number;
  remainingBudget?: number;
  strategy?: { companyName?: string };
  kpis?: { revenue?: number; profit?: number };
  quarters?: Record<string, { tactics?: SavedTactic[]; bigBetMade?: { name?: string }; talentHired?: { name?: string }[] }>;
};

function readSavedRun(): SavedRun | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SAVED_RUN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed as SavedRun;
  } catch {
    return null;
  }
}

function money(value: number | undefined) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  const rounded = Math.round(value);
  const body = Math.abs(rounded).toLocaleString();
  return rounded < 0 ? `-$${body}` : `$${body}`;
}

function quarterKey(step: string | undefined) {
  if (!step) return null;
  const match = step.match(/^q([1-4])/);
  return match ? `Q${match[1]}` : null;
}

function RunLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-6 border-t border-[var(--line)] py-3">
      <dt className="text-sm text-[var(--ink-soft)]">{label}</dt>
      <dd className="text-right font-mono text-sm tabular-nums text-[var(--ink)]">{value}</dd>
    </div>
  );
}

export default function SimulationIndexPage() {
  const router = useRouter();
  const { send } = useSimulation();
  const [saved, setSaved] = useState<SavedRun | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setSaved(readSavedRun());
    setReady(true);
  }, []);

  const canResume = ready && hasResumableSavedRun(saved);
  const step = saved?.playStep;
  const stepLabel = step ? STEP_LABELS[step] ?? step : null;
  const company = saved?.strategy?.companyName?.trim() || 'Unnamed company';
  const quarter = quarterKey(step);
  const quarterState = quarter && saved?.quarters ? saved.quarters[quarter] : undefined;
  const tactics = quarterState?.tactics ?? [];
  const moves = tactics.map((tactic) => tactic.name).filter((name): name is string => Boolean(name));
  const quarterSpend = tactics.reduce((sum, tactic) => sum + (tactic.cost || 0), 0);
  const quarterBudget = typeof saved?.totalBudget === 'number' ? Math.floor(saved.totalBudget / 4) : undefined;
  const quarterReserve = typeof quarterBudget === 'number' ? quarterBudget - quarterSpend : undefined;
  const hire = quarterState?.talentHired?.[0]?.name;
  const bet = quarterState?.bigBetMade?.name;
  const figure = quarter ? quarterReserve : saved?.remainingBudget;
  const figureLabel = quarter ? `${quarter} reserve` : 'Reserve';

  const onResume = () => {
    router.push('/sim/play');
  };

  const onStartNew = () => {
    window.localStorage.removeItem(SAVED_RUN_KEY);
    send({ type: 'RESTART_SIMULATION' });
    send({ type: 'SET_PLAY_STEP', playStep: 'setup' });
    setSaved(null);
    router.push('/sim/play');
  };

  return (
    <main className="cmo-board cmo-paper-grain min-h-screen bg-[var(--paper)] text-[var(--ink)]">
      <div className="bg-[var(--night)] text-[#f3ede2]">
        <div className="mx-auto w-full max-w-xl px-6 py-4">
          <p className="cmo-display text-lg leading-none">
            CMO <span className="italic text-[#ff8a6b]">Simulator</span>
          </p>
        </div>
      </div>
      <section className="mx-auto w-full max-w-xl px-6 py-12">
        <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--signal)]">{canResume ? 'Your year' : 'Home'}</p>
        <h1 className="cmo-display mt-3 text-4xl font-semibold leading-none">
          {canResume ? company : 'No year on this device'}
        </h1>
        {canResume ? (
          <>
            <p className="mt-6 text-sm text-[var(--ink-soft)]">{figureLabel}</p>
            <p className="mt-2 font-mono text-[30px] font-medium tabular-nums leading-none text-[var(--ledger)]">
              {money(figure)}
            </p>
            <p className="mt-3 text-sm leading-6 text-[var(--ink-soft)]">
              You left at {stepLabel}. Resume opens that step. Start new clears this run.
            </p>
            <dl className="mt-8">
              <RunLine label="Left at" value={stepLabel ?? '—'} />
              <RunLine label="Year budget" value={money(saved?.totalBudget)} />
              <RunLine label="Year reserve" value={money(saved?.remainingBudget)} />
              <RunLine label="Revenue so far" value={money(saved?.kpis?.revenue)} />
              <RunLine label="Profit so far" value={money(saved?.kpis?.profit)} />
              <RunLine label={quarter ? `${quarter} moves` : 'Moves'} value={moves.length > 0 ? moves.join(', ') : 'None yet'} />
              {hire ? <RunLine label="Hire" value={hire} /> : null}
              {bet ? <RunLine label="Big bet" value={bet} /> : null}
            </dl>
          </>
        ) : (
          <p className="mt-4 max-w-md text-sm leading-6 text-[var(--ink-soft)]">
            A run is one year: setup, strategy, then four quarters. It stays on this device until you start a new one.
          </p>
        )}
        <div className="mt-8 flex flex-wrap gap-2">
          {canResume ? (
            <button
              type="button"
              onClick={onResume}
              className="inline-flex h-10 items-center rounded-md bg-[var(--signal)] px-5 text-sm font-medium text-[#fbf8f2] hover:bg-[var(--signal-deep)]"
            >
              Resume
            </button>
          ) : null}
          <button
            type="button"
            onClick={onStartNew}
            className={
              canResume
                ? "inline-flex h-10 items-center rounded-md bg-[var(--paper-deep)] px-5 text-sm font-medium text-[var(--ink)]"
                : "inline-flex h-10 items-center rounded-md bg-[var(--signal)] px-5 text-sm font-medium text-[#fbf8f2] hover:bg-[var(--signal-deep)]"
            }
          >
            Start new
          </button>
        </div>
      </section>
    </main>
  );
}
