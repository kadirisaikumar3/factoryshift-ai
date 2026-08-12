const { getEnergyTariffs } = require("../services/factoryDataService");

const getAllTariffs = (req, res) => {
  try {
    const tariffs = getEnergyTariffs();

    return res.status(200).json({
      success: true,
      count: tariffs.length,
      data: tariffs,
    });
  } catch (error) {
    console.error("Tariff controller error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch energy tariffs.",
    });
  }
};

module.exports = {
  getAllTariffs,
};
