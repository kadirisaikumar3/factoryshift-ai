const PRIORITY_WEIGHT = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

const SLOT_START_HOUR = 8;
const SLOT_END_HOUR = 24;

// Optimization weights.
const ENERGY_WEIGHT = 0.4;
const PEAK_WEIGHT = 0.6;
const DEADLINE_WEIGHT = 5000;
const UTILIZATION_WEIGHT = 0.5;

const clamp = (value, min, max) => {
  return Math.min(Math.max(value, min), max);
};

const getMachineEndHour = (machine) => {
  return Math.min(
    SLOT_START_HOUR + machine.availableHours,
    SLOT_END_HOUR,
  );
};

/*
 * Check whether a production window overlaps
 * a machine maintenance window.
 *
 * Example:
 *
 * Maintenance: 14:00 - 18:00
 *
 * 13:00 - 15:00  -> overlap
 * 14:00 - 18:00  -> overlap
 * 16:00 - 20:00  -> overlap
 * 18:00 - 21:00  -> no overlap
 */
const overlapsMaintenance = (
  machine,
  startHour,
  endHour,
) => {
  if (
    typeof machine.maintenanceStartHour !== "number" ||
    typeof machine.maintenanceEndHour !== "number"
  ) {
    return false;
  }

  return (
    startHour < machine.maintenanceEndHour &&
    endHour > machine.maintenanceStartHour
  );
};

/*
 * Calculate effective production hours for a machine.
 *
 * Normal machine:
 * availableHours remains unchanged.
 *
 * Machine with maintenance:
 * maintenance hours are removed from usable capacity.
 */
const getEffectiveAvailableHours = (machine) => {
  const originalHours = Math.max(
    0,
    Number(machine.availableHours) || 0,
  );

  if (
    typeof machine.maintenanceStartHour !== "number" ||
    typeof machine.maintenanceEndHour !== "number"
  ) {
    return originalHours;
  }

  const machineStartHour = SLOT_START_HOUR;
  const machineEndHour = getMachineEndHour(machine);

  const maintenanceStart = Math.max(
    machineStartHour,
    machine.maintenanceStartHour,
  );

  const maintenanceEnd = Math.min(
    machineEndHour,
    machine.maintenanceEndHour,
  );

  const maintenanceHours = Math.max(
    0,
    maintenanceEnd - maintenanceStart,
  );

  return Math.max(
    0,
    originalHours - maintenanceHours,
  );
};

const getTariffForHour = (hour, tariffs) => {
  const tariff = tariffs.find((item) => {
    return (
      hour >= item.startHour &&
      hour < item.endHour
    );
  });

  return (
    tariff || {
      pricePerKwh: 10,
      isPeak: false,
      label: "Default",
    }
  );
};

const calculateEnergyCost = ({
  machine,
  startHour,
  endHour,
  tariffs,
}) => {
  let totalCost = 0;

  for (
    let hour = Math.floor(startHour);
    hour < Math.ceil(endHour);
    hour += 1
  ) {
    const segmentStart = Math.max(
      startHour,
      hour,
    );

    const segmentEnd = Math.min(
      endHour,
      hour + 1,
    );

    const duration =
      segmentEnd - segmentStart;

    if (duration <= 0) {
      continue;
    }

    const tariff =
      getTariffForHour(hour, tariffs);

    totalCost +=
      machine.powerConsumptionKw *
      duration *
      tariff.pricePerKwh;
  }

  return Number(
    totalCost.toFixed(2),
  );
};

const isCompatibleMachine = (
  order,
  machine,
) => {
  if (!order.preferredMachineType) {
    return true;
  }

  if (!machine.type) {
    return false;
  }

  return (
    order.preferredMachineType.toLowerCase() ===
    machine.type.toLowerCase()
  );
};

const getOrderUrgency = (order) => {
  const priority =
    PRIORITY_WEIGHT[order.priority] || 1;

  const deadline =
    typeof order.deadlineHour === "number"
      ? order.deadlineHour
      : 23;

  const urgency = clamp(
    (24 - deadline) / 24,
    0,
    1,
  );

  return (
    priority * 10 +
    urgency * 10
  );
};

const calculatePeakDemand = ({
  schedule,
  machines,
}) => {
  let peakDemand = 0;
  let peakHour = null;

  for (
    let hour = SLOT_START_HOUR;
    hour < SLOT_END_HOUR;
    hour += 1
  ) {
    let load = 0;

    for (const item of schedule) {
      if (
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
            machine.powerConsumptionKw;
        }
      }
    }

    if (load > peakDemand) {
      peakDemand = load;
      peakHour = hour;
    }
  }

  return {
    peakDemand: Number(
      peakDemand.toFixed(2),
    ),
    peakHour,
  };
};

const calculateUtilization = ({
  schedule,
  machines,
}) => {
  if (!machines.length) {
    return 0;
  }

  const hoursByMachine =
    schedule.reduce(
      (result, item) => {
        if (!item.machineId) {
          return result;
        }

        result[item.machineId] =
          (result[item.machineId] || 0) +
          (item.durationHours || 0);

        return result;
      },
      {},
    );

  const total = machines.reduce(
    (sum, machine) => {
      const used =
        hoursByMachine[
          machine.machineId
        ] || 0;

      const effectiveHours =
        getEffectiveAvailableHours(
          machine,
        );

      const utilization =
        effectiveHours > 0
          ? (used / effectiveHours) * 100
          : 0;

      return (
        sum +
        clamp(
          utilization,
          0,
          100,
        )
      );
    },
    0,
  );

  return Number(
    (
      total / machines.length
    ).toFixed(2),
  );
};

const calculateMetrics = ({
  schedule,
  machines,
  tariffs,
}) => {
  const totalEnergyCost =
    schedule.reduce(
      (sum, item) =>
        sum + (item.energyCost || 0),
      0,
    );

  const lateOrders =
    schedule.filter(
      (item) =>
        item.status === "late",
    ).length;

  const peak =
    calculatePeakDemand({
      schedule,
      machines,
    });

  return {
    totalEnergyCost: Number(
      totalEnergyCost.toFixed(2),
    ),

    lateOrders,

    onTimeOrders:
      schedule.length - lateOrders,

    peakDemand:
      peak.peakDemand,

    peakHour:
      peak.peakHour,

    averageMachineUtilization:
      calculateUtilization({
        schedule,
        machines,
      }),
  };
};

/*
 * Creates the conventional baseline schedule.
 *
 * IMPORTANT:
 * This remains intentionally simple.
 *
 * The actual optimized schedule is where
 * maintenance constraints are enforced.
 */
const createBaselineSchedule = ({
  machines,
  orders,
  tariffs,
}) => {
  if (!machines.length) {
    throw new Error(
      "At least one machine is required.",
    );
  }

  if (!orders.length) {
    throw new Error(
      "At least one production order is required.",
    );
  }

  const nextAvailable = {};

  for (const machine of machines) {
    nextAvailable[
      machine.machineId
    ] = SLOT_START_HOUR;
  }

  const schedule = [];

  for (const order of orders) {
    const compatibleMachines =
      machines.filter(
        (machine) =>
          isCompatibleMachine(
            order,
            machine,
          ),
      );

    /*
     * Normal case:
     * Use compatible machines.
     *
     * Downtime case:
     * If no compatible machine exists,
     * use available machines so that
     * the baseline remains calculable.
     */
    const candidateMachines =
      compatibleMachines.length > 0
        ? compatibleMachines
        : machines;

    const machine =
      candidateMachines[0];

    if (!machine) {
      throw new Error(
        `Unable to find an available machine for order ${order.orderId}.`,
      );
    }

    const startHour =
      nextAvailable[
        machine.machineId
      ];

    const endHour =
      startHour +
      order.processingTimeHours;

    const machineEnd =
      getMachineEndHour(
        machine,
      );

    const availabilityMiss =
      Math.max(
        0,
        endHour - machineEnd,
      );

    const deadlineMiss =
      Math.max(
        0,
        endHour -
          order.deadlineHour,
      );

    schedule.push({
      orderId:
        order.orderId,

      product:
        order.product,

      machineId:
        machine.machineId,

      machineName:
        machine.name,

      startHour,

      endHour,

      durationHours:
        order.processingTimeHours,

      priority:
        order.priority,

      deadlineHour:
        order.deadlineHour,

      energyCost:
        calculateEnergyCost({
          machine,
          startHour,
          endHour,
          tariffs,
        }),

      deadlineMiss:
        Math.max(
          availabilityMiss,
          deadlineMiss,
        ),

      status:
        availabilityMiss === 0 &&
        deadlineMiss === 0
          ? "on-time"
          : "late",
    });

    nextAvailable[
      machine.machineId
    ] = endHour;
  }

  return schedule;
};

const optimizeSchedule = ({
  machines,
  orders,
  tariffs,
  baselineMetrics,
}) => {
  if (!machines.length) {
    throw new Error(
      "At least one machine is required.",
    );
  }

  if (!orders.length) {
    throw new Error(
      "At least one production order is required.",
    );
  }

  const sortedOrders =
    [...orders].sort(
      (a, b) =>
        getOrderUrgency(b) -
        getOrderUrgency(a),
    );

  let bestSchedule = null;
  let bestScore = Infinity;

  const search = (
    orderIndex,
    currentSchedule,
    machineNextAvailable,
  ) => {
    /*
     * Base case:
     * All orders have been assigned.
     */
    if (
      orderIndex >=
      sortedOrders.length
    ) {
      const metrics =
        calculateMetrics({
          schedule:
            currentSchedule,
          machines,
          tariffs,
        });

      const totalDeadlineMiss =
        currentSchedule.reduce(
          (sum, item) =>
            sum +
            (item.deadlineMiss ||
              0),
          0,
        );

      const normalizedEnergy =
        baselineMetrics.totalEnergyCost >
        0
          ? metrics.totalEnergyCost /
            baselineMetrics.totalEnergyCost
          : 1;

      const normalizedPeak =
        baselineMetrics.peakDemand >
        0
          ? metrics.peakDemand /
            baselineMetrics.peakDemand
          : 1;

      /*
       * Lower score is better.
       *
       * Energy cost = 40%
       * Peak demand = 60%
       * Deadline misses = very large penalty
       */
      const score =
        normalizedEnergy *
          ENERGY_WEIGHT +
        normalizedPeak *
          PEAK_WEIGHT +
        totalDeadlineMiss *
          DEADLINE_WEIGHT;

      if (score < bestScore) {
        bestScore = score;

        bestSchedule =
          currentSchedule.map(
            (item) => ({
              ...item,
            }),
          );
      }

      return;
    }

    const order =
      sortedOrders[orderIndex];

    const compatibleMachines =
      machines.filter(
        (machine) =>
          isCompatibleMachine(
            order,
            machine,
          ),
      );

    /*
     * MACHINE-DOWNTIME BEHAVIOR
     *
     * If no compatible machine remains,
     * evaluate all machines.
     *
     * The Machine Downtime scenario
     * separately protects incompatible
     * orders by filtering them before
     * calling the optimizer.
     */
    const candidateMachines =
      compatibleMachines.length > 0
        ? compatibleMachines
        : machines;

    for (const machine of candidateMachines) {
      const machineEnd =
        getMachineEndHour(
          machine,
        );

      const earliestStart =
        Math.max(
          SLOT_START_HOUR,
          machineNextAvailable[
            machine.machineId
          ] ??
            SLOT_START_HOUR,
        );

      const latestStart =
        machineEnd -
        order.processingTimeHours;

      /*
       * If this machine cannot fit
       * the complete order, skip it.
       */
      if (
        latestStart <
        earliestStart
      ) {
        continue;
      }

      /*
       * Try every valid starting hour.
       */
      for (
        let startHour =
          Math.ceil(
            earliestStart,
          );
        startHour <=
        latestStart;
        startHour += 1
      ) {
        const endHour =
          startHour +
          order.processingTimeHours;

        /*
         * MACHINE MAINTENANCE CONSTRAINT
         *
         * A production order cannot overlap
         * the maintenance window.
         */
        if (
          overlapsMaintenance(
            machine,
            startHour,
            endHour,
          )
        ) {
          continue;
        }

        const deadlineMiss =
          Math.max(
            0,
            endHour -
              order.deadlineHour,
          );

        const energyCost =
          calculateEnergyCost({
            machine,
            startHour,
            endHour,
            tariffs,
          });

        const candidate = {
          orderId:
            order.orderId,

          product:
            order.product,

          machineId:
            machine.machineId,

          machineName:
            machine.name,

          startHour,

          endHour,

          durationHours:
            order.processingTimeHours,

          priority:
            order.priority,

          deadlineHour:
            order.deadlineHour,

          energyCost,

          deadlineMiss,

          status:
            deadlineMiss === 0
              ? "on-time"
              : "late",
        };

        const nextState = {
          ...machineNextAvailable,

          [machine.machineId]:
            endHour,
        };

        const partialSchedule = [
          ...currentSchedule,
          candidate,
        ];

        /*
         * Exhaustive search is intentional
         * for the current hackathon MVP.
         */
        search(
          orderIndex + 1,
          partialSchedule,
          nextState,
        );
      }
    }
  };

  search(0, [], {});

  if (!bestSchedule) {
    throw new Error(
      "Unable to schedule all production orders with the current machine constraints.",
    );
  }

  /*
   * Sort result back to original
   * order sequence.
   */
  const orderIndexMap =
    new Map(
      orders.map(
        (order, index) => [
          order.orderId,
          index,
        ],
      ),
    );

  bestSchedule.sort(
    (a, b) =>
      orderIndexMap.get(
        a.orderId,
      ) -
      orderIndexMap.get(
        b.orderId,
      ),
  );

  return bestSchedule;
};

const runOptimization = ({
  machines,
  orders,
  tariffs,
}) => {
  /*
   * 1. Conventional baseline schedule.
   */
  const baselineSchedule =
    createBaselineSchedule({
      machines,
      orders,
      tariffs,
    });

  /*
   * 2. Baseline metrics.
   */
  const baselineMetrics =
    calculateMetrics({
      schedule:
        baselineSchedule,
      machines,
      tariffs,
    });

  /*
   * 3. Generate optimized schedule.
   */
  const optimizedSchedule =
    optimizeSchedule({
      machines,
      orders,
      tariffs,
      baselineMetrics,
    });

  /*
   * 4. Optimized metrics.
   */
  const optimizedMetrics =
    calculateMetrics({
      schedule:
        optimizedSchedule,
      machines,
      tariffs,
    });

  /*
   * 5. Energy savings.
   */
  const energySavings =
    baselineMetrics.totalEnergyCost -
    optimizedMetrics.totalEnergyCost;

  const savingsPercentage =
    baselineMetrics.totalEnergyCost >
    0
      ? (energySavings /
          baselineMetrics.totalEnergyCost) *
        100
      : 0;

  /*
   * 6. Peak demand reduction.
   */
  const peakDemandReduction =
    baselineMetrics.peakDemand -
    optimizedMetrics.peakDemand;

  const peakDemandReductionPercentage =
    baselineMetrics.peakDemand >
    0
      ? (peakDemandReduction /
          baselineMetrics.peakDemand) *
        100
      : 0;

  return {
    baselineSchedule,

    optimizedSchedule,

    baselineMetrics,

    optimizedMetrics,

    impact: {
      energySavings:
        Number(
          energySavings.toFixed(2),
        ),

      savingsPercentage:
        Number(
          savingsPercentage.toFixed(2),
        ),

      deadlineImprovement:
        baselineMetrics.lateOrders -
        optimizedMetrics.lateOrders,

      peakDemandReduction:
        Number(
          peakDemandReduction.toFixed(2),
        ),

      peakDemandReductionPercentage:
        Number(
          peakDemandReductionPercentage.toFixed(
            2,
          ),
        ),
    },
  };
};

module.exports = {
  runOptimization,
};