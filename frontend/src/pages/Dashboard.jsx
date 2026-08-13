import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  BarChart3,
  Factory,
  FlaskConical,
  Gauge,
  Package,
  Play,
  TrendingDown,
  Zap,
} from "lucide-react";

import {
  getMachines,
  getOrders,
  getTariffs,
  runOptimization,
  runSimulation,
  runExplanation,
  runScenarioExplanation,
} from "../services/api";

const formatCurrency = (value) => {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    return "₹0";
  }

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(number);
};

const formatSignedCurrency = (value) => {
  const number = Number(value) || 0;

  if (number > 0) {
    return `+${formatCurrency(number)}`;
  }

  if (number < 0) {
    return `-${formatCurrency(Math.abs(number))}`;
  }

  return formatCurrency(0);
};

const formatHour = (hour) => {
  if (hour === null || hour === undefined || hour === "") {
    return "--:--";
  }

  const number = Number(hour);

  if (!Number.isFinite(number)) {
    return "--:--";
  }

  const displayHour = Math.max(0, Math.min(24, number));
  return `${String(displayHour).padStart(2, "0")}:00`;
};

const getSchedule = (result) => {
  if (Array.isArray(result?.optimizedSchedule)) {
    return result.optimizedSchedule;
  }

  if (Array.isArray(result?.schedule)) {
    return result.schedule;
  }

  return [];
};

const getMetrics = (result) => {
  if (result?.optimizedMetrics) {
    return result.optimizedMetrics;
  }

  if (result?.metrics) {
    return result.metrics;
  }

  return {};
};

const statusClass = (status) => {
  if (String(status).toLowerCase() === "blocked") {
    return "bg-red-500/10 text-red-400";
  }

  if (String(status).toLowerCase() === "late") {
    return "bg-amber-500/10 text-amber-400";
  }

  return "bg-emerald-500/10 text-emerald-400";
};

const Dashboard = () => {
  const [machines, setMachines] = useState([]);
  const [orders, setOrders] = useState([]);
  const [tariffs, setTariffs] = useState([]);

  const [optimization, setOptimization] = useState(null);
  const [simulation, setSimulation] = useState(null);
  const [explanation, setExplanation] = useState(null);

  const [loading, setLoading] = useState(true);
  const [optimizing, setOptimizing] = useState(false);
  const [simulating, setSimulating] = useState(false);

  const [simulationType, setSimulationType] = useState("energy_price");
  const [energyPercentage, setEnergyPercentage] = useState(25);
  const [demandPercentage, setDemandPercentage] = useState(25);
  const [selectedMachineId, setSelectedMachineId] = useState("PRESS-01");
  const [maintenanceStartHour, setMaintenanceStartHour] = useState(14);
  const [maintenanceDurationHours, setMaintenanceDurationHours] = useState(4);

  const [error, setError] = useState("");

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        setLoading(true);
        setError("");

        const [machinesResponse, ordersResponse, tariffsResponse] =
          await Promise.all([getMachines(), getOrders(), getTariffs()]);

        const loadedMachines = machinesResponse?.data || [];
        const loadedOrders = ordersResponse?.data || [];
        const loadedTariffs = tariffsResponse?.data || [];

        setMachines(loadedMachines);
        setOrders(loadedOrders);
        setTariffs(loadedTariffs);

        if (
          loadedMachines.length > 0 &&
          !loadedMachines.some(
            (machine) => machine.machineId === selectedMachineId,
          )
        ) {
          setSelectedMachineId(loadedMachines[0].machineId);
        }
      } catch (err) {
        console.error(err);
        setError("Unable to load factory data.");
      } finally {
        setLoading(false);
      }
    };

    loadDashboard();
  }, []);

  const handleOptimization = async () => {
    try {
      setOptimizing(true);
      setError("");
      setSimulation(null);
      setExplanation(null);

      const optimizationResponse = await runOptimization();
      const optimizationData = optimizationResponse?.data;

      setOptimization(optimizationData);

      try {
        const explanationResponse = await runExplanation();
        setExplanation(explanationResponse?.data || null);
      } catch (explanationError) {
        console.warn("Explanation API failed:", explanationError);
      }
    } catch (err) {
      console.error(err);

      const message =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        "Optimization failed. Please try again.";

      setError(message);
    } finally {
      setOptimizing(false);
    }
  };

  const handleSimulation = async () => {
  setError("");
  setSimulation(null);
  setExplanation(null);

    // Validate common scenario-specific inputs BEFORE starting simulation
    if (
      simulationType === "energy_price" ||
      simulationType === "demand_change"
    ) {
      const rawValue =
        simulationType === "energy_price" ? energyPercentage : demandPercentage;

      // Reject empty input
      if (rawValue === "" || rawValue === null || rawValue === undefined) {
        setError(
          simulationType === "energy_price"
            ? "Enter a valid energy price percentage."
            : "Enter a valid demand change percentage.",
        );
        return;
      }

      const percentage = Number(rawValue);

      // Reject NaN, Infinity and invalid values
      if (!Number.isFinite(percentage)) {
        setError(
          simulationType === "energy_price"
            ? "Enter a valid energy price percentage."
            : "Enter a valid demand change percentage.",
        );
        return;
      }

      // Enforce the same range as the input
      if (percentage < -90 || percentage > 500) {
        setError(
          simulationType === "energy_price"
            ? "Energy price percentage must be between -90 and 500."
            : "Demand change percentage must be between -90 and 500.",
        );
        return;
      }

      const payload = {
        type: simulationType,
        percentage,
      };

      try {
        setSimulating(true);

        const response = await runSimulation(payload);

const simulationData = response?.data || null;

setSimulation(simulationData);

if (simulationData) {
  try {
    const explanationResponse =
      await runScenarioExplanation(simulationData);

    setExplanation(explanationResponse?.data || null);
  } catch (explanationError) {
    console.warn(
      "Scenario explanation API failed:",
      explanationError,
    );
  }
}
      } catch (err) {
        console.error("Simulation error:", err);

        const message =
          err?.response?.data?.message ||
          err?.response?.data?.error ||
          err?.message ||
          "Simulation failed. Please try again.";

        setError(message);
      } finally {
        setSimulating(false);
      }

      return;
    }

    // Machine scenarios
    if (!selectedMachineId) {
      setError(
        simulationType === "machine_maintenance"
          ? "Select a machine for the maintenance scenario."
          : "Select a machine for the downtime scenario.",
      );
      return;
    }

    if (simulationType === "machine_maintenance") {
      if (
        maintenanceStartHour === "" ||
        maintenanceStartHour === null ||
        maintenanceStartHour === undefined
      ) {
        setError("Maintenance start hour must be between 0 and 24.");
        return;
      }

      if (
        maintenanceDurationHours === "" ||
        maintenanceDurationHours === null ||
        maintenanceDurationHours === undefined
      ) {
        setError("Maintenance duration must be greater than 0 hours.");
        return;
      }

      const startHour = Number(maintenanceStartHour);
      const durationHours = Number(maintenanceDurationHours);

      if (!Number.isFinite(startHour) || startHour < 0 || startHour > 24) {
        setError(
          "Maintenance start hour must be a valid number between 0 and 24.",
        );
        return;
      }

      if (
        !Number.isFinite(durationHours) ||
        durationHours <= 0 ||
        durationHours > 24
      ) {
        setError(
          "Maintenance duration must be greater than 0 and at most 24 hours.",
        );
        return;
      }

      if (startHour + durationHours > 24) {
        setError("Maintenance must finish by 24:00.");
        return;
      }

      const payload = {
        type: "machine_maintenance",
        machineId: selectedMachineId,
        maintenanceStartHour: startHour,
        maintenanceDurationHours: durationHours,
      };

      try {
        setSimulating(true);

        const response = await runSimulation(payload);

const simulationData = response?.data || null;

setSimulation(simulationData);

if (simulationData) {
  try {
    const explanationResponse =
      await runScenarioExplanation(simulationData);

    setExplanation(explanationResponse?.data || null);
  } catch (explanationError) {
    console.warn(
      "Scenario explanation API failed:",
      explanationError,
    );
  }
}
      } catch (err) {
        console.error("Simulation error:", err);

        const message =
          err?.response?.data?.message ||
          err?.response?.data?.error ||
          err?.message ||
          "Simulation failed. Please try again.";

        setError(message);
      } finally {
        setSimulating(false);
      }

      return;
    }

    // Machine downtime
    const payload = {
      type: "machine_downtime",
      machineId: selectedMachineId,
    };

    try {
  setSimulating(true);

  const response = await runSimulation(payload);
  const simulationData = response?.data || null;

  setSimulation(simulationData);

  if (simulationData) {
    try {
      const explanationResponse =
        await runScenarioExplanation(simulationData);

      setExplanation(explanationResponse?.data || null);
    } catch (explanationError) {
      console.warn(
        "Scenario explanation API failed:",
        explanationError,
      );
    }
  }
} catch (err) {
      console.error("Simulation error:", err);

      const message =
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        "Simulation failed. Please try again.";

      setError(message);
    } finally {
      setSimulating(false);
    }
  };

  const optimizedSchedule = useMemo(
    () => getSchedule(optimization),
    [optimization],
  );

  const optimizationMetrics = useMemo(
    () => getMetrics(optimization),
    [optimization],
  );

  const baselineMetrics = optimization?.baselineMetrics || {};

  const optimizationImpact = optimization?.impact || {};

  const simulationBaselineMetrics =
    simulation?.baseline?.metrics || baselineMetrics || {};

  const simulationScenarioMetrics = simulation?.scenarioResult?.metrics || {};

  const simulationImpact = simulation?.impact || {};

  const simulatedSchedule = getSchedule(simulation?.scenarioResult);

  const scheduleChanges = Array.isArray(simulation?.scheduleChanges)
    ? simulation.scheduleChanges
    : [];

  const utilizationData = useMemo(() => {
    return machines.map((machine) => {
      const machineOrders = optimizedSchedule.filter(
        (item) => item.machineId === machine.machineId,
      );

      const usedHours = machineOrders.reduce(
        (sum, item) => sum + (Number(item.durationHours) || 0),
        0,
      );

      const availableHours = Number(machine.availableHours) || 0;

      const utilization =
        availableHours > 0
          ? Math.min(100, (usedHours / availableHours) * 100)
          : 0;

      return {
        machineId: machine.machineId,
        name: machine.name || machine.machineName || machine.machineId,
        utilization: Number(utilization.toFixed(1)),
        usedHours,
        availableHours,
      };
    });
  }, [machines, optimizedSchedule]);

  const tariffSummary = useMemo(() => {
    return tariffs.map((tariff) => ({
      label: `${formatHour(tariff.startHour)}-${formatHour(tariff.endHour)}`,
      price: Number(tariff.pricePerKwh) || 0,
      peak: Boolean(tariff.isPeak),
    }));
  }, [tariffs]);

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <div className="mx-auto max-w-7xl px-6 py-8">
        <header className="mb-8 flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-3">
              <div className="rounded-xl bg-emerald-500/10 p-3">
                <Factory size={28} className="text-emerald-400" />
              </div>

              <div>
                <h1 className="text-3xl font-bold">FactoryShift AI</h1>
                <p className="text-sm text-slate-400">
                  AI-Powered Production & Energy Scheduling
                </p>
              </div>
            </div>

            <p className="mt-4 max-w-3xl text-slate-400">
              Optimize production schedules, reduce energy costs, control peak
              demand, and protect production deadlines.
            </p>
          </div>

          <button
            type="button"
            onClick={handleOptimization}
            disabled={optimizing || loading}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Play size={18} />
            {optimizing ? "Optimizing..." : "Run Optimization"}
          </button>
        </header>

        {error && (
          <div className="mb-6 flex items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-red-300">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            icon={<Factory size={22} />}
            title="Machines"
            value={loading ? "..." : machines.length}
            subtitle="Available factory machines"
          />

          <KpiCard
            icon={<Package size={22} />}
            title="Production Orders"
            value={loading ? "..." : orders.length}
            subtitle="Orders awaiting scheduling"
          />

          <KpiCard
            icon={<Zap size={22} />}
            title="Energy Tariff Windows"
            value={loading ? "..." : tariffs.length}
            subtitle="Configured pricing periods"
          />

          <KpiCard
            icon={<Gauge size={22} />}
            title="Factory Status"
            value="Ready"
            subtitle="Optimization engine online"
          />
        </section>

        <section className="mt-10">
          <SectionHeading
            title="Optimization Impact"
            subtitle="Compare the conventional production plan with FactoryShift's optimized schedule."
          />

          {!optimization ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-10 text-center">
              <TrendingDown
                size={44}
                className="mx-auto mb-4 text-emerald-400"
              />

              <h3 className="text-lg font-semibold">
                Ready to optimize your factory
              </h3>

              <p className="mx-auto mt-2 max-w-xl text-sm text-slate-400">
                Click &quot;Run Optimization&quot; to generate the recommended
                production schedule.
              </p>
            </div>
          ) : (
            <>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <MetricCard
                  title="Baseline Cost"
                  value={formatCurrency(baselineMetrics.totalEnergyCost)}
                />

                <MetricCard
                  title="Optimized Cost"
                  value={formatCurrency(optimizationMetrics.totalEnergyCost)}
                  accent
                />
                <MetricCard
                  title="Cost Saving"
                  value={formatSignedCurrency(
                    Number(baselineMetrics.totalEnergyCost ?? 0) -
                      Number(optimizationMetrics.totalEnergyCost ?? 0),
                  )}
                  accent
                />

                <MetricCard
                  title="Peak Demand"
                  value={`${optimizationMetrics.peakDemand ?? 0} kW`}
                />
              </div>

              <div className="mt-5 grid gap-5 lg:grid-cols-2">
                <ChartCard
                  icon={<Activity size={20} />}
                  title="Machine Utilization"
                  subtitle="Hours scheduled against available machine capacity."
                >
                  <div className="space-y-4">
                    {utilizationData.length === 0 ? (
                      <p className="text-sm text-slate-500">
                        No utilization data available.
                      </p>
                    ) : (
                      utilizationData.map((item) => (
                        <div key={item.machineId}>
                          <div className="mb-2 flex items-center justify-between text-sm">
                            <span className="font-medium">
                              {item.machineId}
                            </span>
                            <span className="text-slate-400">
                              {item.utilization}%
                            </span>
                          </div>

                          <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                            <div
                              className="h-full rounded-full bg-emerald-400"
                              style={{ width: `${item.utilization}%` }}
                            />
                          </div>

                          <p className="mt-1 text-xs text-slate-500">
                            {item.usedHours}h used / {item.availableHours}h
                            available
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </ChartCard>

                <ChartCard
                  icon={<BarChart3 size={20} />}
                  title="Energy Tariffs"
                  subtitle="Configured electricity price windows."
                >
                  <div className="space-y-3">
                    {tariffSummary.length === 0 ? (
                      <p className="text-sm text-slate-500">
                        No tariff data available.
                      </p>
                    ) : (
                      tariffSummary.map((tariff) => (
                        <div
                          key={`${tariff.label}-${tariff.price}`}
                          className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950 px-4 py-3"
                        >
                          <div>
                            <p className="font-medium">{tariff.label}</p>
                            <p className="text-xs text-slate-500">
                              {tariff.peak ? "Peak period" : "Normal period"}
                            </p>
                          </div>

                          <span className="font-semibold text-emerald-400">
                            ₹{tariff.price.toFixed(2)}/kWh
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </ChartCard>
              </div>

              {explanation && (
  <div className="mt-5 rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-6">
    <div className="mb-3 flex items-center gap-3">
      <FlaskConical size={20} className="text-emerald-400" />

      <h3 className="text-lg font-semibold">
        {explanation?.title || "AI Decision Explanation"}
      </h3>
    </div>

    {explanation?.summary && (
      <p className="mb-4 text-sm leading-6 text-slate-300">
        {explanation.summary}
      </p>
    )}

    {Array.isArray(explanation?.explanations) &&
      explanation.explanations.length > 0 && (
        <ul className="space-y-3">
          {explanation.explanations.map((item, index) => (
            <li
              key={index}
              className="flex gap-3 text-sm leading-6 text-slate-300"
            >
              <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      )}

    {explanation?.metrics && (
      <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl bg-slate-950/70 p-4">
          <p className="text-xs text-slate-500">
            Baseline Energy Cost
          </p>
          <p className="mt-1 font-semibold text-white">
            {formatCurrency(explanation.metrics.baselineEnergyCost)}
          </p>
        </div>

        <div className="rounded-xl bg-slate-950/70 p-4">
          <p className="text-xs text-slate-500">
            Scenario Energy Cost
          </p>
          <p className="mt-1 font-semibold text-white">
            {formatCurrency(explanation.metrics.scenarioEnergyCost)}
          </p>
        </div>

        <div className="rounded-xl bg-slate-950/70 p-4">
          <p className="text-xs text-slate-500">
            Energy Cost Change
          </p>
          <p className="mt-1 font-semibold text-white">
            {formatCurrency(explanation.metrics.energyCostChange)}
          </p>
        </div>

        <div className="rounded-xl bg-slate-950/70 p-4">
          <p className="text-xs text-slate-500">
            Orders Affected
          </p>
          <p className="mt-1 font-semibold text-white">
            {explanation.metrics.ordersAffected ?? 0}
          </p>
        </div>
      </div>
    )}
  </div>
)}
            </>
          )}
        </section>

        <section className="mt-10">
          <SectionHeading
            title="What-If Simulation"
            subtitle="Test changing factory conditions before acting on them."
          />

          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
            <div className="grid gap-5 lg:grid-cols-[1fr_1fr_1fr_1fr_auto] lg:items-end">
              <div>
                <label
                  htmlFor="simulation-type"
                  className="mb-2 block text-sm font-medium"
                >
                  Scenario Type
                </label>

                <select
                  id="simulation-type"
                  value={simulationType}
                  onChange={(event) => {
  setSimulationType(event.target.value);
  setSimulation(null);
  setExplanation(null);
  setError("");
}}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-emerald-400"
                >
                  <option value="energy_price">Energy Price Change</option>
                  <option value="machine_downtime">Machine Downtime</option>
                  <option value="machine_maintenance">
                    Machine Maintenance
                  </option>
                  <option value="demand_change">Demand Change</option>
                </select>
              </div>

              {simulationType === "energy_price" ? (
                <div>
                  <label
                    htmlFor="energy-percentage"
                    className="mb-2 block text-sm font-medium"
                  >
                    Energy Price Change (%)
                  </label>

                  <input
                    id="energy-percentage"
                    type="text"
                    inputMode="decimal"
                    value={energyPercentage}
                    onChange={(event) => {
                      setEnergyPercentage(event.target.value);
                      setSimulation(null);
                      setError("");
                    }}
                    className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-emerald-400"
                    placeholder="25"
                  />

                  <p className="mt-2 text-xs text-slate-500">
                    Example: 25 means electricity prices increase by 25%.
                  </p>
                </div>
              ) : simulationType === "demand_change" ? (
                <div>
                  <label
                    htmlFor="demand-percentage"
                    className="mb-2 block text-sm font-medium"
                  >
                    Demand Change (%)
                  </label>

                  <input
  id="demand-percentage"
  type="number"
  min="-90"
  max="500"
  step="1"
  value={demandPercentage}
  onChange={(event) => {
    setDemandPercentage(event.target.value);
    setSimulation(null);
    setError("");
  }}
  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-emerald-400"
  placeholder="25"
/>

                  <p className="mt-2 text-xs text-slate-500">
                    Example: 25 means production demand increases by 25%.
                  </p>
                </div>
              ) : (
                <>
                  <div>
                    <label
                      htmlFor="machine-select"
                      className="mb-2 block text-sm font-medium"
                    >
                      Machine
                    </label>

                    <select
                      id="machine-select"
                      value={selectedMachineId}
                      onChange={(event) => {
  setSelectedMachineId(event.target.value);
  setSimulation(null);
  setExplanation(null);
}}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-emerald-400"
                    >
                      {machines.map((machine) => (
                        <option
                          key={machine.machineId}
                          value={machine.machineId}
                        >
                          {machine.machineId}
                          {machine.name || machine.machineName
                            ? ` — ${machine.name || machine.machineName}`
                            : ""}
                        </option>
                      ))}
                    </select>

                    <p className="mt-2 text-xs text-slate-500">
                      {simulationType === "machine_maintenance"
                        ? "The selected machine will be unavailable for planned maintenance."
                        : "The selected machine will be unavailable because of downtime."}
                    </p>
                  </div>

                  {simulationType === "machine_maintenance" && (
                    <>
                      <div>
                        <label
                          htmlFor="maintenance-start-hour"
                          className="mb-2 block text-sm font-medium"
                        >
                          Maintenance Start
                        </label>

                        <input
  id="maintenance-start-hour"
  type="number"
  min="0"
  max="24"
  step="1"
  value={maintenanceStartHour}
  onChange={(event) => {
    setMaintenanceStartHour(event.target.value);
    setSimulation(null);
    setError("");
  }}
  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-emerald-400"
  placeholder="14"
/>

                        <p className="mt-2 text-xs text-slate-500">
                          Example: 14 means maintenance starts at 14:00.
                        </p>
                      </div>

                      <div>
                        <label
                          htmlFor="maintenance-duration"
                          className="mb-2 block text-sm font-medium"
                        >
                          Duration (hours)
                        </label>

                        <input
  id="maintenance-duration"
  type="number"
  min="0.5"
  max="24"
  step="0.5"
  value={maintenanceDurationHours}
  onChange={(event) => {
    setMaintenanceDurationHours(event.target.value);
    setSimulation(null);
    setError("");
  }}
  className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-emerald-400"
  placeholder="4"
/>

                        <p className="mt-2 text-xs text-slate-500">
                          Example: 4 means a 4-hour maintenance window.
                        </p>
                      </div>
                    </>
                  )}
                </>
              )}

              <button
                type="button"
                onClick={handleSimulation}
                disabled={simulating || loading}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-violet-500 px-6 py-3 font-semibold text-white transition hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <FlaskConical size={18} />
                {simulating ? "Simulating..." : "Run Simulation"}
              </button>
            </div>
          </div>

          {simulation && (
  <div className="mt-5 overflow-hidden rounded-2xl border border-violet-500/20 bg-slate-900">
    {/* Header */}
    <div className="border-b border-slate-800 bg-slate-950/50 p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-500/10">
              <FlaskConical size={20} className="text-violet-400" />
            </div>

            <div>
              <h2 className="text-xl font-semibold text-white">
                Scenario Impact
              </h2>

              <p className="mt-1 text-sm text-slate-400">
                Compare the optimized baseline with the simulated factory
                condition.
              </p>
            </div>
          </div>
        </div>

        <div className="inline-flex w-fit items-center rounded-full border border-violet-500/20 bg-violet-500/10 px-3 py-1.5 text-xs font-medium text-violet-300">
          {simulation?.scenario?.type === "energy_price"
            ? `Energy Price · ${
                simulation?.scenario?.percentage > 0 ? "+" : ""
              }${simulation?.scenario?.percentage ?? 0}%`
            : simulation?.scenario?.type === "machine_downtime"
              ? `Machine Downtime · ${simulation?.scenario?.machineId}`
              : simulation?.scenario?.type === "machine_maintenance"
                ? `Maintenance · ${simulation?.scenario?.machineId}`
                : simulation?.scenario?.type === "demand_change"
                  ? `Demand Change · ${
                      simulation?.scenario?.percentage > 0 ? "+" : ""
                    }${simulation?.scenario?.percentage ?? 0}%`
                  : "Scenario"}
        </div>
      </div>
    </div>

    {/* Cost comparison */}
    <div className="p-6">
      <div className="mb-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Cost Impact
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <ScenarioMetric
          title="Baseline Cost"
          value={formatCurrency(
            simulationBaselineMetrics.totalEnergyCost,
          )}
        />

        <ScenarioMetric
          title="Scenario Cost"
          value={formatCurrency(
            simulationScenarioMetrics.totalEnergyCost,
          )}
        />

        <ScenarioMetric
          title="Cost Change"
          value={
            simulationImpact.costComparisonValid === false ||
            simulationImpact.energyCostChange === null
              ? "N/A"
              : formatSignedCurrency(
                  simulationImpact.energyCostChange,
                )
          }
          positive={
            simulationImpact.costComparisonValid !== false &&
            Number(simulationImpact.energyCostChange) < 0
          }
        />
      </div>

      {/* Operational impact */}
      <div className="mt-6 mb-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Operational Impact
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <ScenarioMetric
          title="Orders Affected"
          value={simulationImpact.ordersAffected ?? 0}
        />

        <ScenarioMetric
          title="Baseline Peak"
          value={`${simulationBaselineMetrics.peakDemand ?? 0} kW`}
        />

        <ScenarioMetric
          title="Scenario Peak"
          value={`${simulationScenarioMetrics.peakDemand ?? 0} kW`}
        />

        <ScenarioMetric
          title={
            simulation?.scenario?.type === "machine_downtime"
              ? "Blocked Orders"
              : "Late Order Change"
          }
          value={
            simulation?.scenario?.type === "machine_downtime"
              ? (simulation?.scenarioResult?.schedule?.filter(
                  (item) => item.status === "blocked",
                ).length ?? 0)
              : (simulationImpact?.lateOrdersChange ?? 0)
          }
        />
      </div>

      {/* Schedule changes */}
      {Array.isArray(simulation?.scheduleChanges) &&
        simulation.scheduleChanges.length > 0 && (
          <div className="mt-6 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-amber-300">
                  Schedule Changes
                </p>

                <p className="mt-1 text-xs text-slate-400">
                  Orders that required reassignment or timing changes.
                </p>
              </div>

              <span className="rounded-full bg-amber-500/10 px-3 py-1 text-sm font-semibold text-amber-300">
                {simulation.scheduleChanges.length}
              </span>
            </div>
          </div>
        )}

      {/* Scenario explanation */}
      {explanation && (
        <div className="mt-6 overflow-hidden rounded-2xl border border-emerald-500/20 bg-emerald-500/5">
          <div className="border-b border-emerald-500/10 bg-emerald-500/5 px-5 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500/10">
                <FlaskConical
                  size={18}
                  className="text-emerald-400"
                />
              </div>

              <div>
                <h3 className="font-semibold text-white">
                  {explanation?.title || "Scenario Explanation"}
                </h3>

                <p className="mt-0.5 text-xs text-slate-500">
                  Decision impact generated from the simulated scenario.
                </p>
              </div>
            </div>
          </div>

          <div className="p-5">
            {explanation?.summary && (
              <p className="text-sm leading-6 text-slate-300">
                {explanation.summary}
              </p>
            )}

            {Array.isArray(explanation?.explanations) &&
              explanation.explanations.length > 0 && (
                <div className="mt-4 space-y-3">
                  {explanation.explanations.map((item, index) => (
                    <div
                      key={index}
                      className="flex gap-3 rounded-xl border border-slate-800 bg-slate-950/40 p-3"
                    >
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-emerald-400" />

                      <p className="text-sm leading-6 text-slate-300">
                        {item}
                      </p>
                    </div>
                  ))}
                </div>
              )}

            {explanation?.metrics && (
              <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4">
                  <p className="text-xs text-slate-500">
                    Baseline Energy Cost
                  </p>

                  <p className="mt-1 font-semibold text-white">
                    {formatCurrency(
                      explanation.metrics.baselineEnergyCost,
                    )}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4">
                  <p className="text-xs text-slate-500">
                    Scenario Energy Cost
                  </p>

                  <p className="mt-1 font-semibold text-white">
                    {formatCurrency(
                      explanation.metrics.scenarioEnergyCost,
                    )}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4">
                  <p className="text-xs text-slate-500">
                    Energy Cost Change
                  </p>

                  <p className="mt-1 font-semibold text-white">
                    {formatSignedCurrency(
                      explanation.metrics.energyCostChange,
                    )}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-4">
                  <p className="text-xs text-slate-500">
                    Orders Affected
                  </p>

                  <p className="mt-1 font-semibold text-white">
                    {explanation.metrics.ordersAffected ?? 0}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  </div>
)}
        </section>

        {optimization && (
          <section className="mt-8 rounded-2xl border border-slate-800 bg-slate-900">
            <div className="border-b border-slate-800 px-6 py-5">
              <h2 className="text-xl font-semibold">
                Optimized Production Schedule
              </h2>

              <p className="mt-1 text-sm text-slate-400">
                Recommended machine assignments and production windows.
              </p>
            </div>

            <ScheduleTable schedule={optimizedSchedule} />
          </section>
        )}

        <footer className="mt-8 text-center text-xs text-slate-600">
          FactoryShift AI • Production & Energy Optimization MVP
        </footer>
      </div>
    </div>
  );
};

const KpiCard = ({ icon, title, value, subtitle }) => {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
      <div className="mb-4 inline-flex rounded-xl bg-emerald-500/10 p-3 text-emerald-400">
        {icon}
      </div>

      <p className="text-sm text-slate-400">{title}</p>
      <p className="mt-1 text-3xl font-bold">{value}</p>
      <p className="mt-2 text-xs text-slate-500">{subtitle}</p>
    </div>
  );
};

const MetricCard = ({ title, value, accent = false }) => {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
      <p className="text-sm text-slate-400">{title}</p>

      <p
        className={`mt-2 text-3xl font-bold ${
          accent ? "text-emerald-400" : "text-white"
        }`}
      >
        {value}
      </p>
    </div>
  );
};

const ScenarioMetric = ({ title, value, positive = false }) => {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
      <p className="text-xs uppercase tracking-wide text-slate-500">{title}</p>

      <p
        className={`mt-2 text-2xl font-bold ${
          positive ? "text-emerald-400" : "text-white"
        }`}
      >
        {value}
      </p>
    </div>
  );
};

const SectionHeading = ({ title, subtitle }) => {
  return (
    <div className="mb-4">
      <h2 className="text-2xl font-bold">{title}</h2>
      <p className="mt-1 text-sm text-slate-400">{subtitle}</p>
    </div>
  );
};

const ChartCard = ({ icon, title, subtitle, children }) => {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-emerald-500/10 p-2 text-emerald-400">
          {icon}
        </div>

        <div>
          <h3 className="text-lg font-semibold">{title}</h3>
          <p className="mt-1 text-sm text-slate-400">{subtitle}</p>
        </div>
      </div>

      <div className="mt-5">{children}</div>
    </div>
  );
};

const ScheduleTable = ({ schedule }) => {
  if (!Array.isArray(schedule) || schedule.length === 0) {
    return (
      <div className="p-6 text-sm text-slate-500">
        No production schedule is available.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[950px] text-left">
        <thead>
          <tr className="border-b border-slate-800 text-sm text-slate-400">
            <th className="px-6 py-4">Order</th>
            <th className="px-6 py-4">Product</th>
            <th className="px-6 py-4">Machine</th>
            <th className="px-6 py-4">Start</th>
            <th className="px-6 py-4">End</th>
            <th className="px-6 py-4">Duration</th>
            <th className="px-6 py-4">Energy Cost</th>
            <th className="px-6 py-4">Status</th>
          </tr>
        </thead>

        <tbody>
          {schedule.map((item) => (
            <tr
              key={item.orderId}
              className="border-b border-slate-800/70 last:border-b-0"
            >
              <td className="px-6 py-4 font-semibold">{item.orderId}</td>

              <td className="px-6 py-4 text-slate-300">
                {item.product || "--"}
              </td>

              <td className="px-6 py-4 text-slate-300">
                {item.machineId || "--"}
              </td>

              <td className="px-6 py-4">{formatHour(item.startHour)}</td>

              <td className="px-6 py-4">{formatHour(item.endHour)}</td>

              <td className="px-6 py-4">{item.durationHours ?? "--"}h</td>

              <td className="px-6 py-4">{formatCurrency(item.energyCost)}</td>

              <td className="px-6 py-4">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-semibold ${statusClass(
                    item.status,
                  )}`}
                >
                  {item.status || "unknown"}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default Dashboard;
