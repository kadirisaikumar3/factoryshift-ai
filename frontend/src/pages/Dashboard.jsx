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
} from "../services/api";

const formatCurrency = (value) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value || 0);
};

const formatHour = (hour) => {
  const numericHour = Number(hour) || 0;
  const displayHour = numericHour >= 24 ? 24 : numericHour;

  return `${String(displayHour).padStart(2, "0")}:00`;
};

const Dashboard = () => {
  const [machines, setMachines] = useState([]);
  const [orders, setOrders] = useState([]);
  const [tariffs, setTariffs] = useState([]);
  const [optimization, setOptimization] = useState(null);

  const [loading, setLoading] = useState(true);
  const [optimizing, setOptimizing] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        setLoading(true);
        setError("");

        const [machinesResponse, ordersResponse, tariffsResponse] =
          await Promise.all([getMachines(), getOrders(), getTariffs()]);

        setMachines(machinesResponse.data || []);
        setOrders(ordersResponse.data || []);
        setTariffs(tariffsResponse.data || []);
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

      const response = await runOptimization();

      setOptimization(response.data);
    } catch (err) {
      console.error(err);
      setError("Optimization failed. Please try again.");
    } finally {
      setOptimizing(false);
    }
  };

  const baseline = optimization?.baselineMetrics;
  const optimized = optimization?.optimizedMetrics;
  const impact = optimization?.impact;

  const costChartData = optimization
    ? [
        {
          name: "Energy Cost",
          baseline: baseline?.totalEnergyCost || 0,
          optimized: optimized?.totalEnergyCost || 0,
        },
      ]
    : [];

  const peakChartData = optimization
    ? [
        {
          name: "Peak Demand",
          baseline: baseline?.peakDemand || 0,
          optimized: optimized?.peakDemand || 0,
        },
      ]
    : [];

  const utilizationChartData = machines.map((machine) => {
    const machineOrders =
      optimization?.optimizedSchedule?.filter(
        (item) => item.machineId === machine.machineId,
      ) || [];

    const usedHours = machineOrders.reduce(
      (sum, item) => sum + (item.durationHours || 0),
      0,
    );

    const utilization =
      machine.availableHours > 0
        ? Math.min(100, (usedHours / machine.availableHours) * 100)
        : 0;

    return {
      machine: machine.machineId,
      utilization: Number(utilization.toFixed(2)),
    };
  });

  const scheduleChartData =
    optimization?.optimizedSchedule?.map((item) => ({
      order: item.orderId,
      start: item.startHour,
      end: item.endHour,
    })) || [];

  const tariffChartData = tariffs.map((tariff) => ({
    period: `${formatHour(tariff.startHour)}-${formatHour(tariff.endHour)}`,
    price: tariff.pricePerKwh,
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
        </div>

        {/* Optimization Impact */}
        <section className="mt-10">
          <div className="mb-4">
            <h2 className="text-2xl font-bold">Optimization Impact</h2>

            <p className="mt-1 text-sm text-slate-400">
              Compare the conventional production plan with FactoryShift's
              optimized schedule.
            </p>
          </div>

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
                Click “Run Optimization” to generate an energy-aware production
                schedule and measure the operational impact.
              </p>
            </div>
          ) : (
            <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-4">
              <ImpactCard
                title="Baseline Energy Cost"
                value={formatCurrency(baseline?.totalEnergyCost)}
              />

              <ImpactCard
                title="Optimized Energy Cost"
                value={formatCurrency(optimized?.totalEnergyCost)}
              />

              <ImpactCard
                title="Energy Savings"
                value={formatCurrency(impact?.energySavings)}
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
                  ["Energy Cost", formatCurrency(baseline?.totalEnergyCost)],
                  ["Peak Demand", `${baseline?.peakDemand || 0} kW`],
                  ["Peak Hour", formatHour(baseline?.peakHour)],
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
                  ["Energy Cost", formatCurrency(optimized?.totalEnergyCost)],
                  ["Peak Demand", `${optimized?.peakDemand || 0} kW`],
                  ["Peak Hour", formatHour(optimized?.peakHour)],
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
                <h2 className="text-2xl font-bold">Factory Analytics</h2>

                <p className="mt-1 text-sm text-slate-400">
                  Visual analysis of cost, demand, utilization, and scheduling
                  decisions.
                </p>
              </div>

              <div className="grid gap-6 xl:grid-cols-2">
                {/* Energy Cost */}
                <ChartCard
                  icon={<BarChart3 size={20} />}
                  title="Energy Cost Comparison"
                  subtitle="Baseline vs optimized energy cost"
                >
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={costChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />

                      <XAxis dataKey="name" stroke="#94a3b8" />

                      <YAxis stroke="#94a3b8" />

                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          border: "1px solid #334155",
                          borderRadius: "12px",
                          color: "#fff",
                        }}
                      />

                      <Bar
                        dataKey="baseline"
                        name="Baseline"
                        fill="#64748b"
                        radius={[8, 8, 0, 0]}
                      />

                      <Bar
                        dataKey="optimized"
                        name="Optimized"
                        fill="#10b981"
                        radius={[8, 8, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartCard>

                {/* Peak Demand */}
                <ChartCard
                  icon={<Activity size={20} />}
                  title="Peak Demand Comparison"
                  subtitle="Maximum simultaneous factory demand"
                >
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={peakChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />

                      <XAxis dataKey="name" stroke="#94a3b8" />

                      <YAxis stroke="#94a3b8" />

                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          border: "1px solid #334155",
                          borderRadius: "12px",
                          color: "#fff",
                        }}
                      />

                      <Bar
                        dataKey="baseline"
                        name="Baseline"
                        fill="#64748b"
                        radius={[8, 8, 0, 0]}
                      />

                      <Bar
                        dataKey="optimized"
                        name="Optimized"
                        fill="#10b981"
                        radius={[8, 8, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartCard>

                {/* Machine Utilization */}
                <ChartCard
                  icon={<Factory size={20} />}
                  title="Machine Utilization"
                  subtitle="Utilization after optimization"
                >
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={utilizationChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />

                      <XAxis dataKey="machine" stroke="#94a3b8" />

                      <YAxis domain={[0, 100]} stroke="#94a3b8" />

                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          border: "1px solid #334155",
                          borderRadius: "12px",
                          color: "#fff",
                        }}
                      />

                      <Bar
                        dataKey="utilization"
                        name="Utilization %"
                        fill="#10b981"
                        radius={[8, 8, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </ChartCard>

                {/* Schedule */}
                <ChartCard
                  icon={<Activity size={20} />}
                  title="Optimized Schedule Timeline"
                  subtitle={`${orders.length} orders • optimized production sequence`}
                >
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={scheduleChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />

                      <XAxis dataKey="order" stroke="#94a3b8" />

                      <YAxis domain={[0, 24]} stroke="#94a3b8" />

                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          border: "1px solid #334155",
                          borderRadius: "12px",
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

                {/* Tariff Timeline */}
                <ChartCard
                  icon={<Zap size={20} />}
                  title="Energy Tariff Profile"
                  subtitle="Configured electricity price by time window"
                >
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={tariffChartData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />

                      <XAxis dataKey="period" stroke="#94a3b8" />

                      <YAxis stroke="#94a3b8" />

                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          border: "1px solid #334155",
                          borderRadius: "12px",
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

            {/* Optimized Schedule Table */}
            <section className="mt-8 rounded-2xl border border-slate-800 bg-slate-900">
              <div className="border-b border-slate-800 px-6 py-5">
                <h2 className="text-xl font-semibold">
                  Optimized Production Schedule
                </h2>

                <p className="mt-1 text-sm text-slate-400">
                  Recommended machine assignments and production windows.
                </p>
              </div>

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
                    {optimization.optimizedSchedule.map((item) => (
                      <tr
                        key={item.orderId}
                        className="border-b border-slate-800/70"
                      >
                        <td className="px-6 py-4 font-semibold">
                          {item.orderId}
                        </td>

                        <td className="px-6 py-4 text-slate-300">
                          {item.product}
                        </td>

                        <td className="px-6 py-4 text-slate-300">
                          {item.machineId}
                        </td>

                        <td className="px-6 py-4">
                          {formatHour(item.startHour)}
                        </td>

                        <td className="px-6 py-4">
                          {formatHour(item.endHour)}
                        </td>

                        <td className="px-6 py-4">{item.durationHours}h</td>

                        <td className="px-6 py-4">
                          {formatCurrency(item.energyCost)}
                        </td>

                        <td className="px-6 py-4">
                          <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400">
                            {item.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        <div className="mt-8 text-center text-xs text-slate-600">
          FactoryShift AI • Production & Energy Optimization MVP
        </div>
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

const ImpactCard = ({ title, value, subtitle, accent = false }) => {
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

      {subtitle && <p className="mt-2 text-xs text-slate-500">{subtitle}</p>}
    </div>
  );
};

const MetricPanel = ({ title, metrics }) => {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6">
      <h3 className="mb-5 text-lg font-semibold">{title}</h3>

      <div className="space-y-4">
        {metrics.map(([label, value]) => (
          <div
            key={label}
            className="flex items-center justify-between border-b border-slate-800 pb-3 last:border-b-0"
          >
            <span className="text-sm text-slate-400">{label}</span>

            <span className="font-semibold">{value}</span>
          </div>
        ))}
      </div>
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

export default Dashboard;
