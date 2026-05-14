const mongoose = require("mongoose");

const businessTemplateSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Tenant",
      required: true,
      unique: true,
      index: true,
    },
    businessName: String,
    businessType: String,
    description: String,
    keywords: [String],
    services: [String],
    workingHours: String,
    location: String,
    contactInfo: String,
    email: String,
    website: String,
    serviceAreas: [String],
    whatWeOffer: String,
    reviews: String,
    verification: String,
    competitors: String,
    googleMaps: String,
    yelp: String,
    homeAdvisor: String,
    faqs: [
      {
        question: String,
        answer: String,
        keywords: [String],
      },
    ],
    rawContent: String,
    llmEnhanced: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("BusinessTemplate", businessTemplateSchema);
