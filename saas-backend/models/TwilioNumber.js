const mongoose = require("mongoose");

const twilioNumberSchema = new mongoose.Schema(
  {
    phoneNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    friendlyName: {
      type: String,
      trim: true,
    },
    sid: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Tenant",
      default: null,
    },
    status: {
      type: String,
      enum: ["available", "assigned", "decommissioned"],
      default: "available",
    },
    capabilities: {
      voice: { type: Boolean, default: true },
      sms: { type: Boolean, default: false },
    },
    monthlyCost: {
      type: Number,
      default: 1.00,
    },
    country: {
      type: String,
      default: "US",
    },
    region: {
      type: String,
      default: "",
    },
  },
  { timestamps: true }
);

twilioNumberSchema.index({ status: 1 });
twilioNumberSchema.index({ tenantId: 1 }, { sparse: true });

module.exports = mongoose.model("TwilioNumber", twilioNumberSchema);
