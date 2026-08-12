const path = require("path");
const dotenv = require("dotenv");

dotenv.config({
  path: path.resolve(__dirname, "../../.env"),
});

const express = require("express");
const cors = require("cors");
const connectDatabase = require("./config/database");

const machineRoutes = require("./routes/machineRoutes");
const orderRoutes = require("./routes/orderRoutes");
const tariffRoutes = require("./routes/tariffRoutes");
const optimizationRoutes = require("./routes/optimizationRoutes");
const simulationRoutes = require("./routes/simulationRoutes");
const explanationRoutes = require("./routes/explanationRoutes");

const app = express();

const PORT = Number(process.env.PORT) || 5000;

// Middleware
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
  }),
);

app.use(express.json());

// API routes
app.use("/api/machines", machineRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/tariffs", tariffRoutes);
app.use("/api/optimization", optimizationRoutes);
app.use("/api/simulation", simulationRoutes);
app.use("/api/explanation", explanationRoutes);

// Health check
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "FactoryShift AI backend is running",
    timestamp: new Date().toISOString(),
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API route not found",
    path: req.originalUrl,
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error("Unhandled server error:", err);

  res.status(500).json({
    success: false,
    message: "Internal server error",
  });
});

// Start server
async function startServer() {
  await connectDatabase();

  app.listen(PORT, function () {
    console.log("FactoryShift AI backend running on port " + PORT);
  });
}

startServer().catch(function (error) {
  console.error("Failed to start FactoryShift AI backend:", error.message);

  process.exit(1);
});
