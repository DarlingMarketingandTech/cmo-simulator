'use client';

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import {
  MobileSheet,
  MobileSheetContent,
  MobileSheetDismissButton,
  MobileSheetHeader,
  MobileSheetTitle,
} from '@/components/ui/mobile-sheet';
import { InfoTooltip } from '@/components/ui/InfoTooltip';
import { SelectableOption } from '@/components/ui/SelectableOption';
import {
  buildSetupBrief,
  DEFAULT_COMPANY_LOGO_STYLE,
  DEFAULT_SCENARIO_ID,
  EMPTY_SETUP_DATA,
  formatSetupDefaultsSummary,
  getCompanyLogoStyleLabel,
  isCompanyLogoStyle,
  RECOMMENDED_BUDGET_ALLOCATION,
  SETUP_SCREEN_COUNT,
  setupDataFromContext,
  type CompanyLogoStyle,
  type SetupData,
} from '@/lib/playSteps';
import { LogoGenerator } from '@/components/LogoGenerator';
import { useAuth } from '@/components/auth/AuthProvider';
import { usePageTracking, useSimulationTracking } from '@/hooks/useAnalytics';
import { useSimulation } from '@/hooks/useSimulation';
import { logger } from '@/lib/logger';
import { createInitialSimulationContext, type HydrationPatch, type SimulationContext } from '@/lib/simMachine';
import { saveSimulationSnapshot } from '@/lib/saveSimulationSnapshot';
import { recordSimulationEvent } from '@/lib/simulationTelemetry';
import { mergeSimulationContext } from '@/lib/simulationHydration';
import { resolveSimulationPath } from '@/lib/simulationRouting';
import {
  createDefaultUserProfileFormState,
  MARKETING_MATURITY_OPTIONS,
  PROFILE_ROLE_OPTIONS,
  SIMULATION_GOAL_OPTIONS,
  toggleGoal,
  type UserProfileFormState,
} from '@/lib/userProfile';
import { cn } from '@/lib/utils';
import {
  SIMULATION_SCENARIOS,
  type SimulationScenarioIconKey,
} from '@/lib/config/simulationScenarios';
import type { DifficultyLevel } from '@/types';
import type { LucideIcon } from 'lucide-react';
import {
  Building2,
  CircleCheckBig,
  LayoutGrid,
  Orbit,
  Rocket,
  Target,
  Wrench,
  Zap,
} from 'lucide-react';

const SCENARIO_CARD_ICONS: Record<SimulationScenarioIconKey, LucideIcon> = {
  target: Target,
  rocket: Rocket,
  zap: Zap,
};

// SetupData is imported from @/lib/playSteps

type SetupStepMeta = {
  label: string;
  title: string;
  summary: string;
  tooltip: string;
  popupTitle: string;
  popupDescription: string;
  nextAction: string;
  nextDetails: string[];
};

const STEP_META: SetupStepMeta[] = [
  {
    label: 'Operating Scenario',
    title: 'Choose your board context',
    summary: 'The scenario sets your budget, market pressure, and the type of leadership mandate you start under.',
    tooltip: 'Scenario selection defines the initial operating environment, starting budget, and the difficulty profile used throughout the simulation.',
    popupTitle: 'What happens after scenario selection?',
    popupDescription: 'Your scenario sets your starting budget and board mandate. Next, name your company and optionally customize your logo and budget split.',
    nextAction: 'Next, you will name the company and keep or customize defaults.',
    nextDetails: [
      'The chosen scenario locks the starting budget and board mandate.',
      'The recommended Challenger Brand scenario is pre-selected for first-time runs.',
    ],
  },
  {
    label: 'Company & Defaults',
    title: 'Name the company',
    summary: 'Name the business. Recommended logo and 35/40/25 budget split apply automatically unless you open advanced choices.',
    tooltip: 'When advanced choices stay hidden, the recommended 35/40/25 split and default Monogram Plate mark apply automatically.',
    popupTitle: 'What happens after setup is complete?',
    popupDescription: 'Setup saves your company, scenario, and budget split, then moves you directly into Strategy.',
    nextAction: 'Next, you will define audience, positioning, and primary channels.',
    nextDetails: [
      'Setup saves the workspace to local storage for the simulation provider.',
      'You move directly into Strategy with a one-line summary at the top.',
    ],
  },
];

const LOGO_STYLE_OPTIONS: Array<{
  id: CompanyLogoStyle;
  label: string;
  description: string;
  icon: LucideIcon;
}> = [
  {
    id: 'orb',
    label: getCompanyLogoStyleLabel('orb'),
    description: 'Rounded and polished. Best for software-forward or growth-stage brands.',
    icon: Orbit,
  },
  {
    id: 'badge',
    label: getCompanyLogoStyleLabel('badge'),
    description: 'Structured and stable. Good for service, operational, or institutional brands.',
    icon: LayoutGrid,
  },
  {
    id: 'monogram',
    label: getCompanyLogoStyleLabel('monogram'),
    description: 'Minimal and formal. Best when you want a sharper corporate identity.',
    icon: Building2,
  },
];

const BUDGET_GUIDANCE: Array<{
  key: keyof SetupData['budgetAllocation'];
  label: string;
  shortLabel: string;
  description: string;
  detail: string;
  accent: string;
  track: string;
}> = [
  {
    key: 'brandAwareness',
    label: 'Brand Formation',
    shortLabel: 'Brand',
    description: 'Long-term equity, memory structure, positioning, and category ownership.',
    detail: 'Higher investment here improves durable visibility and supports slower-burn growth bets.',
    accent: 'text-violet-300',
    track: 'accent-violet-400',
  },
  {
    key: 'leadGeneration',
    label: 'Demand Generation',
    shortLabel: 'Demand',
    description: 'Traffic, lead capture, pipeline creation, and market activation.',
    detail: 'Higher investment here biases the workspace toward near-term acquisition and opportunity creation.',
    accent: 'text-sky-300',
    track: 'accent-sky-400',
  },
  {
    key: 'conversionOptimization',
    label: 'Performance / Conversion',
    shortLabel: 'Conversion',
    description: 'Sales enablement, closing efficiency, retargeting, and revenue capture.',
    detail: 'Higher investment here favors efficiency, monetization, and lower-funnel execution.',
    accent: 'text-emerald-300',
    track: 'accent-emerald-400',
  },
];

function mapPreferredDifficultyToRuntime(
  preferred: UserProfileFormState['preferredDifficulty'],
): DifficultyLevel {
  switch (preferred) {
    case 'easy':
      return 'beginner';
    case 'hard':
      return 'advanced';
    default:
      return 'intermediate';
  }
}

function mapProfileFromApi(profile: Record<string, unknown> | null | undefined): UserProfileFormState {
  const rawGoals = profile?.selected_goals;
  const selectedGoals = Array.isArray(rawGoals)
    ? rawGoals.filter((goal): goal is string => typeof goal === 'string')
    : undefined;

  return {
    fullName: typeof profile?.full_name === 'string' ? profile.full_name : '',
    companyName: typeof profile?.company_name === 'string' ? profile.company_name : '',
    role:
      typeof profile?.role === 'string' && PROFILE_ROLE_OPTIONS.some((option) => option.value === profile.role)
        ? (profile.role as UserProfileFormState['role'])
        : 'cmo',
    marketingMaturity:
      typeof profile?.marketing_maturity === 'string' &&
      MARKETING_MATURITY_OPTIONS.some((option) => option.value === profile.marketing_maturity)
        ? (profile.marketing_maturity as UserProfileFormState['marketingMaturity'])
        : 'developing',
    selectedGoals:
      selectedGoals && selectedGoals.length > 0
        ? (selectedGoals as UserProfileFormState['selectedGoals'])
        : ['pipeline'],
    preferredDifficulty:
      typeof profile?.preferred_difficulty === 'string' &&
      ['easy', 'medium', 'hard'].includes(profile.preferred_difficulty)
        ? (profile.preferred_difficulty as UserProfileFormState['preferredDifficulty'])
        : 'medium',
  };
}

function formatBudget(value: number) {
  return `$${(value / 1_000_000).toFixed(1)}M`;
}

// EMPTY_SETUP_DATA, isCompanyLogoStyle, and setupDataFromContext are imported from @/lib/playSteps

function contextHasStoredSetup(context: SimulationContext) {
  const scenario = SIMULATION_SCENARIOS.find((entry) => entry.id === context.scenarioId);
  const allocation = context.strategy.budgetAllocation;
  const hasBudget = Boolean(
    allocation && Object.values(allocation).some((value) => typeof value === 'number' && value > 0),
  );
  return Boolean(
    scenario
    && context.strategy.companyName?.trim()
    && isCompanyLogoStyle(context.strategy.logoStyle)
    && hasBudget,
  );
}

export function SetupStep({
  stayOnPlay = false,
  screen,
  onScreenChange,
}: {
  stayOnPlay?: boolean;
  screen?: 1 | 2;
  onScreenChange?: (screen: 1 | 2) => void;
} = {}) {
  const router = useRouter();
  const { user } = useAuth();
  const { context, isReady, send } = useSimulation();
  const storedSetup = stayOnPlay && contextHasStoredSetup(context) ? setupDataFromContext(context) : null;
  const didRestoreSetup = useRef(storedSetup !== null);
  const [internalStep, setInternalStep] = useState<1 | 2>(storedSetup ? 2 : 1);
  const step: 1 | 2 = screen ?? internalStep;
  const [guideOpen, setGuideOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [profileExpanded, setProfileExpanded] = useState(false);
  const [showAdvancedChoices, setShowAdvancedChoices] = useState(() => {
    if (!storedSetup) return false;
    return (
      storedSetup.logoStyle !== DEFAULT_COMPANY_LOGO_STYLE
      || storedSetup.budgetAllocation.brandAwareness !== RECOMMENDED_BUDGET_ALLOCATION.brandAwareness
      || storedSetup.budgetAllocation.leadGeneration !== RECOMMENDED_BUDGET_ALLOCATION.leadGeneration
      || storedSetup.budgetAllocation.conversionOptimization !== RECOMMENDED_BUDGET_ALLOCATION.conversionOptimization
    );
  });
  const [data, setData] = useState<SetupData>(
    storedSetup ?? { ...EMPTY_SETUP_DATA, scenarioId: DEFAULT_SCENARIO_ID },
  );
  const [profileDraft, setProfileDraft] = useState<UserProfileFormState>(() => createDefaultUserProfileFormState());
  const [profileLoadState, setProfileLoadState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle');
  const [profileMessage, setProfileMessage] = useState<string | null>(null);

  usePageTracking();
  const { trackMilestone } = useSimulationTracking();

  const [hasSavedRun, setHasSavedRun] = useState(false);
  const [savedRunContext, setSavedRunContext] = useState<Partial<SimulationContext> | null>(null);
  const [savedRunPhase, setSavedRunPhase] = useState<string>('idle');

  const totalSteps = SETUP_SCREEN_COUNT;
  const progress = (step / totalSteps) * 100;
  const budgetTotal =
    data.budgetAllocation.brandAwareness +
    data.budgetAllocation.leadGeneration +
    data.budgetAllocation.conversionOptimization;
  const selectedScenario = SIMULATION_SCENARIOS.find((scenario) => scenario.id === data.scenarioId);
  const brief = buildSetupBrief(data);
  const stepMeta = STEP_META[step - 1] ?? STEP_META[0];

  useEffect(() => {
    if (!isReady) return;
    if (!context.strategy.companyName && data.companyName.trim()) {
      setData((current) => ({ ...current, companyName: current.companyName || data.companyName }));
    }
  }, [context.strategy.companyName, data.companyName, isReady]);

  useEffect(() => {
    if (!stayOnPlay || !isReady || didRestoreSetup.current) return;
    if (!contextHasStoredSetup(context)) return;
    if (data.companyName.trim()) {
      didRestoreSetup.current = true;
      return;
    }
    didRestoreSetup.current = true;
    const restored = setupDataFromContext(context);
    setData(restored);
    setShowAdvancedChoices(
      restored.logoStyle !== DEFAULT_COMPANY_LOGO_STYLE
      || restored.budgetAllocation.brandAwareness !== RECOMMENDED_BUDGET_ALLOCATION.brandAwareness
      || restored.budgetAllocation.leadGeneration !== RECOMMENDED_BUDGET_ALLOCATION.leadGeneration
      || restored.budgetAllocation.conversionOptimization !== RECOMMENDED_BUDGET_ALLOCATION.conversionOptimization,
    );
    setInternalStep(2);
    onScreenChange?.(2);
  }, [context, data.companyName, isReady, onScreenChange, stayOnPlay]);

  useEffect(() => {
    trackMilestone('setup_step_view', step, { step });
  }, [step, trackMilestone]);

  useEffect(() => {
    if (!user || stayOnPlay) return;

    void (async () => {
      try {
        const response = await fetch('/api/simulations/latest');
        if (!response.ok) return;
        const responseData = await response.json();
        if (responseData?.run?.context) {
          setHasSavedRun(true);
          setSavedRunContext(responseData.run.context as Partial<SimulationContext>);
          setSavedRunPhase(responseData.run.current_phase || 'idle');
        }
      } catch (error) {
        logger.error('Failed to load latest saved run', error);
      }
    })();
  }, [stayOnPlay, user]);

  useEffect(() => {
    if (user) return;
    setProfileLoadState('idle');
    setProfileMessage('Profile memory is optional for guests. Sign in anytime to sync these answers across runs.');
  }, [user]);

  useEffect(() => {
    if (!user) return;

    let isMounted = true;
    setProfileLoadState('loading');

    void (async () => {
      try {
        const response = await fetch('/api/profile');
        if (!response.ok) {
          throw new Error('Failed to load profile memory.');
        }
        const apiData = await response.json();
        const loadedProfile = mapProfileFromApi(apiData?.profile);
        if (!isMounted) return;
        setProfileDraft((current) => ({ ...current, ...loadedProfile }));
        setProfileLoadState('ready');
        setProfileMessage(null);
      } catch (error) {
        if (!isMounted) return;
        setProfileLoadState('error');
        setProfileMessage(error instanceof Error ? error.message : 'Profile memory could not be loaded.');
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [user]);

  useEffect(() => {
    if (!stayOnPlay || !isReady) return;
    const scenario = SIMULATION_SCENARIOS.find((entry) => entry.id === data.scenarioId);
    if (!scenario || !data.logoStyle) return;
    const companyName = data.companyName.trim();

    const allocation = context.strategy.budgetAllocation;
    const synced = context.scenarioId === scenario.id
      && context.strategy.companyName === companyName
      && context.strategy.logoStyle === data.logoStyle
      && context.totalBudget === scenario.budget
      && allocation?.brandAwareness === data.budgetAllocation.brandAwareness
      && allocation?.leadGeneration === data.budgetAllocation.leadGeneration
      && allocation?.conversionOptimization === data.budgetAllocation.conversionOptimization;
    if (synced) return;

    const hasTactics = (['Q1', 'Q2', 'Q3', 'Q4'] as const).some(
      (quarter) => context.quarters[quarter].tactics.length > 0,
    );

    send({
      type: 'HYDRATE_CONTEXT',
      context: {
        ...(context.simulationId ? { simulationId: context.simulationId } : { simulationId: crypto.randomUUID() }),
        startedAt: context.startedAt ?? new Date(),
        scenarioId: scenario.id,
        strategy: {
          companyName,
          guidedDemo: context.strategy.guidedDemo ?? false,
          industry: scenario.industry,
          logoStyle: data.logoStyle,
          targetAudience: context.strategy.targetAudience ?? '',
          brandPositioning: context.strategy.brandPositioning ?? '',
          primaryChannels: context.strategy.primaryChannels ?? [],
          budgetAllocation: data.budgetAllocation,
          marketLandscape: scenario.marketLandscape,
          timeHorizon: scenario.timeHorizon,
          difficulty: context.strategy.difficulty ?? mapPreferredDifficultyToRuntime(profileDraft.preferredDifficulty),
        },
        kpis: hasTactics ? context.kpis : scenario.startingKPIs,
        totalBudget: scenario.budget,
        remainingBudget: hasTactics ? context.remainingBudget : scenario.budget,
      },
    });
  }, [
    budgetTotal,
    context.kpis,
    context.quarters,
    context.remainingBudget,
    context.scenarioId,
    context.simulationId,
    context.startedAt,
    context.strategy,
    context.totalBudget,
    data.budgetAllocation,
    data.companyName,
    data.logoStyle,
    data.scenarioId,
    isReady,
    profileDraft.preferredDifficulty,
    send,
    stayOnPlay,
  ]);

  const navigateAfterHydration = (nextPath: string, preferredSnapshot?: Partial<SimulationContext>) => {
    if (typeof window === 'undefined') {
      router.push(nextPath);
      return;
    }

    const safePath = nextPath || '/sim/setup';
    const persistSnapshot = (snapshot: Partial<SimulationContext>) => {
      try {
        window.localStorage.setItem('cmo-sim-state-v2', JSON.stringify(snapshot));
      } catch (error) {
        logger.warn('Failed to persist hydrated snapshot before navigation', {
          error: error instanceof Error ? error.message : String(error),
        });
      }
    };

    const snapshot = preferredSnapshot
      ?? context
      ?? createInitialSimulationContext();
    persistSnapshot(snapshot);

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        router.push(safePath);
      });
    });
  };

  const toggleAdvancedChoices = () => {
    setShowAdvancedChoices((prev) => {
      const next = !prev;
      if (!next) {
        setData((current) => ({
          ...current,
          logoStyle: DEFAULT_COMPANY_LOGO_STYLE,
          budgetAllocation: { ...RECOMMENDED_BUDGET_ALLOCATION },
        }));
      }
      return next;
    });
  };

  const saveProfileMemory = async (runId: string) => {
    const profilePayload = {
      fullName: profileDraft.fullName.trim(),
      companyName: data.companyName.trim(),
      role: profileDraft.role,
      marketingMaturity: profileDraft.marketingMaturity,
      selectedGoals: profileDraft.selectedGoals,
      preferredDifficulty: profileDraft.preferredDifficulty,
      onboardingAnswers: {
        scenarioId: data.scenarioId,
        scenarioName: selectedScenario?.name ?? null,
        logoStyle: data.logoStyle,
        budgetAllocation: data.budgetAllocation,
        budgetTotal,
        runId,
      },
    };

    const response = await fetch('/api/profile', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(profilePayload),
    });

    if (!response.ok) {
      const body = await response.json().catch(() => null);
      throw new Error(body?.error || 'Failed to save profile memory.');
    }

    return response.json();
  };

  const _unusedSaveProfileMemory = saveProfileMemory;

  const launchGuidedDemo = () => {
    const runId = crypto.randomUUID();
    const demoScenario =
      SIMULATION_SCENARIOS.find((scenario) => scenario.id === 'challenger') || SIMULATION_SCENARIOS[0];
    const guidedDemoState: Partial<SimulationContext> = {
      simulationId: runId,
      startedAt: new Date(),
      scenarioId: demoScenario.id,
      strategy: {
        companyName: 'Guided Demo Co.',
        guidedDemo: true,
        industry: demoScenario.industry,
        logoStyle: DEFAULT_COMPANY_LOGO_STYLE,
        targetAudience: 'Young Professionals (25-35)',
        brandPositioning: 'Innovation & Technology',
        primaryChannels: ['digital', 'social', 'content'],
        budgetAllocation: {
          brandAwareness: RECOMMENDED_BUDGET_ALLOCATION.brandAwareness,
          leadGeneration: RECOMMENDED_BUDGET_ALLOCATION.leadGeneration,
          conversionOptimization: RECOMMENDED_BUDGET_ALLOCATION.conversionOptimization,
        },
        marketLandscape: demoScenario.marketLandscape,
        timeHorizon: demoScenario.timeHorizon,
        difficulty: 'intermediate',
      },
      kpis: demoScenario.startingKPIs,
      totalBudget: demoScenario.budget,
      remainingBudget: demoScenario.budget,
    };
    const hydratedDemoContext = mergeSimulationContext(
      createInitialSimulationContext(),
      guidedDemoState as HydrationPatch,
    );

    send({ type: 'HYDRATE_CONTEXT', context: guidedDemoState as HydrationPatch });
    const persistedGuidedDemoState = {
      ...guidedDemoState,
      strategy: { ...guidedDemoState.strategy },
      quarters: mergeSimulationContext(createInitialSimulationContext(), guidedDemoState as HydrationPatch).quarters,
    };
    localStorage.setItem('cmo-sim-state-v2', JSON.stringify(persistedGuidedDemoState));
    void (async () => {
      try {
        await saveSimulationSnapshot(hydratedDemoContext, 'setup', 'in_progress');
        await recordSimulationEvent({
          runId,
          eventType: 'guided_demo_started',
          phase: 'setup',
          payload: {
            scenarioId: demoScenario.id,
          },
        });
      } catch (error) {
        logger.error('Failed to persist guided demo setup', error);
      }
    })();
    if (stayOnPlay) {
      send({ type: 'SET_PLAY_STEP', playStep: 'strategy' });
      return;
    }
    navigateAfterHydration('/sim/strategy?demo=1', persistedGuidedDemoState);
  };

  const resumeSavedRun = () => {
    if (stayOnPlay || !savedRunContext) return;
    send({ type: 'HYDRATE_CONTEXT', context: savedRunContext as HydrationPatch });
    localStorage.setItem('cmo-sim-state-v2', JSON.stringify(savedRunContext));
    navigateAfterHydration(resolveSimulationPath(savedRunPhase));
  };

  const updateBudgetAllocation = (key: keyof SetupData['budgetAllocation'], value: number) => {
    setData((current) => ({
      ...current,
      budgetAllocation: {
        ...current.budgetAllocation,
        [key]: value,
      },
    }));
  };

  const completedSteps = STEP_META.slice(0, step - 1);
  const canShowLogoOptions = data.companyName.trim().length >= 2;
  const budgetLeader = useMemo(() => {
    return [...BUDGET_GUIDANCE].sort((a, b) => data.budgetAllocation[b.key] - data.budgetAllocation[a.key])[0];
  }, [data.budgetAllocation]);

  return (
    <div className="space-y-8">
      {stayOnPlay ? (
        <p className="text-sm text-[#6b6b6b]">
          {stepMeta.label}
          <span className="ml-3 font-mono tabular-nums text-[#0a0a0a]">
            {step} of {totalSteps}
          </span>
        </p>
      ) : null}
      {!stayOnPlay ? (
      <>
      <section className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.22em] text-slate-600">
              <Wrench className="h-3.5 w-3.5" />
              Executive calibration
            </div>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight text-slate-950 sm:text-3xl">Diagnose the operating context before tactics</h1>
            <p className="mt-2 text-sm text-slate-600">
              Each step captures board pressure, identity, and capital posture — the inputs leadership teams argue about before campaigns ship. Only what this step needs is shown.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" className="border-slate-200 bg-white text-slate-700" onClick={launchGuidedDemo}>
              Start Guided Demo Run
            </Button>
            {!stayOnPlay && hasSavedRun ? (
              <Button
                type="button"
                variant="outline"
                className="border-emerald-200 bg-emerald-50 text-emerald-900"
                onClick={resumeSavedRun}
                title="Restores your last cloud save and routes you to the saved phase (strategy or a quarter)."
              >
                Resume latest saved run
              </Button>
            ) : null}
          </div>
        </div>
        <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between text-sm font-semibold text-slate-800">
            <span>{stepMeta.label}</span>
            <span>Step {step} of {totalSteps}</span>
          </div>
          <Progress value={progress} className="mt-3 h-2.5 bg-slate-200" />
          <div className="mt-2 text-xs text-slate-500">{Math.round(progress)}% complete</div>
          <div className="mt-3 md:hidden">
            <Button type="button" variant="outline" className="w-full border-slate-200 bg-white text-slate-700" onClick={() => setReviewOpen(true)}>
              Open setup review
            </Button>
          </div>
        </div>
      </section>

      <section className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.22em] text-slate-600">
              Profile Memory
            </div>
            <h2 className="mt-3 text-xl font-semibold tracking-tight text-slate-950">Anchor the run to a real decision-maker</h2>
            <p className="mt-2 text-sm text-slate-600">
              {user
                ? 'Stored with your account so future sessions and debriefs stay grounded in role, maturity, and stated goals — without changing how quarters execute.'
                : 'Used immediately for this playthrough. Sign in later if you want these answers synced across future runs and debriefs.'}
            </p>
          </div>
          <div className="text-xs font-medium text-slate-500">
            {profileLoadState === 'loading'
              ? 'Loading saved profile...'
              : profileLoadState === 'ready'
                ? 'Profile memory ready'
                : profileLoadState === 'error'
                  ? 'Profile memory needs attention'
                  : 'Profile memory idle'}
          </div>
        </div>
        <div className="mt-4">
          <Button type="button" variant="outline" className="border-slate-200 bg-white text-slate-700" onClick={() => setProfileExpanded((prev) => !prev)}>
            {profileExpanded ? 'Hide profile memory' : 'Open profile memory'}
          </Button>
        </div>

        {profileMessage ? (
          <p className={cn('mt-3 rounded-2xl px-4 py-3 text-sm', profileLoadState === 'error' ? 'bg-rose-50 text-rose-800' : 'bg-emerald-50 text-emerald-800')}>
            {profileMessage}
          </p>
        ) : null}

        {profileExpanded ? (
        <>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <div>
            <Label htmlFor="profile-full-name" className="text-slate-700">Full name</Label>
            <Input
              id="profile-full-name"
              className="mt-2 bg-white border-slate-200 text-slate-900"
              value={profileDraft.fullName}
              onChange={(event: ChangeEvent<HTMLInputElement>) =>
                setProfileDraft((current) => ({ ...current, fullName: event.target.value }))
              }
              placeholder="Alex Morgan"
            />
          </div>

          <div>
            <Label htmlFor="profile-role" className="text-slate-700">Role / persona</Label>
            <select
              id="profile-role"
              className="mt-2 h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900"
              value={profileDraft.role}
              onChange={(event) =>
                setProfileDraft((current) => ({ ...current, role: event.target.value as UserProfileFormState['role'] }))
              }
            >
              {PROFILE_ROLE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <Label htmlFor="profile-maturity" className="text-slate-700">Marketing maturity</Label>
            <select
              id="profile-maturity"
              className="mt-2 h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900"
              value={profileDraft.marketingMaturity}
              onChange={(event) =>
                setProfileDraft((current) => ({
                  ...current,
                  marketingMaturity: event.target.value as UserProfileFormState['marketingMaturity'],
                }))
              }
            >
              {MARKETING_MATURITY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <Label htmlFor="profile-difficulty" className="text-slate-700">Preferred difficulty</Label>
            <select
              id="profile-difficulty"
              className="mt-2 h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900"
              value={profileDraft.preferredDifficulty}
              onChange={(event) =>
                setProfileDraft((current) => ({
                  ...current,
                  preferredDifficulty: event.target.value as UserProfileFormState['preferredDifficulty'],
                }))
              }
            >
              {[
                { value: 'easy', label: 'Easy' },
                { value: 'medium', label: 'Medium' },
                { value: 'hard', label: 'Hard' },
              ].map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4">
          <div className="flex items-center justify-between gap-3">
            <Label className="text-slate-700">Primary goals</Label>
            <span className="text-xs text-slate-500">Pick one or more</span>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {SIMULATION_GOAL_OPTIONS.map((goal) => {
              const isSelected = profileDraft.selectedGoals.includes(goal.value);
              return (
                <button
                  key={goal.value}
                  type="button"
                  className={cn(
                    'rounded-full border px-3 py-2 text-sm font-medium transition-colors',
                    isSelected
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
                  )}
                  onClick={() =>
                    setProfileDraft((current) => ({
                      ...current,
                      selectedGoals: toggleGoal(current.selectedGoals, goal.value),
                    }))
                  }
                >
                  {goal.label}
                </button>
              );
            })}
          </div>
        </div>
        </>
        ) : (
          <div className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-4 text-sm text-slate-600">
            Keep this collapsed if you want the setup flow to stay tighter on mobile. Open it when you want the run tied to role, goals, and preferred difficulty.
          </div>
        )}
      </section>
      </>
      ) : null}

      <div className={stayOnPlay ? "max-w-2xl" : "grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_320px]"}>
          <div key={step}>
            {step === 1 && (
              <Card className="overflow-hidden border-slate-200 bg-white shadow-sm">
                <CardHeader className="border-b border-slate-200 bg-slate-50/80">
                  <CardTitle className="text-xl font-semibold tracking-tight text-slate-950">Choose your operating scenario</CardTitle>
                  <CardDescription className="mt-2 text-sm leading-6 text-slate-600">
                    Recommended default is pre-selected. Pick a different scenario if you want a harder mandate or budget.
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-6">
                  <div className="grid gap-4 lg:grid-cols-3">
                    {SIMULATION_SCENARIOS.map((scenario) => {
                      const Icon = SCENARIO_CARD_ICONS[scenario.iconKey];
                      const isSelected = data.scenarioId === scenario.id;
                      const isRecommended = scenario.id === DEFAULT_SCENARIO_ID;

                      return (
                        <SelectableOption
                          key={scenario.id}
                          selected={isSelected}
                          className="h-full flex-col items-stretch rounded-2xl p-5"
                          onClick={() => setData((current) => ({ ...current, scenarioId: scenario.id }))}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className={cn('rounded-xl border p-2.5', isSelected ? 'border-white/15 bg-white/10 text-white' : scenario.color)}>
                              <Icon className="h-5 w-5" />
                            </div>
                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                              {isRecommended ? (
                                <Badge
                                  className={cn(
                                    'border px-2 py-0.5 text-xs font-semibold',
                                    isSelected
                                      ? 'border-white/20 bg-white/15 text-white'
                                      : 'border-slate-300 bg-slate-100 text-slate-800',
                                  )}
                                >
                                  Recommended
                                </Badge>
                              ) : null}
                              <Badge
                                className={cn(
                                  'border px-2 py-0.5 text-xs font-semibold uppercase tracking-wider',
                                  isSelected
                                    ? 'border-white/15 bg-white/10 text-white'
                                    : 'border-slate-200 bg-slate-50 text-slate-600',
                                )}
                              >
                                {scenario.difficulty}
                              </Badge>
                            </div>
                          </div>

                          <div className="mt-4">
                            <h3 className="text-lg font-semibold tracking-tight">{scenario.name}</h3>
                            <p className={cn('mt-2 text-sm leading-6', isSelected ? 'text-slate-200' : 'text-slate-600')}>
                              {scenario.description}
                            </p>
                          </div>

                          <div className={cn('mt-4 grid grid-cols-2 gap-3 rounded-xl border p-3', isSelected ? 'border-white/15 bg-white/5' : 'border-slate-200 bg-slate-50')}>
                            <div>
                              <div className={cn('text-xs font-semibold uppercase tracking-wider', isSelected ? 'text-slate-200' : 'text-slate-500')}>
                                Budget
                              </div>
                              <div className="mt-0.5 font-mono text-base font-semibold tabular-nums">{formatBudget(scenario.budget)}</div>
                            </div>
                            <div>
                              <div className={cn('text-xs font-semibold uppercase tracking-wider', isSelected ? 'text-slate-200' : 'text-slate-500')}>
                                Horizon
                              </div>
                              <div className="mt-0.5 text-base font-semibold">{scenario.timeHorizon}</div>
                            </div>
                          </div>
                        </SelectableOption>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            )}

            {step === 2 && (
              <Card className="overflow-hidden border-slate-200 bg-white shadow-sm">
                <CardHeader className="border-b border-slate-200 bg-slate-50/80">
                  <CardTitle className="text-xl font-semibold tracking-tight text-slate-950">Name your company</CardTitle>
                  <CardDescription className="mt-2 text-sm leading-6 text-slate-600">
                    Use the recommended name or enter your own. Logo style and budget split use tested defaults unless you open advanced choices.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6 p-6">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Label htmlFor="company-name" className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
                        Company name
                      </Label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="border-slate-200 bg-slate-50 text-slate-900 hover:bg-slate-100"
                        onClick={() => setData((current) => ({ ...current, companyName: 'Northstar Systems' }))}
                      >
                        {data.companyName.trim() === 'Northstar Systems' ? 'Using Northstar Systems' : 'Use recommended: Northstar Systems'}
                      </Button>
                    </div>
                    <Input
                      id="company-name"
                      placeholder="e.g., Northstar Systems, Apex Health"
                      value={data.companyName}
                      onChange={(event: ChangeEvent<HTMLInputElement>) => setData((current) => ({ ...current, companyName: event.target.value }))}
                      className="h-12 border-slate-200 bg-white text-base font-semibold text-slate-950 placeholder:text-slate-400"
                      autoFocus
                    />
                  </div>

                  <div className="space-y-4 border-t border-slate-200 pt-5">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-sm text-slate-600">
                        {showAdvancedChoices
                          ? 'Customizing logo style and budget split.'
                          : formatSetupDefaultsSummary(data.logoStyle)}
                      </p>
                      <Button type="button" variant="outline" className="border-slate-200" onClick={toggleAdvancedChoices}>
                        {showAdvancedChoices ? 'Hide advanced choices' : 'Show advanced choices'}
                      </Button>
                    </div>

                    {showAdvancedChoices ? (
                      <div className="space-y-6 pt-2">
                        {canShowLogoOptions ? (
                          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_240px]">
                            <div className="space-y-3">
                              <div className="text-sm font-semibold text-slate-900">Logo style</div>
                              {LOGO_STYLE_OPTIONS.map((option) => {
                                const Icon = option.icon;
                                const isSelected = data.logoStyle === option.id;
                                return (
                                  <SelectableOption
                                    key={option.id}
                                    selected={isSelected}
                                    onClick={() => setData((current) => ({ ...current, logoStyle: option.id }))}
                                  >
                                    <div className="flex items-center gap-3">
                                      <Icon className="h-5 w-5" />
                                      <div className="text-sm font-semibold">{option.label}</div>
                                    </div>
                                    <p className={cn('mt-1.5 text-sm', isSelected ? 'text-slate-200' : 'text-slate-600')}>{option.description}</p>
                                  </SelectableOption>
                                );
                              })}
                            </div>
                            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                              <div className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Preview</div>
                              <div className="mt-4 flex justify-center">
                                <LogoGenerator companyName={data.companyName} industry={selectedScenario?.industry || 'saas'} style={data.logoStyle} />
                              </div>
                            </div>
                          </div>
                        ) : (
                          <p className="text-sm text-slate-600">Enter at least 2 characters in company name to preview logo styles.</p>
                        )}

                        <div className="space-y-4 border-t border-slate-200 pt-5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <div className="text-sm font-semibold text-slate-900">Budget split</div>
                              <p className="text-xs text-slate-500">Current leader: {budgetLeader.shortLabel}</p>
                            </div>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="border-slate-200"
                              onClick={() =>
                                setData((current) => ({
                                  ...current,
                                  budgetAllocation: { ...RECOMMENDED_BUDGET_ALLOCATION },
                                }))
                              }
                            >
                              Reset to 35/40/25
                            </Button>
                          </div>

                          {BUDGET_GUIDANCE.map((item) => (
                            <div key={item.key} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4">
                              <div className="flex items-center justify-between gap-4">
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-semibold text-slate-950">{item.label}</span>
                                  <InfoTooltip iconOnly content={item.detail} />
                                </div>
                                <span className="font-mono text-lg font-semibold tabular-nums text-slate-950">
                                  {data.budgetAllocation[item.key]}%
                                </span>
                              </div>
                              <p className="mt-1 text-xs leading-5 text-slate-600">{item.description}</p>
                              <input
                                type="range"
                                min="0"
                                max="100"
                                value={data.budgetAllocation[item.key]}
                                onChange={(event) => updateBudgetAllocation(item.key, parseInt(event.target.value, 10))}
                                className="mt-3 h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-200 accent-slate-900"
                              />
                            </div>
                          ))}

                          <div className="rounded-xl border border-slate-200 bg-white p-4">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Allocation total</span>
                              <span className="font-mono text-xl font-semibold tabular-nums text-slate-950">{budgetTotal}%</span>
                            </div>
                            <div className={cn('mt-1 text-xs', budgetTotal === 100 ? 'text-emerald-700' : 'text-rose-700')}>
                              {budgetTotal === 100 ? 'Balanced at 100%' : 'Must total exactly 100%'}
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>

        {!stayOnPlay ? <aside className="hidden space-y-5 xl:block">
          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader className="pb-4">
              <CardTitle className="text-lg font-semibold tracking-tight text-slate-950">Conversation Summary</CardTitle>
              <CardDescription>Only committed answers from each step.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                <div className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Scenario</div>
                <div className="mt-2 text-sm font-semibold text-slate-950">
                  {selectedScenario ? selectedScenario.name : 'Awaiting selection'}
                </div>
                <div className="mt-1 text-sm text-slate-600">
                  {selectedScenario ? `${formatBudget(selectedScenario.budget)} annual budget` : 'Choose a board context to continue.'}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                <div className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Identity</div>
                <div className="mt-2 text-sm font-semibold text-slate-950">
                  {brief.companyName}
                </div>
                <div className="mt-1 text-sm text-slate-600">
                  {brief.logoStyleLabel}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                <div className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Budget posture</div>
                <div className="mt-2 space-y-2">
                  {BUDGET_GUIDANCE.map((item) => (
                    <div key={item.key} className="flex items-center justify-between text-sm text-slate-700">
                      <span>{item.shortLabel}</span>
                      <span className="font-semibold text-slate-950">{brief.budgetAllocation[item.key]}%</span>
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-slate-200 bg-white shadow-sm">
            <CardHeader className="pb-4">
              <CardTitle className="text-lg font-semibold tracking-tight text-slate-950">Step Rail</CardTitle>
              <CardDescription>Focused on the active decision only.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {STEP_META.map((item, index) => {
                const isComplete = index < step - 1;
                const isActive = index === step - 1;

                return (
                  <div
                    key={item.label}
                    className={cn(
                      'rounded-2xl border px-4 py-3',
                      isActive
                        ? 'border-slate-900 bg-slate-950 text-white'
                        : isComplete
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                          : 'border-slate-200 bg-slate-50/80 text-slate-600',
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <div className={cn('mt-0.5 rounded-full p-1', isActive ? 'bg-white/10' : isComplete ? 'bg-emerald-100' : 'bg-white')}>
                        <CircleCheckBig className={cn('h-4 w-4', isActive ? 'text-white' : isComplete ? 'text-emerald-700' : 'text-slate-400')} />
                      </div>
                      <div>
                        <div className="text-sm font-semibold">{item.label}</div>
                        <div className={cn('mt-1 text-xs leading-5', isActive ? 'text-slate-200' : isComplete ? 'text-emerald-800' : 'text-slate-500')}>
                          {isActive ? item.nextAction : isComplete ? 'Completed and committed to the workspace brief.' : item.summary}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              {completedSteps.length === 0 && (
                <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-3 text-sm text-slate-500">
                  No setup steps completed yet. Start with the operating scenario.
                </div>
              )}
            </CardContent>
          </Card>
        </aside> : null}
      </div>

      <Dialog open={guideOpen} onOpenChange={setGuideOpen}>
        <DialogContent className="max-w-2xl border-slate-200 bg-white text-slate-950">
          <DialogHeader>
            <DialogTitle className="text-2xl font-semibold tracking-tight">{stepMeta.popupTitle}</DialogTitle>
            <DialogDescription className="text-sm leading-6 text-slate-600">
              {stepMeta.popupDescription}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
              <div className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Immediate next action</div>
              <p className="mt-2 text-sm font-semibold text-slate-950">{stepMeta.nextAction}</p>
            </div>

            <div className="space-y-3">
              {stepMeta.nextDetails.map((detail) => (
                <div key={detail} className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4">
                  <CircleCheckBig className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <p className="text-sm leading-6 text-slate-600">{detail}</p>
                </div>
              ))}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <MobileSheet open={reviewOpen} onOpenChange={setReviewOpen}>
        <MobileSheetContent className="max-h-[82vh]">
          <MobileSheetHeader>
            <MobileSheetTitle>Setup review</MobileSheetTitle>
            <MobileSheetDismissButton />
          </MobileSheetHeader>
          <div className="space-y-4 overflow-y-auto px-5 pb-[calc(env(safe-area-inset-bottom)+18px)]">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
              <div className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Scenario</div>
              <div className="mt-2 text-sm font-semibold text-slate-950">{selectedScenario ? selectedScenario.name : 'Awaiting selection'}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
              <div className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Identity</div>
              <div className="mt-2 text-sm font-semibold text-slate-950">{data.companyName.trim() || 'Name not approved yet'}</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
              <div className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">Budget posture</div>
              <div className="mt-2 space-y-2">
                {BUDGET_GUIDANCE.map((item) => (
                  <div key={item.key} className="flex items-center justify-between text-sm text-slate-700">
                    <span>{item.shortLabel}</span>
                    <span className="font-semibold text-slate-950">{data.budgetAllocation[item.key]}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </MobileSheetContent>
      </MobileSheet>
    </div>
  );
}

export default SetupStep;
