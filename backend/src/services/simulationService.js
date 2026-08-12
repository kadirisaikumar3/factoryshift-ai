const { getFactoryData } = require("./factoryDataService");
const { runOptimization } = require("./optimizer");

const cloneData = (data) => {
  return JSON.parse(JSON.stringify(data));
};

const round = (value, digits = 2) => {
  return Number(Number(value || 0).toFixed(digits));
};

const applyEnergyPriceChange = (tariffs, percentage) => {
  const multiplier = 1 + percentage / 100;

  return tariffs.map((tariff) => ({
    ...tariff,
    pricePerKwh: round(tariff.pricePerKwh * multiplier, 2),
  }));
};

/*
 * Compare two schedules.
 *
 * Handles:
 * - normal rescheduling
 * - machine changes
 * - time-window changes
 * - blocked orders
 */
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
        baselineItem.endHour !== scenarioItem.endHour ||
        baselineItem.status !== scenarioItem.status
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

        previousStatus: baselineItem ? baselineItem.status : null,

        status: scenarioItem.status,
      };
    });
};

/*
 * Calculate peak demand for a scenario schedule.
 *
 * Blocked orders have no machine and therefore consume
 * no power.
 */
const calculatePeakDemand = (schedule, machines) => {
  let peakDemand = 0;
  let peakHour = null;

  for (let hour = 8; hour < 24; hour += 1) {
    let load = 0;

    for (const item of schedule) {
      if (
        item.machineId &&
        item.startHour !== null &&
        item.endHour !== null &&
        item.startHour <= hour &&
        item.endHour > hour
      ) {
        const machine = machines.find(
          (candidate) => candidate.machineId === item.machineId,
        );

        if (machine) {
          load += machine.powerConsumptionKw || 0;
        }
      }
    }

    if (load > peakDemand) {
      peakDemand = load;
      peakHour = hour;
    }
  }

  return {
    peakDemand: round(peakDemand),
    peakHour,
  };
};

/*
 * Calculate average machine utilization.
 *
 * Only actually scheduled production contributes
 * to utilization.
 */
const calculateUtilization = (schedule, machines) => {
  if (!machines.length) {
    return 0;
  }

  const hoursByMachine = {};

  for (const item of schedule) {
    if (!item.machineId) {
      continue;
    }

    hoursByMachine[item.machineId] =
      (hoursByMachine[item.machineId] || 0) + (item.durationHours || 0);
  }

  const totalUtilization = machines.reduce((sum, machine) => {
    const usedHours = hoursByMachine[machine.machineId] || 0;

    const utilization =
      machine.availableHours > 0
        ? (usedHours / machine.availableHours) * 100
        : 0;

    return sum + Math.min(100, utilization);
  }, 0);

  return round(totalUtilization / machines.length);
};

/*
 * Build metrics for a simulation schedule.
 *
 * This includes blocked orders as late/risk orders.
 */
const calculateScenarioMetrics = (schedule, machines) => {
  const totalEnergyCost = schedule.reduce(
    (sum, item) => sum + (item.energyCost || 0),
    0,
  );

  const blockedOrders = schedule.filter(
    (item) => item.status === "blocked",
  ).length;

  const lateOrders = schedule.filter((item) => item.status === "late").length;

  const totalLateOrBlocked = lateOrders + blockedOrders;

  const peak = calculatePeakDemand(schedule, machines);

  const productionHoursBlocked = schedule
    .filter((item) => item.status === "blocked")
    .reduce((sum, item) => sum + (item.durationHours || 0), 0);

  return {
    totalEnergyCost: round(totalEnergyCost),

    lateOrders: totalLateOrBlocked,

    onTimeOrders: schedule.length - totalLateOrBlocked,

    peakDemand: peak.peakDemand,

    peakHour: peak.peakHour,

    averageMachineUtilization: calculateUtilization(schedule, machines),

    blockedOrders,

    productionHoursBlocked: round(productionHoursBlocked),
  };
};

/*
 * Create a blocked schedule item.
 *
 * We deliberately do NOT assign an incompatible machine.
 */
const createBlockedOrder = (order) => {
  return {
    orderId: order.orderId,

    product: order.product,

    machineId: null,

    machineName: null,

    startHour: null,

    endHour: null,

    durationHours: order.processingTimeHours,

    priority: order.priority,

    deadlineHour: order.deadlineHour,

    energyCost: 0,

    deadlineMiss: 0,

    status: "blocked",

    reason:
      `No compatible ${order.preferredMachineType} machine ` +
      `is available in this scenario.`,
  };
};

/*
 * MACHINE DOWNTIME SCENARIO
 *
 * Important business rule:
 *
 * An order may only move to another machine if that
 * machine has the required machine type.
 *
 * Example:
 *
 * PRESS-01 down
 *
 * ORD-002 requires PRESS
 * -> If another PRESS exists: reschedule
 * -> Otherwise: BLOCKED
 *
 * It must NEVER move to CNC or LASER.
 */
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

  /*
   * Normal factory optimization.
   */
  const currentResult = runOptimization({
    machines: cloneData(factoryData.machines),

    orders: cloneData(factoryData.orders),

    tariffs: cloneData(factoryData.tariffs),
  });

  /*
   * Remove the failed machine.
   */
  const availableMachines = factoryData.machines.filter(
    (machine) => machine.machineId !== machineId,
  );

  if (!availableMachines.length) {
    throw new Error("At least one machine must remain available.");
  }

  /*
   * Determine which orders can still be produced.
   *
   * We NEVER use an incompatible machine as fallback.
   */
  const schedulableOrders = [];
  const blockedOrders = [];

  for (const order of factoryData.orders) {
    const compatibleMachines = availableMachines.filter((machine) => {
      if (!order.preferredMachineType) {
        return true;
      }

      return (
        machine.type?.toLowerCase() === order.preferredMachineType.toLowerCase()
      );
    });

    if (compatibleMachines.length > 0) {
      schedulableOrders.push(order);
    } else {
      blockedOrders.push(createBlockedOrder(order));
    }
  }

  /*
   * Optimize only orders that have at least one
   * physically compatible machine available.
   */
  let optimizedSchedulableSchedule = [];

  if (schedulableOrders.length > 0) {
    const scenarioResult = runOptimization({
      machines: cloneData(availableMachines),

      orders: cloneData(schedulableOrders),

      tariffs: cloneData(factoryData.tariffs),
    });

    optimizedSchedulableSchedule = scenarioResult.optimizedSchedule;
  }

  /*
   * Combine:
   *
   * 1. Successfully rescheduled orders
   * 2. Blocked orders
   */
  const scenarioSchedule = [...optimizedSchedulableSchedule, ...blockedOrders];

  /*
   * Restore original factory order sequence.
   */
  const orderIndexMap = new Map(
    factoryData.orders.map((order, index) => [order.orderId, index]),
  );

  scenarioSchedule.sort(
    (a, b) => orderIndexMap.get(a.orderId) - orderIndexMap.get(b.orderId),
  );

  /*
   * Calculate scenario metrics.
   */
  const scenarioMetrics = calculateScenarioMetrics(
    scenarioSchedule,
    availableMachines,
  );

  const baselineMetrics = currentResult.optimizedMetrics;

  const baselineCost = baselineMetrics.totalEnergyCost;

  const scenarioCost = scenarioMetrics.totalEnergyCost;

  const baselinePeak = baselineMetrics.peakDemand;

  const scenarioPeak = scenarioMetrics.peakDemand;

  const baselineLate = baselineMetrics.lateOrders;

  const scenarioLate = scenarioMetrics.lateOrders;

  const scheduleChanges = compareSchedules(
    currentResult.optimizedSchedule,
    scenarioSchedule,
  );

  const costChange = scenarioCost - baselineCost;

  const costChangePercentage =
    baselineCost > 0 ? (costChange / baselineCost) * 100 : 0;

  return {
    scenario: {
      type: "machine_downtime",
      machineId,
    },

    baseline: {
      metrics: baselineMetrics,

      schedule: currentResult.optimizedSchedule,
    },

    scenarioResult: {
      metrics: scenarioMetrics,

      schedule: scenarioSchedule,
    },

    impact: {
      /*
       * Do not present a lower energy cost as a saving
       * when orders are blocked because blocked orders
       * contribute ₹0 energy cost.
       */
      energyCostChange: blockedOrders.length > 0 ? null : round(costChange),

      energyCostChangePercentage:
        blockedOrders.length > 0 ? null : round(costChangePercentage),

      costComparisonValid: blockedOrders.length === 0,

      peakDemandChange: round(scenarioPeak - baselinePeak),

      lateOrdersChange: scenarioLate - baselineLate,

      ordersAffected: scheduleChanges.length,

      blockedOrders: blockedOrders.length,

      blockedOrderIds: blockedOrders.map((order) => order.orderId),

      productionHoursBlocked: scenarioMetrics.productionHoursBlocked,
    },

    scheduleChanges,
  };
};

/*
 * ENERGY PRICE SCENARIO
 */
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

  /*
   * Create scenario tariffs without modifying
   * the original factory data.
   */
  const scenarioTariffs = applyEnergyPriceChange(
    cloneData(factoryData.tariffs),
    percentage,
  );

  /*
   * Baseline optimization.
   */
  const currentResult = runOptimization({
    machines: cloneData(factoryData.machines),

    orders: cloneData(factoryData.orders),

    tariffs: cloneData(factoryData.tariffs),
  });

  /*
   * Scenario optimization.
   */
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
      energyCostChange: round(costChange),

      energyCostChangePercentage: round(costChangePercentage),

      peakDemandChange: round(scenarioPeak - baselinePeak),

      lateOrdersChange: scenarioLate - baselineLate,

      ordersAffected: scheduleChanges.length,
    },

    scheduleChanges,
  };
};

/*
 * Main simulation dispatcher.
 */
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
