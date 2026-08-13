const buildOptimizationExplanation = ({
  baselineMetrics,
  optimizedMetrics,
  impact,
  optimizedSchedule,
}) => {
  const explanations = [];

  const energySavings =
    baselineMetrics.totalEnergyCost -
    optimizedMetrics.totalEnergyCost;

  if (energySavings > 0) {
    explanations.push(
      `The optimized schedule reduces energy cost by ₹${energySavings.toFixed(
        2,
      )}.`,
    );
  } else if (energySavings < 0) {
    explanations.push(
      `The optimized schedule increases energy cost by ₹${Math.abs(
        energySavings,
      ).toFixed(2)}.`,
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
    explanations.push(
      "All production orders remain within their deadlines.",
    );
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

  if (
    typeof optimizedMetrics.averageMachineUtilization === "number"
  ) {
    explanations.push(
      `Average machine utilization is ${optimizedMetrics.averageMachineUtilization.toFixed(
        2,
      )}%.`,
    );
  }

  const scheduleItems = Array.isArray(optimizedSchedule)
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
      energySavings,
      peakDemandReduction: impact?.peakDemandReduction || 0,
      deadlineImprovement: impact?.deadlineImprovement || 0,
      averageMachineUtilization:
        optimizedMetrics.averageMachineUtilization,
      lateOrders: optimizedMetrics.lateOrders,
      scheduleItems,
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

  if (!scenario || !baseline || !scenarioResult || !impact) {
    throw new Error("Complete simulation result is required.");
  }

  const baselineMetrics = baseline.metrics;
  const scenarioMetrics = scenarioResult.metrics;

  if (scenario.type === "energy_price") {
    const change = Number(impact.energyCostChange || 0);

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

    if (impact.peakDemandChange === 0) {
      explanations.push(
        "Peak power demand remains unchanged because the scenario changes energy prices rather than machine power consumption.",
      );
    } else {
      explanations.push(
        `Peak power demand changes by ${impact.peakDemandChange.toFixed(
          2,
        )} kW.`,
      );
    }
  }

  if (scenario.type === "machine_downtime") {
    explanations.push(
      `${scenario.machineId} is unavailable in this scenario.`,
    );

    if (impact.ordersAffected > 0) {
      explanations.push(
        `${impact.ordersAffected} order(s) require schedule changes to continue production.`,
      );
    } else {
      explanations.push(
        "The optimizer does not need to change the production schedule for the affected orders.",
      );
    }

    if (impact.blockedOrders > 0) {
      explanations.push(
        `${impact.blockedOrders} order(s) cannot be scheduled because no compatible machine remains available.`,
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

    if (typeof impact.energyCostChange === "number") {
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

    if (
      typeof impact.productionHoursBlocked === "number" &&
      impact.productionHoursBlocked > 0
    ) {
      explanations.push(
        `${impact.productionHoursBlocked.toFixed(
          2,
        )} production hour(s) are blocked because of the machine outage.`,
      );
    }
  }

  if (scenario.type === "machine_maintenance") {
    const start = scenario.maintenanceStartHour;
    const end = scenario.maintenanceEndHour;
    const duration = scenario.maintenanceDurationHours;

    explanations.push(
      `${scenario.machineId} is scheduled for maintenance from ${start}:00 to ${end}:00.`,
    );

    explanations.push(
      `The maintenance window removes ${duration} hour(s) of machine availability while keeping the machine available before and after the maintenance period.`,
    );

    if (impact.ordersAffected > 0) {
      explanations.push(
        `${impact.ordersAffected} order(s) require schedule changes to accommodate the maintenance window.`,
      );
    } else {
      explanations.push(
        "The maintenance window does not require any production schedule changes.",
      );
    }

    if (impact.lateOrdersChange === 0) {
      explanations.push(
        "The optimizer preserves deadline performance despite the maintenance window.",
      );
    } else {
      explanations.push(
        `The maintenance scenario changes late-order count by ${impact.lateOrdersChange}.`,
      );
    }

    if (typeof impact.energyCostChange === "number") {
      if (impact.energyCostChange > 0) {
        explanations.push(
          `The maintenance scenario increases projected energy cost by ₹${impact.energyCostChange.toFixed(
            2,
          )}.`,
        );
      } else if (impact.energyCostChange < 0) {
        explanations.push(
          `The maintenance scenario reduces projected energy cost by ₹${Math.abs(
            impact.energyCostChange,
          ).toFixed(2)}.`,
        );
      } else {
        explanations.push(
          "The maintenance scenario does not change projected energy cost.",
        );
      }
    }
  }

  if (scenario.type === "demand_change") {
    const percentage = Number(
      scenario.percentage || impact.demandChangePercentage || 0,
    );

    const baselineQuantity = Number(
      impact.baselineQuantity || 0,
    );

    const scenarioQuantity = Number(
      impact.scenarioQuantity || 0,
    );

    const additionalUnits = Number(
      impact.additionalUnits || 0,
    );

    const additionalProductionHours = Number(
      impact.additionalProductionHours || 0,
    );

    if (percentage > 0) {
      explanations.push(
        `A ${percentage}% increase in demand raises planned production from ${baselineQuantity} units to ${scenarioQuantity} units.`,
      );
    } else if (percentage < 0) {
      explanations.push(
        `A ${Math.abs(
          percentage,
        )}% demand reduction lowers planned production from ${baselineQuantity} units to ${scenarioQuantity} units.`,
      );
    } else {
      explanations.push(
        "The demand scenario does not change the planned production quantity.",
      );
    }

    if (additionalUnits > 0) {
      explanations.push(
        `The factory needs to produce ${additionalUnits} additional unit(s), requiring approximately ${additionalProductionHours.toFixed(
          2,
        )} additional production hour(s).`,
      );
    } else if (additionalUnits < 0) {
      explanations.push(
        `The demand change reduces planned production by ${Math.abs(
          additionalUnits,
        )} unit(s), freeing approximately ${Math.abs(
          additionalProductionHours,
        ).toFixed(2)} production hour(s).`,
      );
    }

    if (impact.ordersAffected > 0) {
      explanations.push(
        `${impact.ordersAffected} order(s) require schedule changes to accommodate the changed demand.`,
      );
    } else {
      explanations.push(
        "The optimizer does not need to change the production schedule structure for the demand scenario.",
      );
    }

    if (impact.lateOrdersChange === 0) {
      explanations.push(
        "The demand change does not create additional late orders.",
      );
    } else {
      explanations.push(
        `The demand change modifies late-order count by ${impact.lateOrdersChange}.`,
      );
    }

    if (impact.energyCostChange > 0) {
      explanations.push(
        `The increased workload raises projected energy cost by ₹${impact.energyCostChange.toFixed(
          2,
        )}.`,
      );
    } else if (impact.energyCostChange < 0) {
      explanations.push(
        `The reduced workload lowers projected energy cost by ₹${Math.abs(
          impact.energyCostChange,
        ).toFixed(2)}.`,
      );
    }
  }

  return {
    title: "Scenario explanation",
    summary:
      "FactoryShift compares the original optimized plan with the simulated scenario and explains the measurable operational impact.",
    explanations,
    metrics: {
      baselineEnergyCost: baselineMetrics.totalEnergyCost,
      scenarioEnergyCost: scenarioMetrics.totalEnergyCost,
      energyCostChange: impact.energyCostChange,
      peakDemandChange: impact.peakDemandChange,
      lateOrdersChange: impact.lateOrdersChange,
      ordersAffected: impact.ordersAffected,
      scheduleChanges: Array.isArray(scheduleChanges)
        ? scheduleChanges.length
        : 0,
      blockedOrders: impact.blockedOrders || 0,
      productionHoursBlocked:
        impact.productionHoursBlocked || 0,
      demandChangePercentage:
        impact.demandChangePercentage ?? null,
      baselineQuantity:
        impact.baselineQuantity ?? null,
      scenarioQuantity:
        impact.scenarioQuantity ?? null,
      additionalUnits:
        impact.additionalUnits ?? null,
      additionalProductionHours:
        impact.additionalProductionHours ?? null,
      maintenanceWindow:
        impact.maintenanceWindow || null,
    },
  };
};

const explainOptimization = ({ optimizationResult }) => {
  if (!optimizationResult) {
    throw new Error("Optimization result is required.");
  }

  const {
    baselineMetrics,
    optimizedMetrics,
    impact,
    optimizedSchedule,
  } = optimizationResult;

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

  const {
    scenario,
    baseline,
    scenarioResult,
    impact,
    scheduleChanges,
  } = simulationResult;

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