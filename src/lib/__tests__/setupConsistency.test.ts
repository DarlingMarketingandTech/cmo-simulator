import fs from "fs";
import path from "path";
import { SIMULATION_SCENARIOS } from "@/lib/config/simulationScenarios";
import {
  buildSetupBrief,
  buildStrategySummaryLine,
  COMPANY_LOGO_STYLE_LABELS,
  DEFAULT_COMPANY_LOGO_STYLE,
  DEFAULT_SCENARIO_ID,
  EMPTY_SETUP_DATA,
  formatSetupDefaultsSummary,
  getCompanyLogoStyleLabel,
  RECOMMENDED_BUDGET_ALLOCATION,
  SETUP_SCREEN_COUNT,
  setupDataFromContext,
  type CompanyLogoStyle,
} from "@/lib/playSteps";
import { createInitialSimulationContext } from "@/lib/simMachine";
import { mergeSimulationContext } from "@/lib/simulationHydration";

describe("setup consistency (Items 1-3 & Phase 1 B1)", () => {
  test("initial budget split matches the recommended 35/40/25 split and strategy summary reflects player split", () => {
    expect(SETUP_SCREEN_COUNT).toBe(2);
    expect(DEFAULT_SCENARIO_ID).toBe("challenger");
    expect(EMPTY_SETUP_DATA.budgetAllocation).toEqual(RECOMMENDED_BUDGET_ALLOCATION);
    expect(buildSetupBrief(EMPTY_SETUP_DATA).budgetAllocation).toEqual({
      brandAwareness: 35,
      leadGeneration: 40,
      conversionOptimization: 25,
    });
    expect(formatSetupDefaultsSummary()).toContain("35% Brand / 40% Demand / 25% Conversion");

    const customSplit = {
      brandAwareness: 20,
      leadGeneration: 50,
      conversionOptimization: 30,
    };
    const hydrated = mergeSimulationContext(createInitialSimulationContext(), {
      scenarioId: "challenger",
      totalBudget: 500000,
      strategy: {
        companyName: "Northstar Systems",
        logoStyle: "badge",
        budgetAllocation: customSplit,
      },
    });
    const restored = setupDataFromContext(hydrated);
    expect(restored.budgetAllocation).toEqual(customSplit);
    expect(buildSetupBrief(restored).budgetAllocation).toEqual(customSplit);
    expect(buildStrategySummaryLine(hydrated)).toBe(
      "Northstar Systems · The Challenger Brand · $500,000 · 20/50/30",
    );
  });

  test("logoStyle uses one source of truth across preview, brief, and saved state", () => {
    expect(EMPTY_SETUP_DATA.logoStyle).toBe(DEFAULT_COMPANY_LOGO_STYLE);

    const styles: CompanyLogoStyle[] = ["orb", "badge", "monogram"];
    for (const style of styles) {
      const hydrated = mergeSimulationContext(createInitialSimulationContext(), {
        scenarioId: "challenger",
        strategy: {
          companyName: "Northstar Systems",
          logoStyle: style,
          budgetAllocation: { ...RECOMMENDED_BUDGET_ALLOCATION },
        },
      });
      const restored = setupDataFromContext(hydrated);
      const brief = buildSetupBrief(restored);

      expect(restored.logoStyle).toBe(style);
      expect(brief.logoStyle).toBe(style);
      expect(brief.logoStyleLabel).toBe(getCompanyLogoStyleLabel(style));
      expect(brief.logoStyleLabel).toBe(COMPANY_LOGO_STYLE_LABELS[style]);
    }
  });

  test("SetupStep removes the standalone Executive brief step and renders two screens", () => {
    const setupSource = fs.readFileSync(
      path.join(process.cwd(), "src/app/sim/setup/SetupStep.tsx"),
      "utf8",
    );
    expect(setupSource).not.toContain("Executive workspace brief");
    expect(setupSource).not.toContain("Executive Briefing");
  });

  test("all scenarios use a 1-year horizon and contain no 5-year copy", () => {
    for (const scenario of SIMULATION_SCENARIOS) {
      expect(scenario.timeHorizon).toBe("1-year");
      expect(scenario.executiveMandate).not.toMatch(/5[\s-]?year/i);
      expect(scenario.description).not.toMatch(/5[\s-]?year/i);
    }
  });
});
