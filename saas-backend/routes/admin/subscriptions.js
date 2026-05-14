const express = require("express");
const router = express.Router();
const SubscriptionPlan = require("../../models/SubscriptionPlan");
const Subscription = require("../../models/Subscription");
const Tenant = require("../../models/Tenant");
const { adminAuth, superAdminOnly } = require("../../middleware/adminAuth");

router.use(adminAuth);

/**
 * GET /api/admin/subscriptions/plans — All plan definitions
 */
router.get("/plans", async (req, res) => {
  try {
    const plans = await SubscriptionPlan.find().sort("sortOrder").lean();
    res.json(plans);
  } catch (err) {
    res.status(500).json({ error: "Failed." });
  }
});

/**
 * POST /api/admin/subscriptions/plans — Create a new plan
 */
router.post("/plans", superAdminOnly, async (req, res) => {
  try {
    const { name, code, priceMonthly, priceYearly, features } = req.body;
    if (!name || !code || priceMonthly === undefined || priceYearly === undefined) {
      return res.status(400).json({ error: "name, code, priceMonthly, priceYearly required." });
    }

    const plan = await SubscriptionPlan.create({ name, code, priceMonthly, priceYearly, features: features || {} });
    res.status(201).json(plan);
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: "Plan name or code already exists." });
    res.status(500).json({ error: "Failed." });
  }
});

/**
 * PUT /api/admin/subscriptions/plans/:id — Update a plan
 */
router.put("/plans/:id", superAdminOnly, async (req, res) => {
  try {
    const updates = {};
    const fields = ["name", "priceMonthly", "priceYearly", "features", "isActive", "sortOrder"];
    fields.forEach(f => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });

    const plan = await SubscriptionPlan.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true });
    if (!plan) return res.status(404).json({ error: "Not found." });
    res.json(plan);
  } catch (err) {
    res.status(500).json({ error: "Failed." });
  }
});

/**
 * GET /api/admin/subscriptions — All tenant subscriptions
 */
router.get("/", async (req, res) => {
  try {
    const { status, planCode, page = 1, limit = 50 } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (planCode) filter.planCode = planCode;

    const p = Math.max(1, parseInt(page));
    const l = Math.min(100, parseInt(limit));
    const skip = (p - 1) * l;

    const [subs, total] = await Promise.all([
      Subscription.find(filter).sort("-createdAt").skip(skip).limit(l)
        .populate("tenantId", "companyName ownerEmail")
        .populate("planId", "name code")
        .lean(),
      Subscription.countDocuments(filter),
    ]);

    res.json({ subscriptions: subs, total, page: p, limit: l, totalPages: Math.ceil(total / l) });
  } catch (err) {
    res.status(500).json({ error: "Failed." });
  }
});

/**
 * POST /api/admin/subscriptions/assign — Manually assign a subscription to tenant
 */
router.post("/assign", superAdminOnly, async (req, res) => {
  try {
    const { tenantId, planCode, billingCycle = "monthly" } = req.body;
    if (!tenantId || !planCode) return res.status(400).json({ error: "tenantId and planCode required." });

    const tenant = await Tenant.findById(tenantId);
    if (!tenant) return res.status(404).json({ error: "Tenant not found." });

    const plan = await SubscriptionPlan.findOne({ code: planCode });
    if (!plan) return res.status(404).json({ error: "Plan not found." });

    // Cancel existing active subscriptions
    await Subscription.updateMany(
      { tenantId: tenant._id, status: "active" },
      { status: "cancelled", cancelledAt: new Date() }
    );

    const endDate = new Date();
    if (billingCycle === "monthly") endDate.setMonth(endDate.getMonth() + 1);
    else endDate.setFullYear(endDate.getFullYear() + 1);

    const amount = billingCycle === "monthly" ? plan.priceMonthly : plan.priceYearly;

    const sub = await Subscription.create({
      tenantId: tenant._id,
      planId: plan._id,
      planCode: plan.code,
      status: "active",
      billingCycle,
      startDate: new Date(),
      endDate,
      amount,
    });

    // Update tenant plan
    tenant.plan = plan.code;
    await tenant.save();

    res.status(201).json({ subscription: sub, tenant: { id: tenant._id, plan: tenant.plan } });
  } catch (err) {
    res.status(500).json({ error: "Failed to assign subscription." });
  }
});

/**
 * PUT /api/admin/subscriptions/:id/cancel
 */
router.put("/:id/cancel", superAdminOnly, async (req, res) => {
  try {
    const sub = await Subscription.findByIdAndUpdate(
      req.params.id,
      { status: "cancelled", cancelledAt: new Date(), autoRenew: false },
      { new: true }
    );
    if (!sub) return res.status(404).json({ error: "Not found." });

    // Downgrade tenant to free
    await Tenant.findByIdAndUpdate(sub.tenantId, { plan: "free" });

    res.json({ message: "Cancelled.", subscription: sub });
  } catch (err) {
    res.status(500).json({ error: "Failed." });
  }
});

module.exports = router;
