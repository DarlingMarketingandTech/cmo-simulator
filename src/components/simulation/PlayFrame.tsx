"use client";

import { useState, type ReactNode } from "react";
import { previousPlayStep, type PlayStepId } from "@/lib/playSteps";

const RAIL: { label: string; steps: PlayStepId[] }[] = [
  { label: "Setup", steps: ["setup"] },
  { label: "Strategy", steps: ["strategy"] },
  { label: "Q1", steps: ["q1-plan", "q1-review"] },
  { label: "Q2", steps: ["q2-plan", "q2-review"] },
  { label: "Q3", steps: ["q3-plan", "q3-review"] },
  { label: "Q4", steps: ["q4-plan", "q4-review"] },
  { label: "Close", steps: ["final-menu"] },
];

function StepRail({ step }: { step: PlayStepId }) {
  const current = RAIL.findIndex((item) => item.steps.includes(step));
  return (
    <ol className="flex w-full items-center gap-1.5" aria-label="Where you are in the year">
      {RAIL.map((item, index) => {
        const state = index < current ? "done" : index === current ? "now" : "next";
        return (
          <li key={item.label} className="flex min-w-0 flex-1 flex-col gap-1.5" aria-current={state === "now" ? "step" : undefined}>
            <span
              className={
                state === "now"
                  ? "h-1 rounded-full bg-[var(--signal)]"
                  : state === "done"
                    ? "h-1 rounded-full bg-[#f3ede2]/70"
                    : "h-1 rounded-full bg-[#f3ede2]/15"
              }
            />
            <span
              className={
                state === "now"
                  ? "truncate font-mono text-[11px] uppercase tracking-[0.14em] text-[#ff8a6b]"
                  : "truncate font-mono text-[11px] uppercase tracking-[0.14em] text-[#f3ede2]/55"
              }
            >
              {item.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

const control =
  "inline-flex h-9 items-center justify-center rounded-md px-4 text-sm font-medium disabled:pointer-events-none disabled:opacity-40";

export function PlayFrame(props: {
  step: PlayStepId;
  title: string;
  canContinue: boolean;
  onBack: () => void;
  onContinue: () => void;
  onQuit: () => void;
  children: ReactNode;
}) {
  const backDisabled = previousPlayStep(props.step) === null;
  const [confirmQuit, setConfirmQuit] = useState(false);

  return (
    <div className="cmo-board flex min-h-screen flex-col bg-[var(--paper)] text-[var(--ink)]">
      <header className="bg-[var(--night)] text-[#f3ede2]">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-6 pb-4 pt-5">
          <p className="cmo-display text-lg leading-none">
            CMO <span className="italic text-[#ff8a6b]">Simulator</span>
          </p>
          <StepRail step={props.step} />
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 pb-28 pt-9">
        <h1 className="cmo-display text-4xl font-semibold leading-none">{props.title}</h1>
        <div className="mt-8">{props.children}</div>
      </main>
      <footer className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--line)] bg-[var(--paper)] px-6 py-3">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-3">
          <button type="button" className={`${control} bg-[var(--paper-deep)] text-[var(--ink)]`} onClick={props.onBack} disabled={backDisabled}>
            Back
          </button>
          <div className="flex items-center gap-2">
            {props.step === "final-menu" ? null : (
              <button
                type="button"
                className={`${control} bg-[var(--signal)] hover:bg-[var(--signal-deep)] text-white`}
                onClick={props.onContinue}
                disabled={!props.canContinue}
              >
                Continue
              </button>
            )}
            <button type="button" className={`${control} text-[var(--ink-soft)]`} onClick={() => setConfirmQuit(true)}>
              Quit
            </button>
          </div>
        </div>
      </footer>
      {confirmQuit ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-[var(--ink)]/50 p-4 sm:items-center">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="quit-simulation-title"
            className="w-full max-w-md rounded-lg border border-[var(--line)] bg-white p-5"
          >
            <h2 id="quit-simulation-title" className="text-base font-medium text-[var(--ink)]">
              Leave this step?
            </h2>
            <p className="mt-2 text-sm text-[var(--ink-soft)]">Your run stays on this device.</p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" className={`${control} bg-[var(--paper-deep)]`} onClick={() => setConfirmQuit(false)}>
                Cancel
              </button>
              <button
                type="button"
                className={`${control} bg-[var(--signal)] hover:bg-[var(--signal-deep)] text-white`}
                onClick={() => {
                  setConfirmQuit(false);
                  props.onQuit();
                }}
              >
                Leave
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
