const { runSimulation } = require("../services/simulationService");

const runFactorySimulation = (req, res) => {
  try {
    const {
      type,
      percentage,
      machineId,
      maintenanceStartHour,
      maintenanceDurationHours,
    } = req.body;

    const result = runSimulation({
      type,
      percentage,
      machineId,
      maintenanceStartHour,
      maintenanceDurationHours,
    });

    return res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error("Simulation API error:", error.message);

    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

module.exports = {
  runFactorySimulation,
};