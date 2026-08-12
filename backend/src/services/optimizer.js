const PRIORITY_WEIGHT = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
};

const SLOT_START_HOUR = 8;
const SLOT_END_HOUR = 24;

// Optimization weights.
// These are intentionally transparent so we can explain them to judges.
const ENERGY_WEIGHT = 3;
const PEAK_WEIGHT = 5;
const DEADLINE_WEIGHT = 5000;
const UTILIZATION_WEIGHT = 0.5;

const clamp = (value, min, max) => {
  return Math.min(Math.max(value, min), max);
};

const getTariffForHour = (hour, tariffs) => {
  const matchingTariff = tariffs.find((tariff) => {
    return hour >= tariff.startHour && hour < tariff.endHour;
  });

  return (
    matchingTariff || {
      pricePerKwh: 10,
      isPeak: false,
      label: "Default",
    }
  );
};

/**
 * Calculates the exact energy cost of a production interval.
 *
 * Example:
 * A 3-hour job from 17:00 to 20:00 can cross:
 * 17-19 peak tariff
 * 19-20 evening tariff
 */
const calculateIntervalEnergyCost = ({
  machine,
  startHour,
  endHour,
  tariffs,
}) => {
  let totalCost = 0;

  const firstHour = Math.floor(startHour);
  const lastHour = Math.ceil(endHour);

  for (let hour = firstHour; hour < lastHour; hour += 1) {
    const segmentStart = Math.max(startHour, hour);

    const segmentEnd = Math.min(endHour, hour + 1);

    const segmentHours = Math.max(0, segmentEnd - segmentStart);

    if (segmentHours <= 0) {
      continue;
    }

    const tariff = getTariffForHour(hour, tariffs);

    const energyKwh = machine.powerConsumptionKw * segmentHours;

    totalCost += energyKwh * tariff.pricePerKwh;
  }

  return Number(totalCost.toFixed(2));
};

/**
 * Returns whether an interval overlaps a peak tariff period.
 */
const intervalTouchesPeak = ({ startHour, endHour, tariffs }) => {
  const firstHour = Math.floor(startHour);
  const lastHour = Math.ceil(endHour);

  for (let hour = firstHour; hour < lastHour; hour += 1) {
    const segmentStart = Math.max(startHour, hour);

    const segmentEnd = Math.min(endHour, hour + 1);

    if (segmentEnd <= segmentStart) {
      continue;
    }

    const tariff = getTariffForHour(hour, tariffs);

    if (tariff.isPeak) {
      return true;
    }
  }

  return false;
};

const getOrderUrgency = (order) => {
  const priorityScore = PRIORITY_WEIGHT[order.priority] || 1;

  const deadlineHour =
    typeof order.deadlineHour === "number" ? order.deadlineHour : 23;

  const deadlineUrgency = clamp((24 - deadlineHour) / 24, 0, 1);

  return priorityScore * 10 + deadlineUrgency * 10;
};

const isCompatibleMachine = (order, machine) => {
  if (!order.preferredMachineType) {
    return true;
  }

  return (
    order.preferredMachineType.toLowerCase() === machine.type.toLowerCase()
  );
};

/**
 * Calculates true simultaneous factory peak demand.
 *
 * For every peak hour, we add the power draw of every
 * machine operating during that hour.
 */
const calculateFactoryPeakDemand = ({ schedule, machines, tariffs }) => {
  let maxPeakDemand = 0;
  let peakHour = null;

  for (let hour = SLOT_START_HOUR; hour < SLOT_END_HOUR; hour += 1) {
    const tariff = getTariffForHour(hour, tariffs);

    if (!tariff.isPeak) {
      continue;
    }

    let simultaneousLoad = 0;

    for (const item of schedule) {
      if (item.startHour <= hour && item.endHour > hour) {
        const machine = machines.find(
          (candidate) => candidate.machineId === item.machineId,
        );

        if (machine) {
          simultaneousLoad += machine.powerConsumptionKw;
        }
      }
    }

    if (simultaneousLoad > maxPeakDemand) {
      maxPeakDemand = simultaneousLoad;
      peakHour = hour;
    }
  }

  return {
    peakDemand: Number(maxPeakDemand.toFixed(2)),
    peakHour,
  };
};

/**
 * Calculates average machine utilization.
 */
const calculateAverageUtilization = ({ schedule, machines }) => {
  if (!machines.length) {
    return 0;
  }

  const machineHours = schedule.reduce((accumulator, item) => {
    accumulator[item.machineId] =
      (accumulator[item.machineId] || 0) + item.durationHours;

    return accumulator;
  }, {});

  const totalUtilization = machines.reduce((sum, machine) => {
    const used = machineHours[machine.machineId] || 0;

    const utilization =
      machine.availableHours > 0 ? (used / machine.availableHours) * 100 : 0;

    return sum + clamp(utilization, 0, 100);
  }, 0);

  return Number((totalUtilization / machines.length).toFixed(2));
};

const calculateMetrics = ({ schedule, machines, tariffs }) => {
  const totalEnergyCost = schedule.reduce((sum, item) => {
    return sum + item.energyCost;
  }, 0);

  const lateOrders = schedule.filter((item) => {
    return item.status === "late";
  }).length;

  const peakResult = calculateFactoryPeakDemand({
    schedule,
    machines,
    tariffs,
  });

  const averageMachineUtilization = calculateAverageUtilization({
    schedule,
    machines,
  });

  return {
    totalEnergyCost: Number(totalEnergyCost.toFixed(2)),
    lateOrders,
    onTimeOrders: schedule.length - lateOrders,
    peakDemand: peakResult.peakDemand,
    peakHour: peakResult.peakHour,
    averageMachineUtilization,
  };
};

const calculateMachineUtilizationPenalty = ({
  machine,
  candidate,
  durationHours,
  machines,
}) => {
  const currentUsedHours = candidate.usedHours || 0;

  const projectedUsedHours = currentUsedHours + durationHours;

  const projectedUtilization =
    machine.availableHours > 0
      ? projectedUsedHours / machine.availableHours
      : 1;

  const totalKnownUtilization = machines.reduce((sum, currentMachine) => {
    return (
      sum +
      (currentMachine.availableHours > 0 ? currentMachine.availableHours : 1)
    );
  }, 0);

  const averageHours = totalKnownUtilization / Math.max(machines.length, 1);

  const imbalance = Math.max(0, projectedUsedHours - averageHours);

  return imbalance * UTILIZATION_WEIGHT * (1 + projectedUtilization);
};

/**
 * Creates the factory's conventional baseline schedule.
 *
 * Baseline assumption:
 * production starts at 08:00 and jobs are assigned
 * sequentially without energy optimization.
 */
const calculateBaselineSchedule = ({ machines, orders, tariffs }) => {
  const machineState = machines.map((machine) => {
    return {
      machineId: machine.machineId,
      nextAvailableHour: SLOT_START_HOUR,
    };
  });

  const schedule = [];

  for (const order of orders) {
    const machine =
      machines.find((item) => {
        return isCompatibleMachine(order, item);
      }) || machines[0];

    const state = machineState.find((item) => {
      return item.machineId === machine.machineId;
    });

    if (!state) {
      throw new Error("Machine state not found for " + machine.machineId);
    }

    const startHour = state.nextAvailableHour;

    const endHour = startHour + order.processingTimeHours;

    const energyCost = calculateIntervalEnergyCost({
      machine,
      startHour,
      endHour,
      tariffs,
    });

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
      energyCost,
      deadlineMiss,
      status: deadlineMiss === 0 ? "on-time" : "late",
    });

    state.nextAvailableHour = endHour;
  }

  return schedule;
};

/**
 * Scores a possible candidate schedule.
 *
 * Lower score = better.
 */
const calculateCandidateScore = ({
  candidateSchedule,
  candidateEnergyCost,
  candidateDeadlineMiss,
  machines,
  tariffs,
}) => {
  const metrics = calculateMetrics({
    schedule: candidateSchedule,
    machines,
    tariffs,
  });

  const deadlinePenalty = candidateDeadlineMiss * DEADLINE_WEIGHT;

  const peakPenalty = metrics.peakDemand * PEAK_WEIGHT;

  const score =
    candidateEnergyCost * ENERGY_WEIGHT + deadlinePenalty + peakPenalty;

  return {
    score,
    peakDemand: metrics.peakDemand,
  };
};

const optimizeSchedule = ({ machines, orders, tariffs }) => {
  if (!machines.length) {
    throw new Error("At least one machine is required.");
  }

  if (!orders.length) {
    throw new Error("At least one production order is required.");
  }

  const machineState = machines.map((machine) => {
    return {
      machine,
      nextAvailableHour: SLOT_START_HOUR,
      usedHours: 0,
    };
  });

  const sortedOrders = [...orders].sort((a, b) => {
    return getOrderUrgency(b) - getOrderUrgency(a);
  });

  const optimizedSchedule = [];

  for (const order of sortedOrders) {
    const compatibleCandidates = machineState.filter(({ machine }) => {
      return isCompatibleMachine(order, machine);
    });

    const availableCandidates =
      compatibleCandidates.length > 0 ? compatibleCandidates : machineState;

    let bestCandidate = null;

    for (const candidate of availableCandidates) {
      const machine = candidate.machine;

      for (
        let startHour = Math.ceil(candidate.nextAvailableHour);
        startHour < SLOT_END_HOUR;
        startHour += 1
      ) {
        const endHour = startHour + order.processingTimeHours;

        if (endHour > SLOT_END_HOUR) {
          continue;
        }

        if (endHour > machine.availableHours) {
          continue;
        }

        if (startHour < SLOT_START_HOUR) {
          continue;
        }

        const energyCost = calculateIntervalEnergyCost({
          machine,
          startHour,
          endHour,
          tariffs,
        });

        const deadlineMiss = Math.max(0, endHour - order.deadlineHour);

        const candidateEntry = {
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

        const candidateSchedule = [...optimizedSchedule, candidateEntry];

        const candidateScore = calculateCandidateScore({
          candidateSchedule,
          candidateEnergyCost: energyCost,
          candidateDeadlineMiss: deadlineMiss,
          machines,
          tariffs,
        });

        const utilizationPenalty = calculateMachineUtilizationPenalty({
          machine,
          candidate,
          durationHours: order.processingTimeHours,
          machines,
        });

        const finalScore = candidateScore.score + utilizationPenalty;

        if (bestCandidate === null || finalScore < bestCandidate.score) {
          bestCandidate = {
            candidate,
            startHour,
            endHour,
            energyCost,
            deadlineMiss,
            peakDemand: candidateScore.peakDemand,
            score: finalScore,
          };
        }
      }
    }

    if (bestCandidate === null) {
      throw new Error("Unable to schedule order " + order.orderId);
    }

    const machine = bestCandidate.candidate.machine;

    bestCandidate.candidate.nextAvailableHour = bestCandidate.endHour;

    bestCandidate.candidate.usedHours += order.processingTimeHours;

    optimizedSchedule.push({
      orderId: order.orderId,
      product: order.product,
      machineId: machine.machineId,
      machineName: machine.name,
      startHour: bestCandidate.startHour,
      endHour: bestCandidate.endHour,
      durationHours: order.processingTimeHours,
      priority: order.priority,
      deadlineHour: order.deadlineHour,
      energyCost: bestCandidate.energyCost,
      deadlineMiss: bestCandidate.deadlineMiss,
      status: bestCandidate.deadlineMiss === 0 ? "on-time" : "late",
    });
  }

  return optimizedSchedule;
};

const runOptimization = ({ machines, orders, tariffs }) => {
  const baselineSchedule = calculateBaselineSchedule({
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
