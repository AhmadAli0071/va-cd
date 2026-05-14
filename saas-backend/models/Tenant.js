const mongoose = require("mongoose");

const tenantSchema = new mongoose.Schema(
  {
    companyName: {
      type: String,
      required: true,
      trim: true,
    },
    ownerName: {
      type: String,
      required: true,
      trim: true,
    },
    ownerEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    twilioPhoneSid: {
      type: String,
      trim: true,
    },
    twilioPhoneNumber: {
      type: String,
      trim: true,
    },
    plan: {
      type: String,
      enum: ["free", "pro", "enterprise"],
      default: "free",
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    ownerPhoneNumber: {
      type: String,
      trim: true,
      default: null,
    },
    forwardingEnabled: {
      type: Boolean,
      default: false,
    },
    // Business settings for this tenant
    settings: {
      businessHours: {
        start: { type: String, default: "09:00" },
        end: { type: String, default: "17:00" },
      },
      appointmentDuration: { type: Number, default: 30 },
      welcomeMessage: {
        type: String,
        default: "Hello, thank you for calling.",
      },
      timezone: { type: String, default: "America/New_York" },
      emailNotifications: { type: Boolean, default: true },
    },
    // Usage tracking
    stats: {
      totalCalls: { type: Number, default: 0 },
      totalAppointments: { type: Number, default: 0 },
      lastCallAt: { type: Date, default: null },
    },
  },
  { timestamps: true }
);

// Key indexes for 100k+ tenants
tenantSchema.index({ ownerEmail: 1 });
tenantSchema.index({ twilioPhoneNumber: 1 }, { sparse: true });
tenantSchema.index({ plan: 1 });
tenantSchema.index({ isActive: 1 });
tenantSchema.index({ createdAt: -1 });

module.exports = mongoose.model("Tenant", tenantSchema);
