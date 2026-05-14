const mongoose = require("mongoose");

const faqSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Tenant",
      required: true,
      index: true,
    },
    question: {
      type: String,
      required: true,
      trim: true,
    },
    answer: {
      type: String,
      required: true,
      trim: true,
    },
    keywords: {
      type: [String],
      default: [],
    },
    category: {
      type: String,
      trim: true,
      default: "general",
    },
    priority: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

faqSchema.index({ tenantId: 1, isActive: 1 });
faqSchema.index({ tenantId: 1, category: 1 });
faqSchema.index({ tenantId: 1, keywords: 1 });

module.exports = mongoose.model("Faq", faqSchema);
