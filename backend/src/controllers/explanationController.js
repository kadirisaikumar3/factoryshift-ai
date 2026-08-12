const { getFactoryData } = require("../services/factoryDataService");
const { runOptimization } = require("../services/optimizer");
const { explainOptimization } = require("../services/explanationService");

const runExplanation = (req, res) => {
  try {
    const factoryData = getFactoryData();

    const optimizationResult = runOptimization({
      machines: JSON.parse(JSON.stringify(factoryData.machines)),
      orders: JSON.parse(JSON.stringify(factoryData.orders)),
      tariffs: JSON.parse(JSON.stringify(factoryData.tariffs)),
    });

    const explanation = explainOptimization({
      optimizationResult,
    });

    res.status(200).json({
      success: true,
      data: explanation,
    });
  } catch (error) {
    console.error("Explanation API error:", error);

    res.status(500).json({
      success: false,
      message: error.message || "Failed to generate explanation.",
    });
  }
};

module.exports = {
  runExplanation,
};
