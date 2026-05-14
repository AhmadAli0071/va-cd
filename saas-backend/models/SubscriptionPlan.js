const mongoose = require("mongoose");

const subscriptionPlanSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    code: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    priceMonthly: {
      type: Number,
      required: true,
      default: 0,
    },
    priceYearly: {
      type: Number,
      required: true,
      default: 0,
    },
    features: {
      maxAppointments: { type: Number, default: 100 },
      maxCallMinutes: { type: Number, default: 500 },
      customGreeting: { type: Boolean, default: false },
      analytics: { type: Boolean, default: false },
      emailNotifications: { type: Boolean, default: true },
      prioritySupport: { type: Boolean, default: false },
      whiteLabel: { type: Boolean, default: false },
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("SubscriptionPlan", subscriptionPlanSchema);
