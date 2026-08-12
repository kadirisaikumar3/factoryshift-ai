const { getProductionOrders } = require("../services/factoryDataService");

const getAllOrders = (req, res) => {
  try {
    const orders = getProductionOrders();

    return res.status(200).json({
      success: true,
      count: orders.length,
      data: orders,
    });
  } catch (error) {
    console.error("Order controller error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch production orders.",
    });
  }
};

module.exports = {
  getAllOrders,
};
