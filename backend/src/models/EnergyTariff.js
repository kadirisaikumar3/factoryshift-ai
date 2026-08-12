const mongoose = require("mongoose");

const energyTariffSchema = new mongoose.Schema(
  {
    startHour: {
      type: Number,
      required: true,
      min: 0,
      max: 23,
    },

    endHour: {
      type: Number,
      required: true,
      min: 1,
      max: 24,
    },

    pricePerKwh: {
      type: Number,
      required: true,
      min: 0,
    },

    isPeak: {
      type: Boolean,
      default: false,
    },

    label: {
      type: String,
      required: true,
      trim: true,
    },
  },
  {
    timestamps: true,
  },
);

module.exports = mongoose.model("EnergyTariff", energyTariffSchema);
