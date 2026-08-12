const PRIORITY_WEIGHT = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

const SLOT_START_HOUR = 8;
const SLOT_END_HOUR = 24;

const ENERGY_WEIGHT = 3;
const PEAK_WEIGHT = 5;
const DEADLINE_WEIGHT = 5000;
const UTILIZATION_WEIGHT = 0.5;

const clamp = (value, min, max) => {
  return Math.min(Math.max(value, min), max);
};

const getMachineEndHour = (machine) => {
  return Math.min(SLOT_START_HOUR + machine.availableHours, SLOT_END_HOUR);
};

const getTariffForHour = (hour, tariffs) => {
  const tariff = tariffs.find((item) => {
    return hour >= item.startHour && hour < item.endHour;
  });

  return (
    tariff || {
      pricePerKwh: 10,
      isPeak: false,
      label: "Default",
    }
  );
};

const calculateEnergyCost = ({ machine, startHour, endHour, tariffs }) => {
  let totalCost = 0;

  for (let hour = Math.floor(startHour); hour < Math.ceil(endHour); hour += 1) {
    const segmentStart = Math.max(startHour, hour);

    const segmentEnd = Math.min(endHour, hour + 1);

    const duration = segmentEnd - segmentStart;

    if (duration <= 0) {
      continue;
    }

    const tariff = getTariffForHour(hour, tariffs);

    totalCost += machine.powerConsumptionKw * duration * tariff.pricePerKwh;
  }

  return Number(totalCost.toFixed(2));
};

const isCompatibleMachine = (order, machine) => {
  if (!order.preferredMachineType) {
    return true;
  }

  return (
    order.preferredMachineType.toLowerCase() === machine.type.toLowerCase()
  );
};

const getOrderUrgency = (order) => {
  const priority = PRIORITY_WEIGHT[order.priority] || 1;

  const deadline =
    typeof order.deadlineHour === "number" ? order.deadlineHour : 23;

  const urgency = clamp((24 - deadline) / 24, 0, 1);

  return priority * 10 + urgency * 10;
};

const calculatePeakDemand = ({ schedule, machines, tariffs }) => {
  let peakDemand = 0;
  let peakHour = null;

  for (let hour = SLOT_START_HOUR; hour < SLOT_END_HOUR; hour += 1) {
    const tariff = getTariffForHour(hour, tariffs);

    if (!tariff.isPeak) {
      continue;
    }

    let load = 0;

    for (const item of schedule) {
      if (item.startHour <= hour && item.endHour > hour) {
        const machine = machines.find(
          (candidate) => candidate.machineId === item.machineId,
        );

        if (machine) {
          load += machine.powerConsumptionKw;
        }
      }
    }

    if (load > peakDemand) {
      peakDemand = load;
      peakHour = hour;
    }
  }

  return {
    peakDemand: Number(peakDemand.toFixed(2)),
    peakHour,
  };
};

const calculateUtilization = ({ schedule, machines }) => {
  if (!machines.length) {
    return 0;
  }

  const hoursByMachine = schedule.reduce((result, item) => {
    result[item.machineId] = (result[item.machineId] || 0) + item.durationHours;

    return result;
  }, {});

  const total = machines.reduce((sum, machine) => {
    const used = hoursByMachine[machine.machineId] || 0;

    const utilization =
      machine.availableHours > 0 ? (used / machine.availableHours) * 100 : 0;

    return sum + clamp(utilization, 0, 100);
  }, 0);

  return Number((total / machines.length).toFixed(2));
};

const calculateMetrics = ({ schedule, machines, tariffs }) => {
  const totalEnergyCost = schedule.reduce(
    (sum, item) => sum + item.energyCost,
    0,
  );

  const lateOrders = schedule.filter((item) => item.status === "late").length;

  const peak = calculatePeakDemand({
    schedule,
    machines,
    tariffs,
  });

  return {
    totalEnergyCost: Number(totalEnergyCost.toFixed(2)),
    lateOrders,
    onTimeOrders: schedule.length - lateOrders,
    peakDemand: peak.peakDemand,
    peakHour: peak.peakHour,
    averageMachineUtilization: calculateUtilization({
      schedule,
      machines,
    }),
  };
};

const createBaselineSchedule = ({ machines, orders, tariffs }) => {
  const nextAvailable = {};

  for (const machine of machines) {
    nextAvailable[machine.machineId] = SLOT_START_HOUR;
  }

  const schedule = [];

  for (const order of orders) {
    let machine = machines.find((candidate) =>
      isCompatibleMachine(order, candidate),
    );

    if (!machine) {
      machine = machines[0];
    }

    const startHour = nextAvailable[machine.machineId];

    const endHour = startHour + order.processingTimeHours;

    const machineEnd = getMachineEndHour(machine);

    const availabilityMiss = Math.max(0, endHour - machineEnd);

    const deadlineMiss = Math.max(0, endHour - order.deadlineHour);

    schedule.push({
      orderId: order.orderId,
      product: order.product,
      machineId: machine.machineId,
      machineName: machine.name,
      startHour,
      endHour,
      durationHours: order.processingTimeHours,
      priority: order.priority,
      deadlineHour: order.deadlineHour,
      energyCost: calculateEnergyCost({
        machine,
        startHour,
        endHour,
        tariffs,
      }),
      deadlineMiss: Math.max(availabilityMiss, deadlineMiss),
      status: availabilityMiss === 0 && deadlineMiss === 0 ? "on-time" : "late",
    });

    nextAvailable[machine.machineId] = endHour;
  }

  return schedule;
};

const optimizeSchedule = ({ machines, orders, tariffs }) => {
  if (!machines.length) {
    throw new Error("At least one machine is required.");
  }

  if (!orders.length) {
    throw new Error("At least one production order is required.");
  }

  const sortedOrders = [...orders].sort(
    (a, b) => getOrderUrgency(b) - getOrderUrgency(a),
  );

  let bestSchedule = null;
  let bestScore = Infinity;

  const search = (orderIndex, currentSchedule, machineNextAvailable) => {
    if (orderIndex >= sortedOrders.length) {
      const metrics = calculateMetrics({
        schedule: currentSchedule,
        machines,
        tariffs,
      });

      const totalDeadlineMiss = currentSchedule.reduce(
        (sum, item) => sum + item.deadlineMiss,
        0,
      );

      const score =
        metrics.totalEnergyCost * ENERGY_WEIGHT +
        metrics.peakDemand * PEAK_WEIGHT +
        totalDeadlineMiss * DEADLINE_WEIGHT;

      if (score < bestScore) {
        bestScore = score;
        bestSchedule = currentSchedule.map((item) => ({
          ...item,
        }));
      }

      return;
    }

    const order = sortedOrders[orderIndex];

    const compatibleMachines = machines.filter((machine) =>
      isCompatibleMachine(order, machine),
    );

    const candidateMachines =
      compatibleMachines.length > 0 ? compatibleMachines : machines;

    for (const machine of candidateMachines) {
      const machineEnd = getMachineEndHour(machine);

      const earliestStart = Math.max(
        SLOT_START_HOUR,
        machineNextAvailable[machine.machineId] ?? SLOT_START_HOUR,
      );

      const latestStart = machineEnd - order.processingTimeHours;

      for (
        let startHour = Math.ceil(earliestStart);
        startHour <= latestStart;
        startHour += 1
      ) {
        const endHour = startHour + order.processingTimeHours;

        const deadlineMiss = Math.max(0, endHour - order.deadlineHour);

        const energyCost = calculateEnergyCost({
          machine,
          startHour,
          endHour,
          tariffs,
        });

        const candidate = {
          orderId: order.orderId,
          product: order.product,
          machineId: machine.machineId,
          machineName: machine.name,
          startHour,
          endHour,
          durationHours: order.processingTimeHours,
          priority: order.priority,
          deadlineHour: order.deadlineHour,
          energyCost,
          deadlineMiss,
          status: deadlineMiss === 0 ? "on-time" : "late",
        };

        const nextState = {
          ...machineNextAvailable,
          [machine.machineId]: endHour,
        };

        const partialSchedule = [...currentSchedule, candidate];

        const partialMetrics = calculateMetrics({
          schedule: partialSchedule,
          machines,
          tariffs,
        });

        const partialDeadlineMiss = partialSchedule.reduce(
          (sum, item) => sum + item.deadlineMiss,
          0,
        );

        const partialScore =
          partialMetrics.totalEnergyCost * ENERGY_WEIGHT +
          partialMetrics.peakDemand * PEAK_WEIGHT +
          partialDeadlineMiss * DEADLINE_WEIGHT;

        // Small pruning optimization.
        if (partialScore <= bestScore) {
          search(orderIndex + 1, partialSchedule, nextState);
        }

        if (bestSchedule === null) {
          search(orderIndex + 1, partialSchedule, nextState);
        }
      }
    }
  };

  search(0, [], {});

  if (!bestSchedule) {
    throw new Error(
      "Unable to schedule all production orders with the current machine constraints.",
    );
  }

  // Sort result back by original order sequence.
  const orderIndexMap = new Map(
    orders.map((order, index) => [order.orderId, index]),
  );

  bestSchedule.sort(
    (a, b) => orderIndexMap.get(a.orderId) - orderIndexMap.get(b.orderId),
  );

  return bestSchedule;
};

const runOptimization = ({ machines, orders, tariffs }) => {
  const baselineSchedule = createBaselineSchedule({
    machines,
    orders,
    tariffs,
  });

  const optimizedSchedule = optimizeSchedule({
    machines,
    orders,
    tariffs,
  });

  const baselineMetrics = calculateMetrics({
    schedule: baselineSchedule,
    machines,
    tariffs,
  });

  const optimizedMetrics = calculateMetrics({
    schedule: optimizedSchedule,
    machines,
    tariffs,
  });

  const energySavings =
    baselineMetrics.totalEnergyCost - optimizedMetrics.totalEnergyCost;

  const savingsPercentage =
    baselineMetrics.totalEnergyCost > 0
      ? (energySavings / baselineMetrics.totalEnergyCost) * 100
      : 0;

  const peakDemandReduction =
    baselineMetrics.peakDemand - optimizedMetrics.peakDemand;

  const peakDemandReductionPercentage =
    baselineMetrics.peakDemand > 0
      ? (peakDemandReduction / baselineMetrics.peakDemand) * 100
      : 0;

  return {
    baselineSchedule,
    optimizedSchedule,
    baselineMetrics,
    optimizedMetrics,
    impact: {
      energySavings: Number(energySavings.toFixed(2)),

      savingsPercentage: Number(savingsPercentage.toFixed(2)),

      deadlineImprovement:
        baselineMetrics.lateOrders - optimizedMetrics.lateOrders,

      peakDemandReduction: Number(peakDemandReduction.toFixed(2)),

      peakDemandReductionPercentage: Number(
        peakDemandReductionPercentage.toFixed(2),
      ),
    },
  };
};

module.exports = {
  runOptimization,
};
