import {
  buildStrategySummaryLine,
  canContinuePlayStep,
  canContinueSetup,
  canContinueSetupScreen,
  canContinueStrategy,
  canContinueStrategyScreen,
  DEFAULT_SCENARIO_ID,
  formatSetupDefaultsSummary,
  legacyPathOpensPlay,
  nextPlayStep,
  PLAY_STEPS,
  previousPlayStep,
  RECOMMENDED_BUDGET_ALLOCATION,
  SETUP_SCREEN_COUNT,
} from "../playSteps";

describe("play step order", () => {
  test("lists the eleven approved steps in order", () => {
    expect(PLAY_STEPS).toEqual([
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
    ]);
  });

  test("setup uses two screens with challenger as the default scenario", () => {
    expect(SETUP_SCREEN_COUNT).toBe(2);
    expect(DEFAULT_SCENARIO_ID).toBe("challenger");
    expect(formatSetupDefaultsSummary()).toBe(
      "Defaults applied: Monogram Plate · 35% Brand / 40% Demand / 25% Conversion",
    );
  });

  test("moves forward one step and stops after the final menu", () => {
    expect(nextPlayStep("q1-plan")).toBe("q1-review");
    expect(nextPlayStep("final-menu")).toBeNull();
  });

  test("moves back one step and stops before setup", () => {
    expect(previousPlayStep("q2-review")).toBe("q2-plan");
    expect(previousPlayStep("q2-plan")).toBe("q1-review");
    expect(previousPlayStep("setup")).toBeNull();
  });
});

const openQuarter = {
  tacticCount: 1,
  spend: 1000,
  quarterBudget: 125000,
  wildcardPresented: false,
  wildcardAnswered: false,
};

describe("continue gates", () => {
  test("recommended budget allocation sums to 100 with 35/40/25 split", () => {
    expect(RECOMMENDED_BUDGET_ALLOCATION).toEqual({
      brandAwareness: 35,
      leadGeneration: 40,
      conversionOptimization: 25,
    });
    const total = Object.values(RECOMMENDED_BUDGET_ALLOCATION).reduce((sum, v) => sum + v, 0);
    expect(total).toBe(100);
  });

  test("setup requires scenario, company, logo, and a 100% budget allocation", () => {
    expect(canContinueSetup({
      scenarioId: "challenger",
      companyName: "Guided Demo Co.",
      logoStyle: "monogram",
      hasBudgetAllocation: true,
      budgetTotal: 100,
    })).toBe(true);
    expect(canContinueSetupScreen(1, {
      scenarioId: "challenger",
      companyName: "",
      logoStyle: "monogram",
      hasBudgetAllocation: true,
      budgetTotal: 100,
    })).toBe(true);
    expect(canContinueSetupScreen(2, {
      scenarioId: "challenger",
      companyName: "",
      logoStyle: "monogram",
      hasBudgetAllocation: true,
      budgetTotal: 100,
    })).toBe(false);
    expect(canContinueSetup({
      scenarioId: "challenger",
      companyName: "Guided Demo Co.",
      logoStyle: "monogram",
      hasBudgetAllocation: true,
      budgetTotal: 90,
    })).toBe(false);
    expect(canContinueSetup({
      scenarioId: null,
      companyName: "",
      logoStyle: null,
      hasBudgetAllocation: false,
    })).toBe(false);
  });

  test("strategy requires audience, positioning, and one channel", () => {
    expect(canContinueStrategy({
      targetAudience: "Young professionals",
      brandPositioning: "Innovation",
      channelCount: 1,
    })).toBe(true);
    expect(canContinueStrategyScreen(1, {
      targetAudience: "Young professionals",
      brandPositioning: "",
      channelCount: 0,
    })).toBe(true);
    expect(canContinueStrategyScreen(2, {
      targetAudience: "Young professionals",
      brandPositioning: "",
      channelCount: 0,
    })).toBe(false);
    expect(canContinueStrategy({
      targetAudience: "",
      brandPositioning: "Innovation",
      channelCount: 1,
    })).toBe(false);
  });

  test("a quarter plan requires a tactic inside budget", () => {
    expect(canContinuePlayStep("q1-plan", openQuarter)).toBe(true);
    expect(canContinuePlayStep("q1-plan", { ...openQuarter, tacticCount: 0 })).toBe(false);
    expect(canContinuePlayStep("q1-plan", { ...openQuarter, spend: 200000 })).toBe(false);
  });

  test("a presented wildcard must be answered", () => {
    expect(canContinuePlayStep("q2-plan", {
      ...openQuarter,
      wildcardPresented: true,
      wildcardAnswered: false,
    })).toBe(false);
    expect(canContinuePlayStep("q2-plan", {
      ...openQuarter,
      wildcardPresented: true,
      wildcardAnswered: true,
    })).toBe(true);
  });

  test("review and the final menu can continue without tactics", () => {
    expect(canContinuePlayStep("q1-review")).toBe(true);
    expect(canContinuePlayStep("final-menu")).toBe(false);
  });
});

describe("legacy paths", () => {
  test("quarter and CRM paths belong to the play screen", () => {
    expect(legacyPathOpensPlay("/sim/q3")).toBe(true);
    expect(legacyPathOpensPlay("/sim/campaigns")).toBe(true);
    expect(legacyPathOpensPlay("/sim/pipeline")).toBe(true);
    expect(legacyPathOpensPlay("/sim/analytics")).toBe(true);
    expect(legacyPathOpensPlay("/sim/play")).toBe(false);
    expect(legacyPathOpensPlay("/sim")).toBe(false);
  });

  test("a nested debrief path also opens play", () => {
    expect(legacyPathOpensPlay("/sim/q2/debrief")).toBe(true);
  });
});

import { createInitialSimulationContext } from "../simMachine";
import { mergeSimulationContext } from "../simulationHydration";

test("hydration keeps a saved play step and rejects an unknown one", () => {
  const base = createInitialSimulationContext();
  expect(base.playStep).toBe("setup");
  const kept = mergeSimulationContext(base, { playStep: "q2-plan" });
  expect(kept.playStep).toBe("q2-plan");
  const reset = mergeSimulationContext(base, { playStep: "not-a-step" as never });
  expect(reset.playStep).toBe("setup");
});

test("strategy summary line shows company, scenario, budget, and split", () => {
  const hydrated = mergeSimulationContext(createInitialSimulationContext(), {
    scenarioId: "challenger",
    totalBudget: 500000,
    strategy: {
      companyName: "Northstar Systems",
      logoStyle: "monogram",
      budgetAllocation: { ...RECOMMENDED_BUDGET_ALLOCATION },
    },
  });
  expect(buildStrategySummaryLine(hydrated)).toBe(
    "Northstar Systems · The Challenger Brand · $500,000 · 35/40/25",
  );
});
