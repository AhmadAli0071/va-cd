const express = require("express");
const router = express.Router();
const Tenant = require("../../models/Tenant");
const BusinessTemplate = require("../../models/BusinessTemplate");
const tenantAuth = require("../../middleware/tenantAuth");
const { generateOrchestration } = require("../../services/orchestratorService");

router.use(tenantAuth);

router.get("/", async (req, res) => {
  try {
    const tenant = await Tenant.findById(req.tenantId).select("companyName settings twilioPhoneNumber plan ownerPhoneNumber forwardingEnabled").lean();
    if (!tenant) return res.status(404).json({ error: "Not found." });
    res.json(tenant);
  } catch (err) {
    res.status(500).json({ error: "Failed." });
  }
});

router.put("/", async (req, res) => {
  try {
    const allowedSettings = ["businessHours", "appointmentDuration", "welcomeMessage", "timezone", "emailNotifications"];
    const updates = {};

    for (const key of allowedSettings) {
      if (req.body[key] !== undefined) {
        updates[`settings.${key}`] = req.body[key];
      }
    }

    if (req.body.businessName !== undefined) {
      updates.companyName = req.body.businessName;
    }

    if (updates["settings.appointmentDuration"] !== undefined) {
      const d = parseInt(updates["settings.appointmentDuration"]);
      if (isNaN(d) || d < 15 || d > 120) return res.status(400).json({ error: "15-120 minutes." });
    }

    const tenant = await Tenant.findByIdAndUpdate(req.tenantId, { $set: updates }, { new: true, runValidators: true });
    if (!tenant) return res.status(404).json({ error: "Not found." });
    res.json({ companyName: tenant.companyName, settings: tenant.settings });
  } catch (err) {
    res.status(500).json({ error: "Failed." });
  }
});

router.put("/forwarding", async (req, res) => {
  try {
    const { forwardingEnabled, ownerPhoneNumber } = req.body;
    const updates = {};

    if (typeof forwardingEnabled === "boolean") {
      updates.forwardingEnabled = forwardingEnabled;
    }
    if (ownerPhoneNumber !== undefined) {
      updates.ownerPhoneNumber = String(ownerPhoneNumber).trim();
    }

    const tenant = await Tenant.findByIdAndUpdate(
      req.tenantId,
      { $set: updates },
      { new: true, runValidators: true }
    ).select("forwardingEnabled ownerPhoneNumber twilioPhoneNumber");

    if (!tenant) return res.status(404).json({ error: "Not found." });
    res.json(tenant);
  } catch (err) {
    res.status(500).json({ error: "Failed to update forwarding settings." });
  }
});

router.get("/profile", async (req, res) => {
  try {
    const template = await BusinessTemplate.findOne({ tenantId: req.tenantId }).lean();
    res.json(template || null);
  } catch (err) {
    res.status(500).json({ error: "Failed." });
  }
});

router.put("/profile", async (req, res) => {
  try {
    const allowed = [
      "businessName", "businessType", "description", "contactInfo",
      "email", "website", "location", "serviceAreas",
      "services", "whatWeOffer", "targetKeywords",
      "workingHours", "reviews", "verification", "competitors",
      "googleMaps", "yelp", "homeAdvisor",
    ];

    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }

    // Map fields to BusinessTemplate schema
    const doc = {
      tenantId: req.tenantId,
      businessName: updates.businessName,
      businessType: updates.businessType,
      description: updates.description,
      contactInfo: updates.contactInfo,
      email: updates.email,
      website: updates.website,
      location: updates.location,
      serviceAreas: updates.serviceAreas,
      services: updates.services,
      whatWeOffer: updates.whatWeOffer,
      keywords: updates.targetKeywords,
      workingHours: updates.workingHours,
      reviews: updates.reviews,
      verification: updates.verification,
      competitors: updates.competitors,
      googleMaps: updates.googleMaps,
      yelp: updates.yelp,
      homeAdvisor: updates.homeAdvisor,
    };

    // Remove undefined fields
    Object.keys(doc).forEach(k => doc[k] === undefined && delete doc[k]);

    const template = await BusinessTemplate.findOneAndUpdate(
      { tenantId: req.tenantId },
      { $set: doc },
      { upsert: true, new: true }
    );

    generateOrchestration(req.tenantId).catch(() => {});

    res.json(template);
  } catch (err) {
    console.error("Profile save error:", err);
    res.status(500).json({ error: "Failed to save profile." });
  }
});

module.exports = router;
