'use client';

import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

export type SelectableOptionState = {
  selected?: boolean;
  disabled?: boolean;
  overBudgetBy?: number;
};

export function selectableOptionSurfaceClass({
  selected = false,
  disabled = false,
  overBudgetBy = 0,
}: SelectableOptionState): string {
  const isOverBudget = !selected && overBudgetBy > 0;
  const isDisabled = !selected && (disabled || isOverBudget);

  if (selected) {
    return 'border border-[#0a0a0a] bg-[#0a0a0a] text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d5fbf] focus-visible:ring-offset-2';
  }

  if (isDisabled) {
    return 'border border-transparent bg-[#f2f4f7] text-[#6b6b6b] cursor-not-allowed';
  }

  return 'border border-[#e6e6e6] bg-white text-[#0a0a0a] hover:border-[#0a0a0a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1d5fbf] focus-visible:ring-offset-2';
}

export function SelectableOption({
  selected = false,
  disabled = false,
  overBudgetBy = 0,
  onClick,
  children,
  trailing,
  className,
}: SelectableOptionState & {
  onClick?: () => void;
  children: ReactNode;
  trailing?: ReactNode;
  className?: string;
}) {
  const isOverBudget = !selected && overBudgetBy > 0;
  const isDisabled = !selected && (disabled || isOverBudget);

  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={isDisabled}
      onClick={onClick}
      className={cn(
        'flex w-full items-start justify-between gap-3 rounded-xl px-4 py-3.5 text-left transition-colors',
        selectableOptionSurfaceClass({ selected, disabled: isDisabled, overBudgetBy }),
        className,
      )}
    >
      <div className="min-w-0 flex-1">{children}</div>
      <div className="flex shrink-0 items-center gap-2 self-center">
        {isOverBudget ? (
          <span className="font-mono text-xs font-medium tabular-nums text-[#6b6b6b]">
            Over by ${overBudgetBy.toLocaleString()}
          </span>
        ) : null}
        {trailing}
        {selected ? <Check className="h-4 w-4 shrink-0 text-white" aria-hidden /> : null}
      </div>
    </button>
  );
}
