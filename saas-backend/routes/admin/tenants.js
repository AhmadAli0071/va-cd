const express = require("express");
const router = express.Router();
const Tenant = require("../../models/Tenant");
const User = require("../../models/User");
const TwilioNumber = require("../../models/TwilioNumber");
const Subscription = require("../../models/Subscription");
const SubscriptionPlan = require("../../models/SubscriptionPlan");
const Appointment = require("../../models/Appointment");
const CallLog = require("../../models/CallLog");
const { adminAuth, superAdminOnly } = require("../../middleware/adminAuth");

router.use(adminAuth);

/**
 * GET /api/admin/tenants — List all tenants with filters
 */
router.get("/", async (req, res) => {
  try {
    const { search, plan, isActive, page = 1, limit = 25, sort = "-createdAt" } = req.query;
    const filter = {};

    if (search) {
      filter.$or = [
        { companyName: { $regex: search, $options: "i" } },
        { ownerEmail: { $regex: search, $options: "i" } },
        { ownerName: { $regex: search, $options: "i" } },
      ];
    }
    if (plan) filter.plan = plan;
    if (isActive !== undefined) filter.isActive = isActive === "true";

    const p = Math.max(1, parseInt(page));
    const l = Math.min(100, parseInt(limit));
    const skip = (p - 1) * l;

    const [tenants, total] = await Promise.all([
      Tenant.find(filter).sort(sort).skip(skip).limit(l).lean(),
      Tenant.countDocuments(filter),
    ]);

    // Attach active subscription info
    const tenantIds = tenants.map(t => t._id);
    const subs = await Subscription.find({ tenantId: { $in: tenantIds }, status: "active" })
      .select("tenantId planCode status endDate").lean();
    const subMap = {};
    subs.forEach(s => { subMap[s.tenantId.toString()] = s; });

    const result = tenants.map(t => ({
      ...t,
      subscription: subMap[t._id.toString()] || null,
    }));

    res.json({ tenants: result, total, page: p, limit: l, totalPages: Math.ceil(total / l) });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch tenants." });
  }
});

/**
 * GET /api/admin/tenants/stats — Dashboard stats for admin
 */
router.get("/stats", async (req, res) => {
  try {
    const [totalTenants, activeTenants, totalAppointments, totalNumbers, availableNumbers] = await Promise.all([
      Tenant.countDocuments(),
      Tenant.countDocuments({ isActive: true }),
      Appointment.countDocuments(),
      TwilioNumber.countDocuments(),
      TwilioNumber.countDocuments({ status: "available" }),
    ]);

    // New tenants this month
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const newThisMonth = await Tenant.countDocuments({ createdAt: { $gte: monthStart } });

    // Plan breakdown
    const planBreakdown = await Tenant.aggregate([
      { $group: { _id: "$plan", count: { $sum: 1 } } },
    ]);

    // Monthly tenant registrations (last 12 months)
    const yearAgo = new Date();
    yearAgo.setFullYear(yearAgo.getFullYear() - 1);
    const monthlyRegistrations = await Tenant.aggregate([
      { $match: { createdAt: { $gte: yearAgo } } },
      { $group: { _id: { year: { $year: "$createdAt" }, month: { $month: "$createdAt" } }, count: { $sum: 1 } } },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
    ]);

    res.json({
      totalTenants,
      activeTenants,
      totalAppointments,
      totalNumbers,
      availableNumbers,
      newThisMonth,
      planBreakdown,
      monthlyRegistrations,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch admin stats." });
  }
});

/**
 * POST /api/admin/tenants — Onboard a new business
 */
router.post("/", superAdminOnly, async (req, res) => {
  try {
    const { companyName, ownerName, ownerEmail, ownerPassword } = req.body;
    if (!companyName || !ownerName || !ownerEmail || !ownerPassword) {
      return res.status(400).json({ error: "companyName, ownerName, ownerEmail, ownerPassword required." });
    }

    // Check if owner email already used
    const existing = await Tenant.findOne({ ownerEmail: ownerEmail.toLowerCase() });
    if (existing) return res.status(409).json({ error: "Email already registered." });

    // Create tenant
    const tenant = await Tenant.create({
      companyName,
      ownerName,
      ownerEmail: ownerEmail.toLowerCase(),
      plan: req.body.plan || "free",
    });

    // Create owner user
    const owner = await User.create({
      tenantId: tenant._id,
      email: ownerEmail.toLowerCase(),
      password: ownerPassword,
      name: ownerName,
      role: "owner",
    });

    // Assign a free Twilio number if available
    let twilioNumber = null;
    if (req.body.assignNumber !== false) {
      twilioNumber = await TwilioNumber.findOneAndUpdate(
        { status: "available" },
        { status: "assigned", tenantId: tenant._id },
        { new: true }
      );
      if (twilioNumber) {
        tenant.twilioPhoneNumber = twilioNumber.phoneNumber;
        tenant.twilioPhoneSid = twilioNumber.sid;
        await tenant.save();
      }
    }

    // Create free subscription if no plan specified
    if (!req.body.plan || req.body.plan === "free") {
      const freePlan = await SubscriptionPlan.findOne({ code: "free" });
      if (freePlan) {
        const endDate = new Date();
        endDate.setFullYear(endDate.getFullYear() + 100);
        await Subscription.create({
          tenantId: tenant._id,
          planId: freePlan._id,
          planCode: "free",
          status: "active",
          billingCycle: "monthly",
          amount: 0,
          endDate,
        });
      }
    }

    res.status(201).json({
      tenant: tenant.toObject(),
      owner: { id: owner._id, email: owner.email, name: owner.name },
      assignedNumber: twilioNumber?.phoneNumber || null,
    });
  } catch (err) {
    console.error("Onboard error:", err);
    res.status(500).json({ error: err.message || "Failed to create tenant." });
  }
});

/**
 * GET /api/admin/tenants/:id — Get single tenant detail
 */
router.get("/:id", async (req, res) => {
  try {
    const tenant = await Tenant.findById(req.params.id).lean();
    if (!tenant) return res.status(404).json({ error: "Tenant not found." });

    const users = await User.find({ tenantId: tenant._id }).select("-password").lean();
    const subscription = await Subscription.findOne({ tenantId: tenant._id }).sort("-createdAt").lean();
    const appointments = await Appointment.countDocuments({ tenantId: tenant._id });
    const callLogs = await CallLog.countDocuments({ tenantId: tenant._id });
    const twilioNumber = await TwilioNumber.findOne({ tenantId: tenant._id }).lean();

    res.json({ tenant, users, subscription, stats: { totalAppointments: appointments, totalCalls: callLogs }, twilioNumber });
  } catch (err) {
    res.status(500).json({ error: "Failed." });
  }
});

/**
 * PUT /api/admin/tenants/:id — Update tenant
 */
router.put("/:id", superAdminOnly, async (req, res) => {
  try {
    const updates = {};
    const fields = ["companyName", "ownerName", "plan", "isActive"];
    fields.forEach(f => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });

    // Update settings if provided
    if (req.body.settings) {
      const settingFields = ["businessHours", "appointmentDuration", "welcomeMessage", "timezone", "emailNotifications"];
      settingFields.forEach(f => {
        if (req.body.settings[f] !== undefined) updates[`settings.${f}`] = req.body.settings[f];
      });
    }

    const tenant = await Tenant.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true });
    if (!tenant) return res.status(404).json({ error: "Not found." });
    res.json(tenant);
  } catch (err) {
    res.status(500).json({ error: "Failed." });
  }
});

/**
 * DELETE /api/admin/tenants/:id — Soft delete (deactivate)
 */
router.delete("/:id", superAdminOnly, async (req, res) => {
  try {
    const tenant = await Tenant.findByIdAndUpdate(req.params.id, { isActive: false }, { new: true });
    if (!tenant) return res.status(404).json({ error: "Not found." });

    // Cancel active subscriptions
    await Subscription.updateMany({ tenantId: tenant._id, status: "active" }, { status: "cancelled", cancelledAt: new Date() });

    res.json({ message: "Tenant deactivated.", tenant });
  } catch (err) {
    res.status(500).json({ error: "Failed." });
  }
});

module.exports = router;
