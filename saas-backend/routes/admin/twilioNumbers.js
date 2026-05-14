const express = require("express");
const router = express.Router();
const TwilioNumber = require("../../models/TwilioNumber");
const Tenant = require("../../models/Tenant");
const { adminAuth, superAdminOnly } = require("../../middleware/adminAuth");
const { clearTenantCache } = require("../../services/tenantResolver");

router.use(adminAuth);

/**
 * GET /api/admin/twilio-numbers — List all numbers
 */
router.get("/", async (req, res) => {
  try {
    const { status, tenantId, page = 1, limit = 50 } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (tenantId) filter.tenantId = tenantId;

    const p = Math.max(1, parseInt(page));
    const l = Math.min(100, parseInt(limit));
    const skip = (p - 1) * l;

    const [numbers, total] = await Promise.all([
      TwilioNumber.find(filter).sort("-createdAt").skip(skip).limit(l).populate("tenantId", "companyName").lean(),
      TwilioNumber.countDocuments(filter),
    ]);

    res.json({ numbers, total, page: p, limit: l, totalPages: Math.ceil(total / l) });
  } catch (err) {
    res.status(500).json({ error: "Failed." });
  }
});

/**
 * POST /api/admin/twilio-numbers — Add number to inventory
 */
router.post("/", superAdminOnly, async (req, res) => {
  try {
    const { phoneNumber, sid, friendlyName, monthlyCost, capabilities } = req.body;
    if (!phoneNumber || !sid) return res.status(400).json({ error: "phoneNumber and sid required." });

    const existing = await TwilioNumber.findOne({ $or: [{ phoneNumber }, { sid }] });
    if (existing) return res.status(409).json({ error: "Number already exists." });

    const num = await TwilioNumber.create({
      phoneNumber,
      sid,
      friendlyName: friendlyName || phoneNumber,
      monthlyCost: monthlyCost || 1.00,
      capabilities: capabilities || { voice: true, sms: false },
      status: "available",
    });

    res.status(201).json(num);
  } catch (err) {
    res.status(500).json({ error: "Failed." });
  }
});

/**
 * PUT /api/admin/twilio-numbers/:id/assign — Assign number to tenant
 */
router.put("/:id/assign", superAdminOnly, async (req, res) => {
  try {
    const { tenantId } = req.body;
    if (!tenantId) return res.status(400).json({ error: "tenantId required." });

    const tenant = await Tenant.findById(tenantId);
    if (!tenant) return res.status(404).json({ error: "Tenant not found." });

    const number = await TwilioNumber.findById(req.params.id);
    if (!number) return res.status(404).json({ error: "Number not found." });

    if (number.status === "decommissioned") return res.status(400).json({ error: "Number is decommissioned." });

    // If number was assigned to another tenant, unassign first
    if (number.tenantId && number.tenantId.toString() !== tenantId) {
      const oldTenant = await Tenant.findById(number.tenantId);
      if (oldTenant) {
        clearTenantCache(oldTenant.twilioPhoneNumber);
        oldTenant.twilioPhoneNumber = null;
        oldTenant.twilioPhoneSid = null;
        await oldTenant.save();
      }
    }

    // Clear old number from tenant if they had one
    if (tenant.twilioPhoneNumber) {
      await TwilioNumber.updateOne(
        { phoneNumber: tenant.twilioPhoneNumber },
        { status: "available", tenantId: null }
      );
    }

    number.status = "assigned";
    number.tenantId = tenant._id;
    await number.save();

    tenant.twilioPhoneNumber = number.phoneNumber;
    tenant.twilioPhoneSid = number.sid;
    await tenant.save();

    clearTenantCache(number.phoneNumber);

    res.json({ number, tenant: { id: tenant._id, phoneNumber: number.phoneNumber } });
  } catch (err) {
    res.status(500).json({ error: "Failed to assign." });
  }
});

/**
 * PUT /api/admin/twilio-numbers/:id/unassign — Release number
 */
router.put("/:id/unassign", superAdminOnly, async (req, res) => {
  try {
    const number = await TwilioNumber.findById(req.params.id);
    if (!number) return res.status(404).json({ error: "Not found." });
    if (number.status === "available") return res.status(400).json({ error: "Already available." });

    if (number.tenantId) {
      const tenant = await Tenant.findById(number.tenantId);
      if (tenant) {
        clearTenantCache(tenant.twilioPhoneNumber);
        tenant.twilioPhoneNumber = null;
        tenant.twilioPhoneSid = null;
        await tenant.save();
      }
    }

    number.status = "available";
    number.tenantId = null;
    await number.save();

    res.json({ message: "Number released.", number });
  } catch (err) {
    res.status(500).json({ error: "Failed." });
  }
});

/**
 * PUT /api/admin/twilio-numbers/unassign-tenant/:tenantId — Release tenant's number
 */
router.put("/unassign-tenant/:tenantId", superAdminOnly, async (req, res) => {
  try {
    const tenant = await Tenant.findById(req.params.tenantId);
    if (!tenant) return res.status(404).json({ error: "Tenant not found." });
    if (!tenant.twilioPhoneNumber) return res.status(400).json({ error: "No number assigned." });

    const number = await TwilioNumber.findOne({ tenantId: tenant._id });
    if (number) {
      number.status = "available";
      number.tenantId = null;
      await number.save();
    }

    clearTenantCache(tenant.twilioPhoneNumber);
    tenant.twilioPhoneNumber = null;
    tenant.twilioPhoneSid = null;
    await tenant.save();

    res.json({ message: "Number released." });
  } catch (err) {
    res.status(500).json({ error: "Failed." });
  }
});

module.exports = router;
