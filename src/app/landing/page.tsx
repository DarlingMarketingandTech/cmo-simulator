"use client";

import Link from "next/link";
import type { CSSProperties } from "react";
import { MobileInstallPrompt } from "@/components/simulation/MobileInstallPrompt";

// How much of each quarter's budget is still unspent in the poster below.
// Decorative only: it shows the idea of a reserve draining, not a result.
const QUARTERS = [
  { label: "Q1", left: 0.42, note: "Plan the opening moves" },
  { label: "Q2", left: 0.64, note: "Read the review, shift spend" },
  { label: "Q3", left: 0.28, note: "A big bet or a hire" },
  { label: "Q4", left: 0.55, note: "Close the year" },
];

export default function LandingPage() {
  return (
    <main className="cmo-board cmo-paper-grain min-h-screen">
      <div className="bg-[var(--night)] text-[#f3ede2]">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-4">
          <p className="cmo-display text-lg leading-none">
            CMO <span className="italic text-[#ff8a6b]">Simulator</span>
          </p>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#f3ede2]/60">One year · four quarters</p>
        </div>
      </div>

      <section className="mx-auto grid w-full max-w-5xl gap-14 px-6 pb-20 pt-16 md:grid-cols-[1.1fr_0.9fr] md:items-end md:pt-24">
        <div className="min-w-0">
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[var(--signal)]">The board meets in twelve weeks</p>
          <h1 className="cmo-display mt-5 text-5xl font-semibold leading-[0.95] md:text-7xl">
            Spend the year.
            <br />
            <span className="italic text-[var(--signal)]">See what the budget did.</span>
          </h1>
          <p className="mt-7 max-w-md text-base leading-7 text-[var(--ink-soft)]">
            One run. Four quarters. Each move changes the reserve, and the review names what moved.
          </p>
          <div className="mt-10 flex flex-wrap items-center gap-4">
            <Link
              href="/sim"
              className="inline-flex h-12 items-center rounded-md bg-[var(--signal)] px-6 text-base font-medium text-[#fbf8f2] shadow-[0_6px_0_var(--signal-deep)] transition-transform hover:-translate-y-0.5 active:translate-y-1 active:shadow-[0_2px_0_var(--signal-deep)]"
            >
              Open the year
            </Link>
            <span className="text-sm text-[var(--ink-soft)]">Free to play. Your run stays on this device.</span>
          </div>
          <MobileInstallPrompt className="mt-8 max-w-md md:hidden" />
        </div>

        <figure aria-label="A year drawn as four quarterly budgets, each partly spent" className="rounded-xl bg-[var(--night)] p-6 text-[#f3ede2] shadow-[0_30px_60px_-30px_rgb(22_21_26/0.6)]">
          <div className="flex items-baseline justify-between">
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#f3ede2]/60">Reserve by quarter</p>
            <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-[#7fd1b0]">Ledger</p>
          </div>
          <div className="mt-6 grid h-52 grid-cols-4 items-end gap-3 border-b border-[#f3ede2]/20">
            {QUARTERS.map((quarter, index) => (
              <div key={quarter.label} className="relative h-full overflow-hidden rounded-t-md bg-[#f3ede2]/8">
                <div
                  className="cmo-drain absolute inset-0 rounded-t-md bg-gradient-to-t from-[#146b52] to-[#3fae86]"
                  style={{ "--left": quarter.left, "--delay": `${0.2 + index * 0.25}s` } as CSSProperties}
                />
              </div>
            ))}
          </div>
          <ol className="mt-3 grid grid-cols-4 gap-3">
            {QUARTERS.map((quarter) => (
              <li key={quarter.label}>
                <p className="cmo-display text-2xl font-semibold leading-none">{quarter.label}</p>
                <p className="mt-1.5 text-xs leading-4 text-[#f3ede2]/65">{quarter.note}</p>
              </li>
            ))}
          </ol>
        </figure>
      </section>

      <p className="mx-auto w-full max-w-5xl px-6 pb-10 text-sm text-[var(--ink-soft)]">
        A free learning resource from Darling MarTech.{' '}
        <a className="underline underline-offset-4" href="https://darlingmartech.com/">Visit darlingmartech.com</a>
      </p>
    </main>
  );
}
