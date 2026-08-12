import { useEffect, useState } from "react";
import {
  Factory,
  Package,
  Zap,
  Gauge,
  TrendingDown,
  Play,
  AlertCircle,
  BarChart3,
  Activity,
  FlaskConical,
} from "lucide-react";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
} from "recharts";

import {
  getMachines,
  getOrders,
  getTariffs,
  runOptimization,
  runSimulation,
} from "../services/api";

const formatCurrency = (value) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value || 0);
};

const formatHour = (hour) => {
  if (hour === null || hour === undefined) {
    return "--:--";
  }

  const numericHour = Number(hour);

  if (!Number.isFinite(numericHour)) {
    return "--:--";
  }

  const displayHour =
    numericHour >= 24 ? 24 : numericHour;

  return `${String(displayHour).padStart(2, "0")}:00`;
};

const Dashboard = () => {
  const [machines, setMachines] = useState([]);
  const [orders, setOrders] = useState([]);
  const [tariffs, setTariffs] = useState([]);

  const [optimization, setOptimization] =
    useState(null);

  const [simulation, setSimulation] =
    useState(null);

  const [loading, setLoading] =
    useState(true);

  const [optimizing, setOptimizing] =
    useState(false);

  const [simulating, setSimulating] =
    useState(false);

  const [error, setError] = useState("");

  const [simulationType, setSimulationType] =
    useState("energy_price");

  const [
    energyPercentage,
    setEnergyPercentage,
  ] = useState(25);

  const [
    selectedMachineId,
    setSelectedMachineId,
  ] = useState("PRESS-01");

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        setLoading(true);
        setError("");

        const [
          machinesResponse,
          ordersResponse,
          tariffsResponse,
        ] = await Promise.all([
          getMachines(),
          getOrders(),
          getTariffs(),
        ]);

        const loadedMachines =
          machinesResponse.data || [];

        setMachines(loadedMachines);
        setOrders(ordersResponse.data || []);
        setTariffs(tariffsResponse.data || []);

        if (
          loadedMachines.length > 0 &&
          !loadedMachines.some(
            (machine) =>
              machine.machineId ===
              selectedMachineId,
          )
        ) {
          setSelectedMachineId(
            loadedMachines[0].machineId,
          );
        }
      } catch (err) {
        console.error(err);

        setError(
          "Unable to load factory data.",
        );
      } finally {
        setLoading(false);
      }
    };

    loadDashboard();
  }, [selectedMachineId]);

  const handleOptimization =
    async () => {
      try {
        setOptimizing(true);
        setError("");
        setSimulation(null);

        const response =
          await runOptimization();

        setOptimization(
          response.data,
        );
      } catch (err) {
        console.error(err);

        setError(
          "Optimization failed. Please try again.",
        );
      } finally {
        setOptimizing(false);
      }
    };

  const handleSimulation =
    async () => {
      try {
        setSimulating(true);
        setError("");

        let payload;

        if (
          simulationType ===
          "energy_price"
        ) {
          payload = {
            type: "energy_price",
            percentage:
              Number(
                energyPercentage,
              ),
          };
        } else {
          payload = {
            type: "machine_downtime",
            machineId:
              selectedMachineId,
          };
        }

        const response =
          await runSimulation(
            payload,
          );

        setSimulation(
          response.data,
        );
      } catch (err) {
        console.error(err);

        const message =
          err?.response?.data
            ?.message ||
          err?.message ||
          "Simulation failed.";

        setError(message);
      } finally {
        setSimulating(false);
      }
    };

  const baseline =
    optimization?.baselineMetrics;

  const optimized =
    optimization?.optimizedMetrics;

  const impact =
    optimization?.impact;

  const costChartData =
    optimization
      ? [
          {
            name: "Energy Cost",
            baseline:
              baseline?.totalEnergyCost ||
              0,
            optimized:
              optimized?.totalEnergyCost ||
              0,
          },
        ]
      : [];

  const peakChartData =
    optimization
      ? [
          {
            name: "Peak Demand",
            baseline:
              baseline?.peakDemand || 0,
            optimized:
              optimized?.peakDemand || 0,
          },
        ]
      : [];

  const utilizationChartData =
    machines.map((machine) => {
      const machineOrders =
        optimization?.optimizedSchedule?.filter(
          (item) =>
            item.machineId ===
            machine.machineId,
        ) || [];

      const usedHours =
        machineOrders.reduce(
          (sum, item) =>
            sum +
            (item.durationHours ||
              0),
          0,
        );

      const utilization =
        machine.availableHours > 0
          ? Math.min(
              100,
              (usedHours /
                machine.availableHours) *
                100,
            )
          : 0;

      return {
        machine:
          machine.machineId,

        utilization: Number(
          utilization.toFixed(2),
        ),
      };
    });

  const scheduleChartData =
    optimization?.optimizedSchedule?.map(
      (item) => ({
        order: item.orderId,
        start: item.startHour,
        end: item.endHour,
      }),
    ) || [];

  const tariffChartData =
    tariffs.map((tariff) => ({
      period: `${formatHour(
        tariff.startHour,
      )}-${formatHour(
        tariff.endHour,
      )}`,

      price:
        tariff.pricePerKwh,

      peak: tariff.isPeak ? 1 : 0,
    }));

  return (
    <div className="min-h-screen bg-slate-950 text-white">
      <div className="mx-auto max-w-7xl px-6 py-8">
        {/* Header */}
        <div className="mb-8 flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-3">
              <div className="rounded-xl bg-emerald-500/10 p-3">
                <Factory
                  size={28}
                  className="text-emerald-400"
                />
              </div>

              <div>
                <h1 className="text-3xl font-bold">
                  FactoryShift AI
                </h1>

                <p className="text-sm text-slate-400">
                  AI-Powered Production &
                  Energy Scheduling
                </p>
              </div>
            </div>

            <p className="mt-4 max-w-3xl text-slate-400">
              Optimize production schedules,
              reduce energy costs, control
              peak demand, and protect
              production deadlines.
            </p>
          </div>

          <button
            type="button"
            onClick={
              handleOptimization
            }
            disabled={
              optimizing || loading
            }
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Play size={18} />

            {optimizing
              ? "Optimizing..."
              : "Run Optimization"}
          </button>
        </div>

        {/* Error */}
        {error && (
          <div className="mb-6 flex items-center gap-3 rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-red-300">
            <AlertCircle size={18} />
            {error}
          </div>
        )}

        {/* Factory KPI Cards */}
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            icon={
              <Factory size={22} />
            }
            title="Machines"
            value={
              loading
                ? "..."
                : machines.length
            }
            subtitle="Available factory machines"
          />

          <KpiCard
            icon={
              <Package size={22} />
            }
            title="Production Orders"
            value={
              loading
                ? "..."
                : orders.length
            }
            subtitle="Orders awaiting scheduling"
          />

          <KpiCard
            icon={
              <Zap size={22} />
            }
            title="Energy Tariff Windows"
            value={
              loading
                ? "..."
                : tariffs.length
            }
            subtitle="Configured pricing periods"
          />

          <KpiCard
            icon={
              <Gauge size={22} />
            }
            title="Factory Status"
            value="Ready"
            subtitle="Optimization engine online"
          />
        </div>

        {/* Optimization Impact */}
        <section className="mt-10">
          <div className="mb-4">
            <h2 className="text-2xl font-bold">
              Optimization Impact
            </h2>

            <p className="mt-1 text-sm text-slate-400">
              Compare the conventional
              production plan with
              FactoryShift's optimized
              schedule.
            </p>
          </div>

          {!optimization ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900 p-10 text-center">
              <TrendingDown
                size={44}
                className="mx-auto mb-4 text-emerald-400"
              />

              <h3 className="text-lg font-semibold">
                Ready to optimize your
                factory
              </h3>

              <p className="mx-auto mt-2 max-w-xl text-sm text-slate-400">
                Click “Run Optimization” to
                generate an energy-aware
                production schedule and
                measure the operational
                impact.
              </p>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
              <ImpactCard
                title="Baseline Energy Cost"
                value={formatCurrency(
                  baseline?.totalEnergyCost,
                )}
              />

              <ImpactCard
                title="Optimized Energy Cost"
                value={formatCurrency(
                  optimized?.totalEnergyCost,
                )}
              />

              <ImpactCard
                title="Energy Savings"
                value={formatCurrency(
                  impact?.energySavings,
                )}
                accent
                subtitle={`${impact?.savingsPercentage || 0}% reduction`}
              />

              <ImpactCard
                title="Peak Demand Reduction"
                value={`${impact?.peakDemandReduction || 0} kW`}
                accent
                subtitle={`${impact?.peakDemandReductionPercentage || 0}% reduction`}
              />
            </div>
          )}
        </section>

        {/* Baseline vs Optimized */}
        {optimization && (
          <>
            <section className="mt-8 grid gap-6 lg:grid-cols-2">
              <MetricPanel
                title="Baseline"
                metrics={[
                  [
                    "Energy Cost",
                    formatCurrency(
                      baseline?.totalEnergyCost,
                    ),
                  ],
                  [
                    "Peak Demand",
                    `${baseline?.peakDemand || 0} kW`,
                  ],
                  [
                    "Peak Hour",
                    formatHour(
                      baseline?.peakHour,
                    ),
                  ],
                  [
                    "On-Time Orders",
                    `${baseline?.onTimeOrders || 0}/${orders.length}`,
                  ],
                  [
                    "Machine Utilization",
                    `${baseline?.averageMachineUtilization || 0}%`,
                  ],
                ]}
              />

              <MetricPanel
                title="Optimized"
                metrics={[
                  [
                    "Energy Cost",
                    formatCurrency(
                      optimized?.totalEnergyCost,
                    ),
                  ],
                  [
                    "Peak Demand",
                    `${optimized?.peakDemand || 0} kW`,
                  ],
                  [
                    "Peak Hour",
                    formatHour(
                      optimized?.peakHour,
                    ),
                  ],
                  [
                    "On-Time Orders",
                    `${optimized?.onTimeOrders || 0}/${orders.length}`,
                  ],
                  [
                    "Machine Utilization",
                    `${optimized?.averageMachineUtilization || 0}%`,
                  ],
                ]}
              />
            </section>

            {/* Analytics */}
            <section className="mt-8">
              <div className="mb-5">
                <h2 className="text-2xl font-bold">
                  Factory Analytics
                </h2>

                <p className="mt-1 text-sm text-slate-400">
                  Visual analysis of cost,
                  demand, utilization, and
                  scheduling decisions.
                </p>
              </div>

              <div className="grid gap-6 xl:grid-cols-2">
                <ChartCard
                  icon={
                    <BarChart3 size={20} />
                  }
                  title="Energy Cost Comparison"
                  subtitle="Baseline vs optimized energy cost"
                >
                  <ResponsiveContainer
                    width="100%"
                    height={300}
                  >
                    <BarChart
                      data={
                        costChartData
                      }
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#1e293b"
                      />

                      <XAxis
                        dataKey="name"
                        stroke="#94a3b8"
                      />

                      <YAxis
                        stroke="#94a3b8"
                      />

                      <Tooltip
                        contentStyle={{
                          backgroundColor:
                            "#0f172a",
                          border:
                            "1px solid #334155",
                          borderRadius:
                            "12px",
                          color: "#fff",
                        }}
                      />

                      <Bar
                        dataKey="baseline"
                        name="Baseline"
                        fill="#64748b"
                        radius={[
                          8,
                          8,
                          0,
                          0,
                        ]}
                      />

                      <Bar
                        dataKey="optimized"
                        name="Optimized"
                        fill="#10b981"
                        radius={[
                          8,
                          8,
                          0,
                          0,
                        ]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartCard>

                <ChartCard
                  icon={
                    <Activity size={20} />
                  }
                  title="Peak Demand Comparison"
                  subtitle="Maximum simultaneous factory demand"
                >
                  <ResponsiveContainer
                    width="100%"
                    height={300}
                  >
                    <BarChart
                      data={
                        peakChartData
                      }
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#1e293b"
                      />

                      <XAxis
                        dataKey="name"
                        stroke="#94a3b8"
                      />

                      <YAxis
                        stroke="#94a3b8"
                      />

                      <Tooltip
                        contentStyle={{
                          backgroundColor:
                            "#0f172a",
                          border:
                            "1px solid #334155",
                          borderRadius:
                            "12px",
                          color: "#fff",
                        }}
                      />

                      <Bar
                        dataKey="baseline"
                        name="Baseline"
                        fill="#64748b"
                        radius={[
                          8,
                          8,
                          0,
                          0,
                        ]}
                      />

                      <Bar
                        dataKey="optimized"
                        name="Optimized"
                        fill="#10b981"
                        radius={[
                          8,
                          8,
                          0,
                          0,
                        ]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartCard>

                <ChartCard
                  icon={
                    <Factory size={20} />
                  }
                  title="Machine Utilization"
                  subtitle="Utilization after optimization"
                >
                  <ResponsiveContainer
                    width="100%"
                    height={300}
                  >
                    <BarChart
                      data={
                        utilizationChartData
                      }
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#1e293b"
                      />

                      <XAxis
                        dataKey="machine"
                        stroke="#94a3b8"
                      />

                      <YAxis
                        domain={[0, 100]}
                        stroke="#94a3b8"
                      />

                      <Tooltip
                        contentStyle={{
                          backgroundColor:
                            "#0f172a",
                          border:
                            "1px solid #334155",
                          borderRadius:
                            "12px",
                          color: "#fff",
                        }}
                      />

                      <Bar
                        dataKey="utilization"
                        name="Utilization %"
                        fill="#10b981"
                        radius={[
                          8,
                          8,
                          0,
                          0,
                        ]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartCard>

                <ChartCard
                  icon={
                    <Activity size={20} />
                  }
                  title="Optimized Schedule Timeline"
                  subtitle={`${orders.length} orders • optimized production sequence`}
                >
                  <ResponsiveContainer
                    width="100%"
                    height={300}
                  >
                    <LineChart
                      data={
                        scheduleChartData
                      }
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#1e293b"
                      />

                      <XAxis
                        dataKey="order"
                        stroke="#94a3b8"
                      />

                      <YAxis
                        domain={[0, 24]}
                        stroke="#94a3b8"
                      />

                      <Tooltip
                        contentStyle={{
                          backgroundColor:
                            "#0f172a",
                          border:
                            "1px solid #334155",
                          borderRadius:
                            "12px",
                          color: "#fff",
                        }}
                      />

                      <Line
                        type="monotone"
                        dataKey="start"
                        name="Start Hour"
                        stroke="#38bdf8"
                        strokeWidth={3}
                        dot={{ r: 5 }}
                      />

                      <Line
                        type="monotone"
                        dataKey="end"
                        name="End Hour"
                        stroke="#10b981"
                        strokeWidth={3}
                        dot={{ r: 5 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </ChartCard>

                <ChartCard
                  icon={
                    <Zap size={20} />
                  }
                  title="Energy Tariff Profile"
                  subtitle="Configured electricity price by time window"
                >
                  <ResponsiveContainer
                    width="100%"
                    height={300}
                  >
                    <LineChart
                      data={
                        tariffChartData
                      }
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#1e293b"
                      />

                      <XAxis
                        dataKey="period"
                        stroke="#94a3b8"
                      />

                      <YAxis
                        stroke="#94a3b8"
                      />

                      <Tooltip
                        contentStyle={{
                          backgroundColor:
                            "#0f172a",
                          border:
                            "1px solid #334155",
                          borderRadius:
                            "12px",
                          color: "#fff",
                        }}
                      />

                      <Line
                        type="monotone"
                        dataKey="price"
                        name="₹ / kWh"
                        stroke="#f59e0b"
                        strokeWidth={3}
                        dot={{ r: 5 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </ChartCard>
              </div>
            </section>

            {/* What-If Simulation */}
            <section className="mt-10">
              <div className="mb-5">
                <div className="flex items-center gap-3">
                  <div className="rounded-xl bg-violet-500/10 p-3 text-violet-400">
                    <FlaskConical
                      size={22}
                    />
                  </div>

                  <div>
                    <h2 className="text-2xl font-bold">
                      What-If Simulation
                    </h2>

                    <p className="text-sm text-slate-400">
                      Test changing factory
                      conditions before acting
                      on them.
                    </p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
                <div className="grid gap-6 lg:grid-cols-3">
                  {/* Scenario type */}
                  <div>
                    <label className="mb-2 block text-sm font-medium text-slate-300">
                      Scenario Type
                    </label>

                    <select
                      value={
                        simulationType
                      }
                      onChange={(event) => {
                        setSimulationType(
                          event.target.value,
                        );

                        setSimulation(
                          null,
                        );

                        setError("");
                      }}
                      className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none transition focus:border-emerald-400"
                    >
                      <option value="energy_price">
                        Energy Price Change
                      </option>

                      <option value="machine_downtime">
                        Machine Downtime
                      </option>
                    </select>
                  </div>

                  {/* Scenario control */}
                  {simulationType ===
                  "energy_price" ? (
                    <div>
                      <label className="mb-2 block text-sm font-medium text-slate-300">
                        Energy Price Change (%)
                      </label>

                      <input
                        type="number"
                        min="-90"
                        max="500"
                        value={
                          energyPercentage
                        }
                        onChange={(
                          event,
                        ) =>
                          setEnergyPercentage(
                            event.target
                              .value,
                          )
                        }
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none transition focus:border-emerald-400"
                      />

                      <p className="mt-2 text-xs text-slate-500">
                        Example: 25 means
                        electricity prices
                        increase by 25%.
                      </p>
                    </div>
                  ) : (
                    <div>
                      <label className="mb-2 block text-sm font-medium text-slate-300">
                        Machine
                      </label>

                      <select
                        value={
                          selectedMachineId
                        }
                        onChange={(
                          event,
                        ) =>
                          setSelectedMachineId(
                            event.target
                              .value,
                          )
                        }
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none transition focus:border-emerald-400"
                      >
                        {machines.map(
                          (
                            machine,
                          ) => (
                            <option
                              key={
                                machine.machineId
                              }
                              value={
                                machine.machineId
                              }
                            >
                              {machine.machineId} —{" "}
                              {machine.name}
                            </option>
                          ),
                        )}
                      </select>

                      <p className="mt-2 text-xs text-slate-500">
                        The selected machine
                        will be unavailable.
                      </p>
                    </div>
                  )}

                  {/* Run button */}
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={
                        handleSimulation
                      }
                      disabled={
                        simulating ||
                        loading
                      }
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-500 px-5 py-3 font-semibold text-white transition hover:bg-violet-400 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <FlaskConical
                        size={18}
                      />

                      {simulating
                        ? "Running Scenario..."
                        : "Run Simulation"}
                    </button>
                  </div>
                </div>

                {/* Simulation results */}
                {simulation && (
                  <div className="mt-8">
                    <div className="mb-5">
                      <h3 className="text-lg font-semibold">
                        Scenario Results
                      </h3>

                      <p className="mt-1 text-sm text-slate-400">
                        Compare the current
                        optimized plan with
                        the simulated factory
                        condition.
                      </p>
                    </div>

                    <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
                      <ScenarioMetric
                        title="Current Cost"
                        value={formatCurrency(
                          simulation
                            .baseline
                            .metrics
                            .totalEnergyCost,
                        )}
                      />

                      <ScenarioMetric
                        title="Scenario Cost"
                        value={formatCurrency(
                          simulation
                            .scenarioResult
                            .metrics
                            .totalEnergyCost,
                        )}
                      />

                      <ScenarioMetric
                        title="Cost Change"
                        value={formatSignedCurrency(
                          simulation
                            .impact
                            .energyCostChange,
                        )}
                        positive={
                          simulation
                            .impact
                            .energyCostChange <=
                          0
                        }
                      />

                      <ScenarioMetric
                        title="Orders Affected"
                        value={
                          simulation
                            .impact
                            .ordersAffected
                        }
                        positive
                      />
                    </div>

                    <div className="mt-5 grid gap-5 md:grid-cols-3">
                      <ScenarioMetric
                        title="Current Peak Demand"
                        value={`${simulation.baseline.metrics.peakDemand} kW`}
                      />

                      <ScenarioMetric
                        title="Scenario Peak Demand"
                        value={`${simulation.scenarioResult.metrics.peakDemand} kW`}
                      />

                      <ScenarioMetric
                        title="Late Order Change"
                        value={
                          simulation.impact
                            .lateOrdersChange
                        }
                        positive={
                          simulation.impact
                            .lateOrdersChange <=
                          0
                        }
                      />
                    </div>

                    {/* Schedule Changes */}
                    <div className="mt-6 rounded-2xl border border-slate-800 bg-slate-950 p-5">
                      <div className="mb-4">
                        <h4 className="font-semibold">
                          Schedule Changes
                        </h4>

                        <p className="text-sm text-slate-500">
                          Orders whose machine
                          or production window
                          changed.
                        </p>
                      </div>

                      {simulation
                        .scheduleChanges
                        ?.length ? (
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[850px] text-left">
                            <thead>
                              <tr className="border-b border-slate-800 text-sm text-slate-400">
                                <th className="px-4 py-3">
                                  Order
                                </th>

                                <th className="px-4 py-3">
                                  Previous Machine
                                </th>

                                <th className="px-4 py-3">
                                  New Machine
                                </th>

                                <th className="px-4 py-3">
                                  Previous Start
                                </th>

                                <th className="px-4 py-3">
                                  New Start
                                </th>

                                <th className="px-4 py-3">
                                  Status
                                </th>
                              </tr>
                            </thead>

                            <tbody>
                              {simulation.scheduleChanges.map(
                                (
                                  change,
                                ) => (
                                  <tr
                                    key={
                                      change.orderId
                                    }
                                    className="border-b border-slate-800/70"
                                  >
                                    <td className="px-4 py-3 font-semibold">
                                      {
                                        change.orderId
                                      }
                                    </td>

                                    <td className="px-4 py-3 text-slate-400">
                                      {
                                        change.previousMachine
                                      }
                                    </td>

                                    <td className="px-4 py-3 text-emerald-400">
                                      {
                                        change.newMachine
                                      }
                                    </td>

                                    <td className="px-4 py-3">
                                      {formatHour(
                                        change.previousStartHour,
                                      )}
                                    </td>

                                    <td className="px-4 py-3">
                                      {formatHour(
                                        change.newStartHour,
                                      )}
                                    </td>

                                    <td className="px-4 py-3">
                                      <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400">
                                        {
                                          change.status
                                        }
                                      </span>
                                    </td>
                                  </tr>
                                ),
                              )}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <div className="rounded-xl border border-slate-800 bg-slate-900 px-4 py-4 text-sm text-slate-400">
                          No schedule changes were required
                          for this scenario.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Optimized Schedule */}
            <section className="mt-8 rounded-2xl border border-slate-800 bg-slate-900">
              <div className="border-b border-slate-800 px-6 py-5">
                <h2 className="text-xl font-semibold">
                  Optimized Production Schedule
                </h2>

                <p className="mt-1 text-sm text-slate-400">
                  Recommended machine assignments
                  and production windows.
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[950px] text-left">
                  <thead>
                    <tr className="border-b border-slate-800 text-sm text-slate-400">
                      <th className="px-6 py-4">
                        Order
                      </th>

                      <th className="px-6 py-4">
                        Product
                      </th>

                      <th className="px-6 py-4">
                        Machine
                      </th>

                      <th className="px-6 py-4">
                        Start
                      </th>

                      <th className="px-6 py-4">
                        End
                      </th>

                      <th className="px-6 py-4">
                        Duration
                      </th>

                      <th className="px-6 py-4">
                        Energy Cost
                      </th>

                      <th className="px-6 py-4">
                        Status
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {optimization.optimizedSchedule.map(
                      (item) => (
                        <tr
                          key={
                            item.orderId
                          }
                          className="border-b border-slate-800/70"
                        >
                          <td className="px-6 py-4 font-semibold">
                            {
                              item.orderId
                            }
                          </td>

                          <td className="px-6 py-4 text-slate-300">
                            {
                              item.product
                            }
                          </td>

                          <td className="px-6 py-4 text-slate-300">
                            {
                              item.machineId
                            }
                          </td>

                          <td className="px-6 py-4">
                            {formatHour(
                              item.startHour,
                            )}
                          </td>

                          <td className="px-6 py-4">
                            {formatHour(
                              item.endHour,
                            )}
                          </td>

                          <td className="px-6 py-4">
                            {
                              item.durationHours
                            }
                            h
                          </td>

                          <td className="px-6 py-4">
                            {formatCurrency(
                              item.energyCost,
                            )}
                          </td>

                          <td className="px-6 py-4">
                            <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400">
                              {
                                item.status
                              }
                            </span>
                          </td>
                        </tr>
                      ),
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        <div className="mt-8 text-center text-xs text-slate-600">
          FactoryShift AI • Production &
          Energy Optimization MVP
        </div>
      </div>
    </div>
  );
};

const KpiCard = ({
  icon,
  title,
  value,
  subtitle,
}) => {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
      <div className="mb-4 inline-flex rounded-xl bg-emerald-500/10 p-3 text-emerald-400">
        {icon}
      </div>

      <p className="text-sm text-slate-400">
        {title}
      </p>

      <p className="mt-1 text-3xl font-bold">
        {value}
      </p>

      <p className="mt-2 text-xs text-slate-500">
        {subtitle}
      </p>
    </div>
  );
};

const ImpactCard = ({
  title,
  value,
  subtitle,
  accent = false,
}) => {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
      <p className="text-sm text-slate-400">
        {title}
      </p>

      <p
        className={`mt-2 text-3xl font-bold ${
          accent
            ? "text-emerald-400"
            : "text-white"
        }`}
      >
        {value}
      </p>

      {subtitle && (
        <p className="mt-2 text-xs text-slate-500">
          {subtitle}
        </p>
      )}
    </div>
  );
};

const ScenarioMetric = ({
  title,
  value,
  positive = false,
}) => {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-950 p-4">
      <p className="text-xs uppercase tracking-wide text-slate-500">
        {title}
      </p>

      <p
        className={`mt-2 text-2xl font-bold ${
          positive
            ? "text-emerald-400"
            : "text-white"
        }`}
      >
        {value}
      </p>
    </div>
  );
};

const formatSignedCurrency = (
  value,
) => {
  const numericValue =
    Number(value) || 0;

  if (numericValue > 0) {
    return `+${formatCurrency(
      numericValue,
    )}`;
  }

  if (numericValue < 0) {
    return `-${formatCurrency(
      Math.abs(numericValue),
    )}`;
  }

  return formatCurrency(0);
};

const MetricPanel = ({
  title,
  metrics,
}) => {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
      <h3 className="mb-5 text-lg font-semibold">
        {title}
      </h3>

      <div className="space-y-4">
        {metrics.map(
          ([label, value]) => (
            <div
              key={label}
              className="flex items-center justify-between border-b border-slate-800 pb-3 last:border-b-0"
            >
              <span className="text-sm text-slate-400">
                {label}
              </span>

              <span className="font-semibold">
                {value}
              </span>
            </div>
          ),
        )}
      </div>
    </div>
  );
};

const ChartCard = ({
  icon,
  title,
  subtitle,
  children,
}) => {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
      <div className="flex items-start gap-3">
        <div className="rounded-xl bg-emerald-500/10 p-2 text-emerald-400">
          {icon}
        </div>

        <div>
          <h3 className="text-lg font-semibold">
            {title}
          </h3>

          <p className="mt-1 text-sm text-slate-400">
            {subtitle}
          </p>
        </div>
      </div>

      <div className="mt-5">
        {children}
      </div>
    </div>
  );
};

export default Dashboard;