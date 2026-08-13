import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api",

  headers: {
    "Content-Type": "application/json",
  },
});

export const getMachines = async () => {
  const response = await api.get("/machines");

  return response.data;
};

export const getOrders = async () => {
  const response = await api.get("/orders");

  return response.data;
};

export const getTariffs = async () => {
  const response = await api.get("/tariffs");

  return response.data;
};

export const runOptimization = async () => {
  const response = await api.post("/optimization/run", {});

  return response.data;
};

export const runSimulation = async (payload) => {
  const response = await api.post("/simulation/run", payload);

  return response.data;
};

export const runExplanation = async () => {
  const response = await api.post("/explanation/run", {});
  return response.data;
};

export const runScenarioExplanation = async (simulationResult) => {
  const response = await api.post(
    "/explanation/scenario",
    simulationResult,
  );

  return response.data;
};

export default api;
