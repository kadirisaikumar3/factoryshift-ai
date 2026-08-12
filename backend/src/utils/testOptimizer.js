const { runOptimization } = require("../services/optimizer");
const { machines, productionOrders, energyTariffs } = require("./seedData");

try {
  const result = runOptimization({
    machines,
    orders: productionOrders,
    tariffs: energyTariffs,
  });

  console.log("\n=== FACTORYSHIFT OPTIMIZATION TEST ===\n");

  console.log("Baseline Metrics:");
  console.table(result.baselineMetrics);

  console.log("\nOptimized Metrics:");
  console.table(result.optimizedMetrics);

  console.log("\nImpact:");
  console.table(result.impact);

  console.log("\nOptimized Schedule:");
  console.table(result.optimizedSchedule);

  console.log("\n✅ Optimization engine test completed.\n");
} catch (error) {
  console.error("❌ Optimization engine test failed:", error.message);

  process.exit(1);
}
