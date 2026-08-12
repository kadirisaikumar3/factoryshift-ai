const mongoose = require("mongoose");

const machineSchema = new mongoose.Schema(
  {
    machineId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    type: {
      type: String,
      required: true,
      trim: true,
    },

    capacity: {
      type: Number,
      required: true,
      min: 0,
    },

    availableHours: {
      type: Number,
      required: true,
      min: 0,
    },

    powerConsumptionKw: {
      type: Number,
      required: true,
      min: 0,
    },

    efficiency: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },

    status: {
      type: String,
      enum: ["available", "busy", "maintenance"],
      default: "available",
    },
  },
  {
    timestamps: true,
  },
);

module.exports = mongoose.model("Machine", machineSchema);
