const mongoose = require("mongoose");

const conversationItemSchema = new mongoose.Schema(
  {
    speaker: { type: String, enum: ["ai", "customer"], required: true },
    message: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const callLogSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Tenant",
      default: null,
    },
    callSid: {
      type: String,
      required: true,
      trim: true,
    },
    fromNumber: {
      type: String,
      required: true,
      trim: true,
    },
    toNumber: {
      type: String,
      trim: true,
    },
    duration: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ["in-progress", "completed", "failed", "no-answer", "busy"],
      default: "in-progress",
    },
    transcript: { type: String, default: "" },
    conversation: { type: [conversationItemSchema], default: [] },
    appointmentBooked: { type: Boolean, default: false },
    appointmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Appointment",
      default: null,
    },
    interimData: { type: Map, of: String, default: {} },
    rejectionCount: { type: Number, default: 0 },
    retryCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// Tenant-scoped indexes
callLogSchema.index({ tenantId: 1, createdAt: -1 });
callLogSchema.index({ tenantId: 1, status: 1 });
callLogSchema.index({ callSid: 1 }, { unique: true });

module.exports = mongoose.model("CallLog", callLogSchema);
