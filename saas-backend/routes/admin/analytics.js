const express = require("express");
const router = express.Router();
const { adminAuth } = require("../../middleware/adminAuth");
const Tenant = require("../../models/Tenant");
const Appointment = require("../../models/Appointment");
const CallLog = require("../../models/CallLog");
const Subscription = require("../../models/Subscription");

router.use(adminAuth);

/**
 * GET /api/admin/analytics/overview — High level overview
 */
router.get("/overview", async (req, res) => {
  try {
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    const [
      totalTenants, activeTenants, trialTenants,
      totalAppointments, todayAppointments,
      totalCalls, todayCalls,
      payingTenants,
    ] = await Promise.all([
      Tenant.countDocuments(),
      Tenant.countDocuments({ isActive: true }),
      Subscription.countDocuments({ status: "trial" }),
      Appointment.countDocuments(),
      Appointment.countDocuments({ createdAt: { $gte: todayStart } }),
      CallLog.countDocuments(),
      CallLog.countDocuments({ createdAt: { $gte: todayStart } }),
      Subscription.countDocuments({ status: "active", planCode: { $ne: "free" } }),
    ]);

    // Revenue estimate
    const activeSubs = await Subscription.find({ status: "active", planCode: { $ne: "free" } })
      .select("amount billingCycle").lean();
    const mrr = activeSubs
      .filter(s => s.billingCycle === "monthly")
      .reduce((sum, s) => sum + s.amount, 0);
    const arrFromYearly = activeSubs
      .filter(s => s.billingCycle === "yearly")
      .reduce((sum, s) => sum + s.amount, 0);
    const estimatedARR = (mrr * 12) + arrFromYearly;

    res.json({
      tenants: { total: totalTenants, active: activeTenants, trial: trialTenants, paying: payingTenants },
      appointments: { total: totalAppointments, today: todayAppointments },
      calls: { total: totalCalls, today: todayCalls },
      revenue: { mrr: Math.round(mrr), estimatedARR: Math.round(estimatedARR) },
    });
  } catch (err) {
    res.status(500).json({ error: "Failed." });
  }
});

/**
 * GET /api/admin/analytics/tenant/:id — Analytics for a single tenant
 */
router.get("/tenant/:id", async (req, res) => {
  try {
    const tenant = await Tenant.findById(req.params.id).lean();
    if (!tenant) return res.status(404).json({ error: "Not found." });

    const [appointments, calls, subscription] = await Promise.all([
      Appointment.countDocuments({ tenantId: tenant._id }),
      CallLog.countDocuments({ tenantId: tenant._id }),
      Subscription.findOne({ tenantId: tenant._id }).sort("-createdAt").populate("planId").lean(),
    ]);

    // Monthly appointment trend
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    const monthlyAppointments = await Appointment.aggregate([
      { $match: { tenantId: tenant._id, createdAt: { $gte: sixMonthsAgo } } },
      { $group: { _id: { year: { $year: "$createdAt" }, month: { $month: "$createdAt" } }, count: { $sum: 1 } } },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
    ]);

    res.json({
      tenant: { id: tenant._id, name: tenant.companyName, plan: tenant.plan },
      stats: { totalAppointments: appointments, totalCalls: calls },
      subscription,
      monthlyAppointments,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed." });
  }
});

module.exports = router;
