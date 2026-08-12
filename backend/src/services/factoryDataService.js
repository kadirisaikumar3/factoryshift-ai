const {
  machines,
  productionOrders,
  energyTariffs,
} = require("../utils/seedData");

const getMachines = () => {
  return machines;
};

const getProductionOrders = () => {
  return productionOrders;
};

const getEnergyTariffs = () => {
  return energyTariffs;
};

const getFactoryData = () => {
  return {
    machines,
    orders: productionOrders,
    tariffs: energyTariffs,
  };
};

module.exports = {
  getMachines,
  getProductionOrders,
  getEnergyTariffs,
  getFactoryData,
};
