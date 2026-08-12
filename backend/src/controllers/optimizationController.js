const { getFactoryData } = require("../services/factoryDataService");

const { runOptimization } = require("../services/optimizer");

const runFactoryOptimization = (req, res) => {
  try {
    const factoryData = getFactoryData();

    const result = runOptimization({
      machines: factoryData.machines,
      orders: factoryData.orders,
      tariffs: factoryData.tariffs,
    });

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error("Optimization API error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Factory optimization failed.",
      error: error.message,
    });
  }
};

module.exports = {
  runFactoryOptimization,
};
