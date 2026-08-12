const { getMachines } = require("../services/factoryDataService");

const getAllMachines = (req, res) => {
  try {
    const machines = getMachines();

    return res.status(200).json({
      success: true,
      count: machines.length,
      data: machines,
    });
  } catch (error) {
    console.error("Machine controller error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch machines.",
    });
  }
};

module.exports = {
  getAllMachines,
};
