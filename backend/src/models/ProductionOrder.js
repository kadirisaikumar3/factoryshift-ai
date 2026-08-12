const mongoose = require("mongoose");

const productionOrderSchema = new mongoose.Schema(
  {
    orderId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    product: {
      type: String,
      required: true,
      trim: true,
    },

    quantity: {
      type: Number,
      required: true,
      min: 1,
    },

    processingTimeHours: {
      type: Number,
      required: true,
      min: 0.1,
    },

    priority: {
      type: String,
      enum: ["low", "medium", "high", "critical"],
      default: "medium",
    },

    deadlineHour: {
      type: Number,
      required: true,
      min: 0,
      max: 23,
    },

    preferredMachineType: {
      type: String,
      trim: true,
    },

    status: {
      type: String,
      enum: ["pending", "scheduled", "in-progress", "completed"],
      default: "pending",
    },
  },
  {
    timestamps: true,
  },
);

module.exports = mongoose.model("ProductionOrder", productionOrderSchema);
