export type PlayStepId =
  | "setup"
  | "strategy"
  | "q1-plan"
  | "q1-review"
  | "q2-plan"
  | "q2-review"
  | "q3-plan"
  | "q3-review"
  | "q4-plan"
  | "q4-review"
  | "final-menu";

export const PLAY_STEPS = [
  "setup",
  "strategy",
  "q1-plan",
  "q1-review",
  "q2-plan",
  "q2-review",
  "q3-plan",
  "q3-review",
  "q4-plan",
  "q4-review",
  "final-menu",
] as const satisfies readonly PlayStepId[];

export function nextPlayStep(step: PlayStepId): PlayStepId | null {
  const index = PLAY_STEPS.indexOf(step);
  if (index < 0 || index === PLAY_STEPS.length - 1) return null;
  return PLAY_STEPS[index + 1];
}

export function previousPlayStep(step: PlayStepId): PlayStepId | null {
  const index = PLAY_STEPS.indexOf(step);
  if (index <= 0) return null;
  return PLAY_STEPS[index - 1];
}

export interface PlayContinueInput {
  tacticCount: number;
  spend: number;
  quarterBudget: number;
  wildcardPresented: boolean;
  wildcardAnswered: boolean;
}

const PLAN_STEPS: readonly PlayStepId[] = ["q1-plan", "q2-plan", "q3-plan", "q4-plan"];

import type { SimulationContext } from "@/lib/simMachine";
import { getSimulationScenarioById } from "@/lib/config/simulationScenarios";

export type CompanyLogoStyle = "orb" | "badge" | "monogram";

export const SETUP_SCREEN_COUNT = 2;

export const DEFAULT_SCENARIO_ID = "challenger";

export const DEFAULT_COMPANY_LOGO_STYLE: CompanyLogoStyle = "monogram";

export const COMPANY_LOGO_STYLE_LABELS: Record<CompanyLogoStyle, string> = {
  orb: "Executive Orb",
  badge: "Ledger Badge",
  monogram: "Monogram Plate",
};

export function getCompanyLogoStyleLabel(style?: CompanyLogoStyle): string {
  return COMPANY_LOGO_STYLE_LABELS[style ?? DEFAULT_COMPANY_LOGO_STYLE];
}

export function isCompanyLogoStyle(value: unknown): value is CompanyLogoStyle {
  return value === "orb" || value === "badge" || value === "monogram";
}

export const RECOMMENDED_BUDGET_ALLOCATION = {
  brandAwareness: 35,
  leadGeneration: 40,
  conversionOptimization: 25,
} as const;

export interface SetupData {
  scenarioId: string | null;
  companyName: string;
  logoStyle: CompanyLogoStyle;
  budgetAllocation: {
    brandAwareness: number;
    leadGeneration: number;
    conversionOptimization: number;
  };
}

export const EMPTY_SETUP_DATA: SetupData = {
  scenarioId: null,
  companyName: "",
  logoStyle: DEFAULT_COMPANY_LOGO_STYLE,
  budgetAllocation: {
    brandAwareness: RECOMMENDED_BUDGET_ALLOCATION.brandAwareness,
    leadGeneration: RECOMMENDED_BUDGET_ALLOCATION.leadGeneration,
    conversionOptimization: RECOMMENDED_BUDGET_ALLOCATION.conversionOptimization,
  },
};

export function setupDataFromContext(context: SimulationContext): SetupData {
  const allocation = context.strategy.budgetAllocation;
  return {
    scenarioId: context.scenarioId ?? null,
    companyName: context.strategy.companyName ?? "",
    logoStyle: isCompanyLogoStyle(context.strategy.logoStyle)
      ? context.strategy.logoStyle
      : EMPTY_SETUP_DATA.logoStyle,
    budgetAllocation: {
      brandAwareness:
        typeof allocation?.brandAwareness === "number"
          ? allocation.brandAwareness
          : EMPTY_SETUP_DATA.budgetAllocation.brandAwareness,
      leadGeneration:
        typeof allocation?.leadGeneration === "number"
          ? allocation.leadGeneration
          : EMPTY_SETUP_DATA.budgetAllocation.leadGeneration,
      conversionOptimization:
        typeof allocation?.conversionOptimization === "number"
          ? allocation.conversionOptimization
          : EMPTY_SETUP_DATA.budgetAllocation.conversionOptimization,
    },
  };
}

export function buildSetupBrief(data: SetupData) {
  const scenario = getSimulationScenarioById(data.scenarioId);
  return {
    scenarioName: scenario?.name ?? "Awaiting selection",
    timeHorizon: scenario?.timeHorizon ?? "1-year",
    companyName: data.companyName.trim() || "Name not approved yet",
    logoStyle: data.logoStyle,
    logoStyleLabel: getCompanyLogoStyleLabel(data.logoStyle),
    budgetAllocation: { ...data.budgetAllocation },
  };
}

export function formatSetupDefaultsSummary(logoStyle?: CompanyLogoStyle): string {
  return `Defaults applied: ${getCompanyLogoStyleLabel(logoStyle)} · ${RECOMMENDED_BUDGET_ALLOCATION.brandAwareness}% Brand / ${RECOMMENDED_BUDGET_ALLOCATION.leadGeneration}% Demand / ${RECOMMENDED_BUDGET_ALLOCATION.conversionOptimization}% Conversion`;
}

export function buildStrategySummaryLine(context: SimulationContext): string {
  const scenario = getSimulationScenarioById(context.scenarioId ?? null);
  const company = context.strategy.companyName?.trim() || "Your company";
  const scenarioName = scenario?.name ?? "Selected scenario";
  const budget = `$${(context.totalBudget || scenario?.budget || 500000).toLocaleString()}`;
  const allocation = context.strategy.budgetAllocation;
  const brand = typeof allocation?.brandAwareness === "number"
    ? allocation.brandAwareness
    : RECOMMENDED_BUDGET_ALLOCATION.brandAwareness;
  const demand = typeof allocation?.leadGeneration === "number"
    ? allocation.leadGeneration
    : RECOMMENDED_BUDGET_ALLOCATION.leadGeneration;
  const conversion = typeof allocation?.conversionOptimization === "number"
    ? allocation.conversionOptimization
    : RECOMMENDED_BUDGET_ALLOCATION.conversionOptimization;
  return `${company} · ${scenarioName} · ${budget} · ${brand}/${demand}/${conversion}`;
}

export function canContinueSetup(input: {
  scenarioId: string | null;
  companyName: string;
  logoStyle: string | null;
  hasBudgetAllocation: boolean;
  budgetTotal?: number;
}): boolean {
  return Boolean(
    input.scenarioId
    && input.companyName.trim().length >= 2
    && input.logoStyle
    && input.hasBudgetAllocation
    && (input.budgetTotal === undefined || input.budgetTotal === 100),
  );
}

export function canContinueSetupScreen(
  screen: 1 | 2,
  input: {
    scenarioId: string | null;
    companyName: string;
    logoStyle: string | null;
    hasBudgetAllocation: boolean;
    budgetTotal?: number;
  },
): boolean {
  if (screen === 1) return Boolean(input.scenarioId);
  return canContinueSetup(input);
}

export function canContinueStrategy(input: {
  targetAudience: string;
  brandPositioning: string;
  channelCount: number;
}): boolean {
  return Boolean(
    input.targetAudience.trim()
    && input.brandPositioning.trim()
    && input.channelCount > 0,
  );
}

export function canContinueStrategyScreen(
  screen: 1 | 2 | 3,
  input: {
    targetAudience: string;
    brandPositioning: string;
    channelCount: number;
  },
): boolean {
  if (screen === 1) return Boolean(input.targetAudience.trim());
  if (screen === 2) return Boolean(input.brandPositioning.trim());
  return canContinueStrategy(input);
}

const LEGACY_PLAY_PREFIXES = [
  "/sim/setup",
  "/sim/strategy",
  "/sim/q1",
  "/sim/q2",
  "/sim/q3",
  "/sim/q4",
  "/sim/campaigns",
  "/sim/pipeline",
  "/sim/analytics",
  "/sim/debrief",
];

export function legacyPathOpensPlay(pathname: string): boolean {
  return LEGACY_PLAY_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function canContinuePlayStep(step: PlayStepId, input?: PlayContinueInput): boolean {
  if (step === "final-menu") return false;
  if (!PLAN_STEPS.includes(step)) return true;
  if (!input) return false;
  if (input.tacticCount < 1) return false;
  if (input.spend > input.quarterBudget) return false;
  if (input.wildcardPresented && !input.wildcardAnswered) return false;
  return true;
}
