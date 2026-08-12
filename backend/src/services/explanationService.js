const buildOptimizationExplanation = ({
  baselineMetrics,
  optimizedMetrics,
  impact,
  optimizedSchedule,
}) => {
  const explanations = [];

  const energySavings =
    optimizedMetrics.totalEnergyCost - baselineMetrics.totalEnergyCost;

  if (energySavings < 0) {
    explanations.push(
      `The optimized schedule reduces energy cost by ₹${Math.abs(
        energySavings,
      ).toFixed(2)}.`,
    );
  } else if (energySavings > 0) {
    explanations.push(
      `The optimized schedule increases energy cost by ₹${energySavings.toFixed(
        2,
      )}.`,
    );
  } else {
    explanations.push(
      "The optimized schedule has the same energy cost as the baseline schedule.",
    );
  }

  if (
    typeof impact?.peakDemandReduction === "number" &&
    impact.peakDemandReduction > 0
  ) {
    explanations.push(
      `Peak demand is reduced by ${impact.peakDemandReduction.toFixed(
        2,
      )} kW, helping reduce simultaneous machine load.`,
    );
  }

  if (
    typeof optimizedMetrics.lateOrders === "number" &&
    optimizedMetrics.lateOrders === 0
  ) {
    explanations.push("All production orders remain within their deadlines.");
  } else {
    explanations.push(
      `${optimizedMetrics.lateOrders} production order(s) miss their deadline in the optimized schedule.`,
    );
  }

  if (
    typeof impact?.deadlineImprovement === "number" &&
    impact.deadlineImprovement > 0
  ) {
    explanations.push(
      `The optimized schedule improves deadline performance by ${impact.deadlineImprovement} order(s).`,
    );
  }

  if (typeof optimizedMetrics.averageMachineUtilization === "number") {
    explanations.push(
      `Average machine utilization is ${optimizedMetrics.averageMachineUtilization.toFixed(
        2,
      )}%.`,
    );
  }

  const changedOrders = Array.isArray(optimizedSchedule)
    ? optimizedSchedule.length
    : 0;

  return {
    title: "Why this schedule?",
    summary:
      "FactoryShift prioritizes production deadlines, energy cost, and machine capacity when selecting the optimized schedule.",
    explanations,
    metrics: {
      baselineEnergyCost: baselineMetrics.totalEnergyCost,

      optimizedEnergyCost: optimizedMetrics.totalEnergyCost,

      energySavings:
        baselineMetrics.totalEnergyCost - optimizedMetrics.totalEnergyCost,

      peakDemandReduction: impact?.peakDemandReduction || 0,

      deadlineImprovement: impact?.deadlineImprovement || 0,

      averageMachineUtilization: optimizedMetrics.averageMachineUtilization,

      lateOrders: optimizedMetrics.lateOrders,

      scheduleItems: changedOrders,
    },
  };
};

const buildScenarioExplanation = ({
  scenario,
  baseline,
  scenarioResult,
  impact,
  scheduleChanges,
}) => {
  const explanations = [];

  if (scenario.type === "energy_price") {
    const change = impact.energyCostChange;

    if (change > 0) {
      explanations.push(
        `A ${scenario.percentage}% energy price change increases the projected energy cost by ₹${change.toFixed(
          2,
        )}.`,
      );
    } else if (change < 0) {
      explanations.push(
        `A ${Math.abs(
          scenario.percentage,
        )}% reduction in energy prices decreases the projected energy cost by ₹${Math.abs(
          change,
        ).toFixed(2)}.`,
      );
    } else {
      explanations.push(
        "The energy price scenario does not change the projected energy cost.",
      );
    }

    if (impact.lateOrdersChange === 0) {
      explanations.push(
        "The energy price change does not create additional late orders.",
      );
    } else {
      explanations.push(
        `The scenario changes the number of late orders by ${impact.lateOrdersChange}.`,
      );
    }
  }

  if (scenario.type === "machine_downtime") {
    explanations.push(`${scenario.machineId} is unavailable in this scenario.`);

    if (impact.ordersAffected > 0) {
      explanations.push(
        `${impact.ordersAffected} order(s) require schedule changes to continue production.`,
      );
    }

    if (impact.lateOrdersChange === 0) {
      explanations.push(
        "The optimizer preserves the existing deadline performance despite the machine downtime.",
      );
    } else {
      explanations.push(
        `The machine downtime changes late-order count by ${impact.lateOrdersChange}.`,
      );
    }

    if (impact.energyCostChange < 0) {
      explanations.push(
        `The scenario reduces projected energy cost by ₹${Math.abs(
          impact.energyCostChange,
        ).toFixed(2)}.`,
      );
    } else if (impact.energyCostChange > 0) {
      explanations.push(
        `The scenario increases projected energy cost by ₹${impact.energyCostChange.toFixed(
          2,
        )}.`,
      );
    }
  }

  return {
    title: "Scenario explanation",

    summary:
      "FactoryShift compares the original optimized plan with the simulated scenario and explains the measurable operational impact.",

    explanations,

    metrics: {
      baselineEnergyCost: baseline.metrics.totalEnergyCost,

      scenarioEnergyCost: scenarioResult.metrics.totalEnergyCost,

      energyCostChange: impact.energyCostChange,

      peakDemandChange: impact.peakDemandChange,

      lateOrdersChange: impact.lateOrdersChange,

      ordersAffected: impact.ordersAffected,

      scheduleChanges: Array.isArray(scheduleChanges)
        ? scheduleChanges.length
        : 0,
    },
  };
};

const explainOptimization = ({ optimizationResult }) => {
  if (!optimizationResult) {
    throw new Error("Optimization result is required.");
  }

  const { baselineMetrics, optimizedMetrics, impact, optimizedSchedule } =
    optimizationResult;

  if (!baselineMetrics || !optimizedMetrics) {
    throw new Error("Optimization metrics are required.");
  }

  return buildOptimizationExplanation({
    baselineMetrics,
    optimizedMetrics,
    impact,
    optimizedSchedule,
  });
};

const explainScenario = ({ simulationResult }) => {
  if (!simulationResult) {
    throw new Error("Simulation result is required.");
  }

  const { scenario, baseline, scenarioResult, impact, scheduleChanges } =
    simulationResult;

  if (!scenario || !baseline || !scenarioResult || !impact) {
    throw new Error("Complete simulation result is required.");
  }

  return buildScenarioExplanation({
    scenario,
    baseline,
    scenarioResult,
    impact,
    scheduleChanges,
  });
};

module.exports = {
  buildOptimizationExplanation,
  buildScenarioExplanation,
  explainOptimization,
  explainScenario,
};
