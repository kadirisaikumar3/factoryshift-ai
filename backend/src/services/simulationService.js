const { getFactoryData } = require("./factoryDataService");

const { runOptimization } = require("./optimizer");

const cloneData = (data) => {
  return JSON.parse(JSON.stringify(data));
};

const applyEnergyPriceChange = (tariffs, percentage) => {
  const multiplier = 1 + percentage / 100;

  return tariffs.map((tariff) => {
    return {
      ...tariff,

      pricePerKwh: Number((tariff.pricePerKwh * multiplier).toFixed(2)),
    };
  });
};

const compareSchedules = (baselineSchedule, scenarioSchedule) => {
  const baselineMap = new Map(
    baselineSchedule.map((item) => [item.orderId, item]),
  );

  return scenarioSchedule
    .filter((scenarioItem) => {
      const baselineItem = baselineMap.get(scenarioItem.orderId);

      if (!baselineItem) {
        return true;
      }

      return (
        baselineItem.machineId !== scenarioItem.machineId ||
        baselineItem.startHour !== scenarioItem.startHour ||
        baselineItem.endHour !== scenarioItem.endHour
      );
    })
    .map((scenarioItem) => {
      const baselineItem = baselineMap.get(scenarioItem.orderId);

      return {
        orderId: scenarioItem.orderId,

        product: scenarioItem.product,

        previousMachine: baselineItem ? baselineItem.machineId : null,

        newMachine: scenarioItem.machineId,

        previousStartHour: baselineItem ? baselineItem.startHour : null,

        newStartHour: scenarioItem.startHour,

        previousEndHour: baselineItem ? baselineItem.endHour : null,

        newEndHour: scenarioItem.endHour,

        previousEnergyCost: baselineItem ? baselineItem.energyCost : null,

        newEnergyCost: scenarioItem.energyCost,

        status: scenarioItem.status,
      };
    });
};

const runEnergyPriceScenario = ({ percentage }) => {
  if (typeof percentage !== "number" || !Number.isFinite(percentage)) {
    throw new Error("Energy price percentage must be a valid number.");
  }

  if (percentage < -90) {
    throw new Error("Energy price reduction cannot exceed 90%.");
  }

  if (percentage > 500) {
    throw new Error("Energy price increase cannot exceed 500%.");
  }

  const factoryData = getFactoryData();

  const scenarioTariffs = applyEnergyPriceChange(
    cloneData(factoryData.tariffs),
    percentage,
  );

  const currentResult = runOptimization({
    machines: cloneData(factoryData.machines),

    orders: cloneData(factoryData.orders),

    tariffs: cloneData(factoryData.tariffs),
  });

  const scenarioResult = runOptimization({
    machines: cloneData(factoryData.machines),

    orders: cloneData(factoryData.orders),

    tariffs: scenarioTariffs,
  });

  const baselineCost = currentResult.optimizedMetrics.totalEnergyCost;

  const scenarioCost = scenarioResult.optimizedMetrics.totalEnergyCost;

  const costChange = scenarioCost - baselineCost;

  const costChangePercentage =
    baselineCost > 0 ? (costChange / baselineCost) * 100 : 0;

  const baselinePeakDemand = currentResult.optimizedMetrics.peakDemand;

  const scenarioPeakDemand = scenarioResult.optimizedMetrics.peakDemand;

  const baselineLate = currentResult.optimizedMetrics.lateOrders;

  const scenarioLate = scenarioResult.optimizedMetrics.lateOrders;

  const scheduleChanges = compareSchedules(
    currentResult.optimizedSchedule,
    scenarioResult.optimizedSchedule,
  );

  return {
    scenario: {
      type: "energy_price",
      percentage,
    },

    baseline: {
      metrics: currentResult.optimizedMetrics,

      schedule: currentResult.optimizedSchedule,
    },

    scenarioResult: {
      metrics: scenarioResult.optimizedMetrics,

      schedule: scenarioResult.optimizedSchedule,

      tariffs: scenarioTariffs,
    },

    impact: {
      energyCostChange: Number(costChange.toFixed(2)),

      energyCostChangePercentage: Number(costChangePercentage.toFixed(2)),

      peakDemandChange: Number(
        (scenarioPeakDemand - baselinePeakDemand).toFixed(2),
      ),

      lateOrdersChange: scenarioLate - baselineLate,

      ordersAffected: scheduleChanges.length,
    },

    scheduleChanges,
  };
};

const runMachineDowntimeScenario = ({ machineId }) => {
  if (typeof machineId !== "string" || !machineId.trim()) {
    throw new Error("Machine ID is required.");
  }

  const factoryData = getFactoryData();

  const machineExists = factoryData.machines.some(
    (machine) => machine.machineId === machineId,
  );

  if (!machineExists) {
    throw new Error("Machine not found: " + machineId);
  }

  const currentResult = runOptimization({
    machines: cloneData(factoryData.machines),

    orders: cloneData(factoryData.orders),

    tariffs: cloneData(factoryData.tariffs),
  });

  const availableMachines = factoryData.machines.filter(
    (machine) => machine.machineId !== machineId,
  );

  if (!availableMachines.length) {
    throw new Error("At least one machine must remain available.");
  }

  const scenarioResult = runOptimization({
    machines: cloneData(availableMachines),

    orders: cloneData(factoryData.orders),

    tariffs: cloneData(factoryData.tariffs),
  });

  const baselineCost = currentResult.optimizedMetrics.totalEnergyCost;

  const scenarioCost = scenarioResult.optimizedMetrics.totalEnergyCost;

  const baselinePeak = currentResult.optimizedMetrics.peakDemand;

  const scenarioPeak = scenarioResult.optimizedMetrics.peakDemand;

  const baselineLate = currentResult.optimizedMetrics.lateOrders;

  const scenarioLate = scenarioResult.optimizedMetrics.lateOrders;

  const scheduleChanges = compareSchedules(
    currentResult.optimizedSchedule,
    scenarioResult.optimizedSchedule,
  );

  return {
    scenario: {
      type: "machine_downtime",
      machineId,
    },

    baseline: {
      metrics: currentResult.optimizedMetrics,

      schedule: currentResult.optimizedSchedule,
    },

    scenarioResult: {
      metrics: scenarioResult.optimizedMetrics,

      schedule: scenarioResult.optimizedSchedule,
    },

    impact: {
      energyCostChange: Number((scenarioCost - baselineCost).toFixed(2)),

      peakDemandChange: Number((scenarioPeak - baselinePeak).toFixed(2)),

      lateOrdersChange: scenarioLate - baselineLate,

      ordersAffected: scheduleChanges.length,
    },

    scheduleChanges,
  };
};

const runSimulation = ({ type, percentage, machineId }) => {
  if (!type) {
    throw new Error("Simulation type is required.");
  }

  if (type === "energy_price") {
    return runEnergyPriceScenario({
      percentage,
    });
  }

  if (type === "machine_downtime") {
    return runMachineDowntimeScenario({
      machineId,
    });
  }

  throw new Error("Unsupported simulation type: " + type);
};

module.exports = {
  runSimulation,
  runEnergyPriceScenario,
  runMachineDowntimeScenario,
};
