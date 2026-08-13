const {
  getFactoryData,
} = require("./factoryDataService");

const {
  runOptimization,
} = require("./optimizer");

const cloneData = (data) => {
  return JSON.parse(
    JSON.stringify(data),
  );
};

const round = (
  value,
  digits = 2,
) => {
  return Number(
    Number(
      value || 0,
    ).toFixed(digits),
  );
};

/*
 * ENERGY PRICE CHANGE
 */
const applyEnergyPriceChange = (
  tariffs,
  percentage,
) => {
  const multiplier =
    1 + percentage / 100;

  return tariffs.map(
    (tariff) => ({
      ...tariff,

      pricePerKwh:
        round(
          tariff.pricePerKwh *
            multiplier,
          2,
        ),
    }),
  );
};

/*
 * DEMAND CHANGE
 *
 * Demand change affects both:
 *
 * 1. Order quantity
 * 2. Required processing workload
 *
 * Example:
 *
 * +30% demand
 *
 * quantity:
 * 500 -> 650
 *
 * processing:
 * 3h -> 3.9h
 */
const applyDemandChange = (
  orders,
  percentage,
) => {
  const multiplier =
    1 + percentage / 100;

  return orders.map(
    (order) => ({
      ...order,

      quantity:
        Math.round(
          order.quantity *
            multiplier,
        ),

      processingTimeHours:
        round(
          order.processingTimeHours *
            multiplier,
          2,
        ),
    }),
  );
};

/*
 * Compare two schedules.
 *
 * Handles:
 * - machine changes
 * - start-time changes
 * - end-time changes
 * - status changes
 * - blocked orders
 */
const compareSchedules = (
  baselineSchedule,
  scenarioSchedule,
) => {
  const baselineMap =
    new Map(
      baselineSchedule.map(
        (item) => [
          item.orderId,
          item,
        ],
      ),
    );

  return scenarioSchedule
    .filter(
      (scenarioItem) => {
        const baselineItem =
          baselineMap.get(
            scenarioItem.orderId,
          );

        if (!baselineItem) {
          return true;
        }

        return (
          baselineItem.machineId !==
            scenarioItem.machineId ||
          baselineItem.startHour !==
            scenarioItem.startHour ||
          baselineItem.endHour !==
            scenarioItem.endHour ||
          baselineItem.status !==
            scenarioItem.status
        );
      },
    )
    .map(
      (scenarioItem) => {
        const baselineItem =
          baselineMap.get(
            scenarioItem.orderId,
          );

        return {
          orderId:
            scenarioItem.orderId,

          product:
            scenarioItem.product,

          previousMachine:
            baselineItem
              ? baselineItem.machineId
              : null,

          newMachine:
            scenarioItem.machineId,

          previousStartHour:
            baselineItem
              ? baselineItem.startHour
              : null,

          newStartHour:
            scenarioItem.startHour,

          previousEndHour:
            baselineItem
              ? baselineItem.endHour
              : null,

          newEndHour:
            scenarioItem.endHour,

          previousEnergyCost:
            baselineItem
              ? baselineItem.energyCost
              : null,

          newEnergyCost:
            scenarioItem.energyCost,

          previousStatus:
            baselineItem
              ? baselineItem.status
              : null,

          status:
            scenarioItem.status,
        };
      },
    );
};

/*
 * Calculate peak demand for a scenario.
 *
 * Blocked orders have no machine and
 * therefore consume no power.
 */
const calculatePeakDemand = (
  schedule,
  machines,
) => {
  let peakDemand = 0;
  let peakHour = null;

  for (
    let hour = 8;
    hour < 24;
    hour += 1
  ) {
    let load = 0;

    for (const item of schedule) {
      if (
        item.machineId &&
        item.startHour !== null &&
        item.endHour !== null &&
        item.startHour <= hour &&
        item.endHour > hour
      ) {
        const machine =
          machines.find(
            (candidate) =>
              candidate.machineId ===
              item.machineId,
          );

        if (machine) {
          load +=
            machine.powerConsumptionKw ||
            0;
        }
      }
    }

    if (load > peakDemand) {
      peakDemand = load;
      peakHour = hour;
    }
  }

  return {
    peakDemand:
      round(peakDemand),

    peakHour,
  };
};

/*
 * Calculate average machine utilization.
 */
const calculateUtilization = (
  schedule,
  machines,
) => {
  if (!machines.length) {
    return 0;
  }

  const hoursByMachine = {};

  for (const item of schedule) {
    if (!item.machineId) {
      continue;
    }

    hoursByMachine[
      item.machineId
    ] =
      (hoursByMachine[
        item.machineId
      ] || 0) +
      (item.durationHours || 0);
  }

  const totalUtilization =
    machines.reduce(
      (sum, machine) => {
        const usedHours =
          hoursByMachine[
            machine.machineId
          ] || 0;

        let effectiveHours =
          machine.availableHours ||
          0;

        /*
         * Account for maintenance
         * when calculating utilization.
         */
        if (
          typeof machine.maintenanceStartHour ===
            "number" &&
          typeof machine.maintenanceEndHour ===
            "number"
        ) {
          const machineStart = 8;

          const machineEnd =
            Math.min(
              8 +
                (machine.availableHours ||
                  0),
              24,
            );

          const maintenanceStart =
            Math.max(
              machineStart,
              machine.maintenanceStartHour,
            );

          const maintenanceEnd =
            Math.min(
              machineEnd,
              machine.maintenanceEndHour,
            );

          const maintenanceHours =
            Math.max(
              0,
              maintenanceEnd -
                maintenanceStart,
            );

          effectiveHours =
            Math.max(
              0,
              effectiveHours -
                maintenanceHours,
            );
        }

        const utilization =
          effectiveHours > 0
            ? (usedHours /
                effectiveHours) *
              100
            : 0;

        return (
          sum +
          Math.min(
            100,
            utilization,
          )
        );
      },
      0,
    );

  return round(
    totalUtilization /
      machines.length,
  );
};

/*
 * Build metrics for a simulation schedule.
 */
const calculateScenarioMetrics = (
  schedule,
  machines,
) => {
  const totalEnergyCost =
    schedule.reduce(
      (sum, item) =>
        sum +
        (item.energyCost || 0),
      0,
    );

  const blockedOrders =
    schedule.filter(
      (item) =>
        item.status ===
        "blocked",
    ).length;

  const lateOrders =
    schedule.filter(
      (item) =>
        item.status ===
        "late",
    ).length;

  const totalLateOrBlocked =
    lateOrders +
    blockedOrders;

  const peak =
    calculatePeakDemand(
      schedule,
      machines,
    );

  const productionHoursBlocked =
    schedule
      .filter(
        (item) =>
          item.status ===
          "blocked",
      )
      .reduce(
        (sum, item) =>
          sum +
          (item.durationHours ||
            0),
        0,
      );

  return {
    totalEnergyCost:
      round(totalEnergyCost),

    lateOrders:
      totalLateOrBlocked,

    onTimeOrders:
      schedule.length -
      totalLateOrBlocked,

    peakDemand:
      peak.peakDemand,

    peakHour:
      peak.peakHour,

    averageMachineUtilization:
      calculateUtilization(
        schedule,
        machines,
      ),

    blockedOrders,

    productionHoursBlocked:
      round(
        productionHoursBlocked,
      ),
  };
};

/*
 * Create a blocked order.
 */
const createBlockedOrder = (
  order,
) => {
  return {
    orderId:
      order.orderId,

    product:
      order.product,

    machineId: null,

    machineName: null,

    startHour: null,

    endHour: null,

    durationHours:
      order.processingTimeHours,

    priority:
      order.priority,

    deadlineHour:
      order.deadlineHour,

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
 */
const runMachineDowntimeScenario = ({
  machineId,
}) => {
  if (
    typeof machineId !==
      "string" ||
    !machineId.trim()
  ) {
    throw new Error(
      "Machine ID is required.",
    );
  }

  const factoryData =
    getFactoryData();

  const machineExists =
    factoryData.machines.some(
      (machine) =>
        machine.machineId ===
        machineId,
    );

  if (!machineExists) {
    throw new Error(
      "Machine not found: " +
        machineId,
    );
  }

  /*
   * Normal factory optimization.
   */
  const currentResult =
    runOptimization({
      machines:
        cloneData(
          factoryData.machines,
        ),

      orders:
        cloneData(
          factoryData.orders,
        ),

      tariffs:
        cloneData(
          factoryData.tariffs,
        ),
    });

  /*
   * Remove failed machine.
   */
  const availableMachines =
    factoryData.machines.filter(
      (machine) =>
        machine.machineId !==
        machineId,
    );

  if (
    !availableMachines.length
  ) {
    throw new Error(
      "At least one machine must remain available.",
    );
  }

  /*
   * Determine which orders can
   * still be produced.
   */
  const schedulableOrders = [];
  const blockedOrders = [];

  for (const order of
    factoryData.orders) {
    const compatibleMachines =
      availableMachines.filter(
        (machine) => {
          if (
            !order.preferredMachineType
          ) {
            return true;
          }

          return (
            machine.type
              ?.toLowerCase() ===
            order.preferredMachineType.toLowerCase()
          );
        },
      );

    if (
      compatibleMachines.length >
      0
    ) {
      schedulableOrders.push(
        order,
      );
    } else {
      blockedOrders.push(
        createBlockedOrder(
          order,
        ),
      );
    }
  }

  /*
   * Optimize orders that still have
   * a physically compatible machine.
   */
  let optimizedSchedulableSchedule =
    [];

  if (
    schedulableOrders.length >
    0
  ) {
    const scenarioResult =
      runOptimization({
        machines:
          cloneData(
            availableMachines,
          ),

        orders:
          cloneData(
            schedulableOrders,
          ),

        tariffs:
          cloneData(
            factoryData.tariffs,
          ),
      });

    optimizedSchedulableSchedule =
      scenarioResult.optimizedSchedule;
  }

  /*
   * Combine rescheduled and blocked orders.
   */
  const scenarioSchedule = [
    ...optimizedSchedulableSchedule,
    ...blockedOrders,
  ];

  /*
   * Restore original order sequence.
   */
  const orderIndexMap =
    new Map(
      factoryData.orders.map(
        (order, index) => [
          order.orderId,
          index,
        ],
      ),
    );

  scenarioSchedule.sort(
    (a, b) =>
      orderIndexMap.get(
        a.orderId,
      ) -
      orderIndexMap.get(
        b.orderId,
      ),
  );

  const scenarioMetrics =
    calculateScenarioMetrics(
      scenarioSchedule,
      availableMachines,
    );

  const baselineMetrics =
    currentResult.optimizedMetrics;

  const baselineCost =
    baselineMetrics.totalEnergyCost;

  const scenarioCost =
    scenarioMetrics.totalEnergyCost;

  const baselinePeak =
    baselineMetrics.peakDemand;

  const scenarioPeak =
    scenarioMetrics.peakDemand;

  const baselineLate =
    baselineMetrics.lateOrders;

  const scenarioLate =
    scenarioMetrics.lateOrders;

  const scheduleChanges =
    compareSchedules(
      currentResult.optimizedSchedule,
      scenarioSchedule,
    );

  const costChange =
    scenarioCost -
    baselineCost;

  const costChangePercentage =
    baselineCost > 0
      ? (costChange /
          baselineCost) *
        100
      : 0;

  return {
    scenario: {
      type:
        "machine_downtime",

      machineId,
    },

    baseline: {
      metrics:
        baselineMetrics,

      schedule:
        currentResult.optimizedSchedule,
    },

    scenarioResult: {
      metrics:
        scenarioMetrics,

      schedule:
        scenarioSchedule,
    },

    impact: {
      /*
       * Do not present a lower energy
       * cost as a saving when orders
       * are blocked.
       */
      energyCostChange:
        blockedOrders.length >
        0
          ? null
          : round(
              costChange,
            ),

      energyCostChangePercentage:
        blockedOrders.length >
        0
          ? null
          : round(
              costChangePercentage,
            ),

      costComparisonValid:
        blockedOrders.length ===
        0,

      peakDemandChange:
        round(
          scenarioPeak -
            baselinePeak,
        ),

      lateOrdersChange:
        scenarioLate -
        baselineLate,

      ordersAffected:
        scheduleChanges.length,

      blockedOrders:
        blockedOrders.length,

      blockedOrderIds:
        blockedOrders.map(
          (order) =>
            order.orderId,
        ),

      productionHoursBlocked:
        scenarioMetrics.productionHoursBlocked,
    },

    scheduleChanges,
  };
};

/*
 * MACHINE MAINTENANCE SCENARIO
 *
 * The machine remains available before
 * and after the maintenance window.
 *
 * Example:
 *
 * Machine:
 * PRESS-01
 *
 * Maintenance:
 * 14:00 - 18:00
 *
 * Production:
 * 08:00 - 14:00
 * OR
 * 18:00 onwards
 */
const runMachineMaintenanceScenario = ({
  machineId,
  maintenanceStartHour,
  maintenanceDurationHours,
}) => {
  if (
    typeof machineId !==
      "string" ||
    !machineId.trim()
  ) {
    throw new Error(
      "Machine ID is required.",
    );
  }

  if (
    typeof maintenanceStartHour !==
      "number" ||
    !Number.isFinite(
      maintenanceStartHour,
    )
  ) {
    throw new Error(
      "Maintenance start hour must be a valid number.",
    );
  }

  if (
    typeof maintenanceDurationHours !==
      "number" ||
    !Number.isFinite(
      maintenanceDurationHours,
    ) ||
    maintenanceDurationHours <=
      0
  ) {
    throw new Error(
      "Maintenance duration must be greater than 0.",
    );
  }

  const factoryData =
    getFactoryData();

  const machine =
    factoryData.machines.find(
      (item) =>
        item.machineId ===
        machineId,
    );

  if (!machine) {
    throw new Error(
      "Machine not found: " +
        machineId,
    );
  }

  if (
    maintenanceStartHour < 8
  ) {
    throw new Error(
      "Maintenance cannot start before 08:00.",
    );
  }

  const machineEndHour =
    Math.min(
      8 +
        machine.availableHours,
      24,
    );

  const maintenanceEndHour =
    maintenanceStartHour +
    maintenanceDurationHours;

  if (
    maintenanceEndHour >
    machineEndHour
  ) {
    throw new Error(
      `Maintenance must finish by ${machineEndHour}:00.`,
    );
  }

  /*
   * Baseline optimization.
   */
  const currentResult =
    runOptimization({
      machines:
        cloneData(
          factoryData.machines,
        ),

      orders:
        cloneData(
          factoryData.orders,
        ),

      tariffs:
        cloneData(
          factoryData.tariffs,
        ),
    });

  /*
   * Clone factory machines so that
   * original seed data is never modified.
   */
  const scenarioMachines =
    cloneData(
      factoryData.machines,
    );

  const scenarioMachine =
    scenarioMachines.find(
      (item) =>
        item.machineId ===
        machineId,
    );

  scenarioMachine.maintenanceStartHour =
    maintenanceStartHour;

  scenarioMachine.maintenanceEndHour =
    maintenanceEndHour;

  /*
   * Run optimization with the
   * maintenance constraint.
   */
  const scenarioResult =
    runOptimization({
      machines:
        scenarioMachines,

      orders:
        cloneData(
          factoryData.orders,
        ),

      tariffs:
        cloneData(
          factoryData.tariffs,
        ),
    });

  const baselineMetrics =
    currentResult.optimizedMetrics;

  const scenarioMetrics =
    scenarioResult.optimizedMetrics;

  const baselineCost =
    baselineMetrics.totalEnergyCost;

  const scenarioCost =
    scenarioMetrics.totalEnergyCost;

  const costChange =
    scenarioCost -
    baselineCost;

  const costChangePercentage =
    baselineCost > 0
      ? (costChange /
          baselineCost) *
        100
      : 0;

  const scheduleChanges =
    compareSchedules(
      currentResult.optimizedSchedule,
      scenarioResult.optimizedSchedule,
    );

  return {
    scenario: {
      type:
        "machine_maintenance",

      machineId,

      maintenanceStartHour,

      maintenanceEndHour,

      maintenanceDurationHours,
    },

    baseline: {
      metrics:
        baselineMetrics,

      schedule:
        currentResult.optimizedSchedule,
    },

    scenarioResult: {
      metrics:
        scenarioMetrics,

      schedule:
        scenarioResult.optimizedSchedule,
    },

    impact: {
      energyCostChange:
        round(costChange),

      energyCostChangePercentage:
        round(
          costChangePercentage,
        ),

      costComparisonValid:
        true,

      peakDemandChange:
        round(
          scenarioMetrics.peakDemand -
            baselineMetrics.peakDemand,
        ),

      lateOrdersChange:
        scenarioMetrics.lateOrders -
        baselineMetrics.lateOrders,

      ordersAffected:
        scheduleChanges.length,

      maintenanceWindow: {
        start:
          maintenanceStartHour,

        end:
          maintenanceEndHour,
      },
    },

    scheduleChanges,
  };
};

/*
 * ENERGY PRICE SCENARIO
 */
const runEnergyPriceScenario = ({
  percentage,
}) => {
  if (
    typeof percentage !==
      "number" ||
    !Number.isFinite(
      percentage,
    )
  ) {
    throw new Error(
      "Energy price percentage must be a valid number.",
    );
  }

  if (percentage < -90) {
    throw new Error(
      "Energy price reduction cannot exceed 90%.",
    );
  }

  if (percentage > 500) {
    throw new Error(
      "Energy price increase cannot exceed 500%.",
    );
  }

  const factoryData =
    getFactoryData();

  /*
   * Create scenario tariffs
   * without modifying original data.
   */
  const scenarioTariffs =
    applyEnergyPriceChange(
      cloneData(
        factoryData.tariffs,
      ),
      percentage,
    );

  /*
   * Baseline optimization.
   */
  const currentResult =
    runOptimization({
      machines:
        cloneData(
          factoryData.machines,
        ),

      orders:
        cloneData(
          factoryData.orders,
        ),

      tariffs:
        cloneData(
          factoryData.tariffs,
        ),
    });

  /*
   * Scenario optimization.
   */
  const scenarioResult =
    runOptimization({
      machines:
        cloneData(
          factoryData.machines,
        ),

      orders:
        cloneData(
          factoryData.orders,
        ),

      tariffs:
        scenarioTariffs,
    });

  const baselineCost =
    currentResult.optimizedMetrics
      .totalEnergyCost;

  const scenarioCost =
    scenarioResult.optimizedMetrics
      .totalEnergyCost;

  const costChange =
    scenarioCost -
    baselineCost;

  const costChangePercentage =
    baselineCost > 0
      ? (costChange /
          baselineCost) *
        100
      : 0;

  const baselinePeak =
    currentResult.optimizedMetrics
      .peakDemand;

  const scenarioPeak =
    scenarioResult.optimizedMetrics
      .peakDemand;

  const baselineLate =
    currentResult.optimizedMetrics
      .lateOrders;

  const scenarioLate =
    scenarioResult.optimizedMetrics
      .lateOrders;

  const scheduleChanges =
    compareSchedules(
      currentResult.optimizedSchedule,
      scenarioResult.optimizedSchedule,
    );

  return {
    scenario: {
      type:
        "energy_price",

      percentage,
    },

    baseline: {
      metrics:
        currentResult.optimizedMetrics,

      schedule:
        currentResult.optimizedSchedule,
    },

    scenarioResult: {
      metrics:
        scenarioResult.optimizedMetrics,

      schedule:
        scenarioResult.optimizedSchedule,

      tariffs:
        scenarioTariffs,
    },

    impact: {
      energyCostChange:
        round(costChange),

      energyCostChangePercentage:
        round(
          costChangePercentage,
        ),

      peakDemandChange:
        round(
          scenarioPeak -
            baselinePeak,
        ),

      lateOrdersChange:
        scenarioLate -
        baselineLate,

      ordersAffected:
        scheduleChanges.length,
    },

    scheduleChanges,
  };
};

/*
 * DEMAND CHANGE SCENARIO
 */
const runDemandChangeScenario = ({
  percentage,
}) => {
  if (
    typeof percentage !==
      "number" ||
    !Number.isFinite(
      percentage,
    )
  ) {
    throw new Error(
      "Demand change percentage must be a valid number.",
    );
  }

  if (percentage < -90) {
    throw new Error(
      "Demand reduction cannot exceed 90%.",
    );
  }

  if (percentage > 200) {
    throw new Error(
      "Demand increase cannot exceed 200%.",
    );
  }

  const factoryData =
    getFactoryData();

  /*
   * Create changed demand orders
   * without modifying original data.
   */
  const scenarioOrders =
    applyDemandChange(
      cloneData(
        factoryData.orders,
      ),
      percentage,
    );

  /*
   * Baseline optimization.
   */
  const currentResult =
    runOptimization({
      machines:
        cloneData(
          factoryData.machines,
        ),

      orders:
        cloneData(
          factoryData.orders,
        ),

      tariffs:
        cloneData(
          factoryData.tariffs,
        ),
    });

  /*
   * Scenario optimization.
   */
  const scenarioResult =
    runOptimization({
      machines:
        cloneData(
          factoryData.machines,
        ),

      orders:
        scenarioOrders,

      tariffs:
        cloneData(
          factoryData.tariffs,
        ),
    });

  const baselineMetrics =
    currentResult.optimizedMetrics;

  const scenarioMetrics =
    scenarioResult.optimizedMetrics;

  const baselineCost =
    baselineMetrics.totalEnergyCost;

  const scenarioCost =
    scenarioMetrics.totalEnergyCost;

  const costChange =
    scenarioCost -
    baselineCost;

  const costChangePercentage =
    baselineCost > 0
      ? (costChange /
          baselineCost) *
        100
      : 0;

  const scheduleChanges =
    compareSchedules(
      currentResult.optimizedSchedule,
      scenarioResult.optimizedSchedule,
    );

  const baselineProductionHours =
    factoryData.orders.reduce(
      (sum, order) =>
        sum +
        order.processingTimeHours,
      0,
    );

  const scenarioProductionHours =
    scenarioOrders.reduce(
      (sum, order) =>
        sum +
        order.processingTimeHours,
      0,
    );

  const baselineQuantity =
    factoryData.orders.reduce(
      (sum, order) =>
        sum +
        (order.quantity || 0),
      0,
    );

  const scenarioQuantity =
    scenarioOrders.reduce(
      (sum, order) =>
        sum +
        (order.quantity || 0),
      0,
    );

  return {
    scenario: {
      type:
        "demand_change",

      percentage,
    },

    baseline: {
      metrics:
        baselineMetrics,

      schedule:
        currentResult.optimizedSchedule,
    },

    scenarioResult: {
      metrics:
        scenarioMetrics,

      schedule:
        scenarioResult.optimizedSchedule,

      orders:
        scenarioOrders,
    },

    impact: {
      energyCostChange:
        round(costChange),

      energyCostChangePercentage:
        round(
          costChangePercentage,
        ),

      costComparisonValid:
        true,

      peakDemandChange:
        round(
          scenarioMetrics.peakDemand -
            baselineMetrics.peakDemand,
        ),

      lateOrdersChange:
        scenarioMetrics.lateOrders -
        baselineMetrics.lateOrders,

      ordersAffected:
        scheduleChanges.length,

      demandChangePercentage:
        percentage,

      baselineQuantity,

      scenarioQuantity,

      additionalUnits:
        scenarioQuantity -
        baselineQuantity,

      baselineProductionHours:
        round(
          baselineProductionHours,
        ),

      scenarioProductionHours:
        round(
          scenarioProductionHours,
        ),

      additionalProductionHours:
        round(
          scenarioProductionHours -
            baselineProductionHours,
        ),
    },

    scheduleChanges,
  };
};

/*
 * MAIN SIMULATION DISPATCHER
 */
const runSimulation = ({
  type,
  percentage,
  machineId,
  maintenanceStartHour,
  maintenanceDurationHours,
}) => {
  if (!type) {
    throw new Error(
      "Simulation type is required.",
    );
  }

  if (
    type ===
    "energy_price"
  ) {
    return runEnergyPriceScenario({
      percentage,
    });
  }

  if (
    type ===
    "machine_downtime"
  ) {
    return runMachineDowntimeScenario({
      machineId,
    });
  }

  if (
    type ===
    "machine_maintenance"
  ) {
    return runMachineMaintenanceScenario(
      {
        machineId,

        maintenanceStartHour,

        maintenanceDurationHours,
      },
    );
  }

  if (
    type ===
    "demand_change"
  ) {
    return runDemandChangeScenario({
      percentage,
    });
  }

  throw new Error(
    "Unsupported simulation type: " +
      type,
  );
};

module.exports = {
  runSimulation,

  runEnergyPriceScenario,

  runMachineDowntimeScenario,

  runMachineMaintenanceScenario,

  runDemandChangeScenario,
};