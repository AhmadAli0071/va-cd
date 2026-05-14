const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const Appointment = require("../../models/Appointment");
const tenantAuth = require("../../middleware/tenantAuth");
const { paginate } = require("../../utils/helpers");

router.use(tenantAuth);

router.get("/", async (req, res) => {
  try {
    const { status, search, startDate, endDate, page = 1, limit = 20, sort = "-date" } = req.query;
    const filter = { tenantId: req.tenantId };
    if (status) filter.status = status;
    if (search) {
      filter.$or = [
        { customerName: { $regex: search, $options: "i" } },
        { customerPhone: { $regex: search, $options: "i" } },
        { purpose: { $regex: search, $options: "i" } },
      ];
    }
    if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = new Date(startDate);
      if (endDate) filter.date.$lte = new Date(endDate);
    }
    const { skip, limit: lmt, page: pg } = paginate(page, limit);
    const [appointments, total] = await Promise.all([
      Appointment.find(filter).sort(sort).skip(skip).limit(lmt).lean(),
      Appointment.countDocuments(filter),
    ]);
    res.json({ appointments, total, page: pg, limit: lmt, totalPages: Math.ceil(total / lmt) });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch appointments." });
  }
});

router.get("/stats", async (req, res) => {
  try {
    const filter = { tenantId: req.tenantId };
    const [total, confirmed, pending, cancelled, completed] = await Promise.all([
      Appointment.countDocuments(filter),
      Appointment.countDocuments({ ...filter, status: "confirmed" }),
      Appointment.countDocuments({ ...filter, status: "pending" }),
      Appointment.countDocuments({ ...filter, status: "cancelled" }),
      Appointment.countDocuments({ ...filter, status: "completed" }),
    ]);
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    const monthlyData = await Appointment.aggregate([
      { $match: { tenantId: new mongoose.Types.ObjectId(req.tenantId), createdAt: { $gte: sixMonthsAgo } } },
      { $group: { _id: { year: { $year: "$createdAt" }, month: { $month: "$createdAt" } }, count: { $sum: 1 } } },
      { $sort: { "_id.year": 1, "_id.month": 1 } },
    ]);
    res.json({ total, confirmed, pending, cancelled, completed, monthlyData });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch stats." });
  }
});

// Static routes MUST come before /:id
router.get("/export", async (req, res) => {
  try {
    const { format = "csv", startDate, endDate, status } = req.query;
    const filter = { tenantId: req.tenantId };
    if (status) filter.status = status;
    if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = new Date(startDate);
      if (endDate) filter.date.$lte = new Date(endDate);
    }
    const appointments = await Appointment.find(filter).sort("-date").lean();
    if (format === "csv") {
      const headers = ["Customer Name", "Phone", "Purpose", "Date", "Time", "Status", "Created"];
      const rows = appointments.map(a => [a.customerName, a.customerPhone, a.purpose, new Date(a.date).toISOString().split("T")[0], a.time, a.status, new Date(a.createdAt).toISOString().split("T")[0]]);
      const csv = [headers.join(","), ...rows.map(r => r.map(v => `"${(v || "").toString().replace(/"/g, '""')}"`).join(","))].join("\n");
      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", "attachment; filename=appointments.csv");
      return res.send(csv);
    }
    res.json({ appointments, total: appointments.length });
  } catch (err) {
    res.status(500).json({ error: "Export failed." });
  }
});

router.get("/unread-count", async (req, res) => {
  try {
    const count = await Appointment.countDocuments({ tenantId: req.tenantId, read: { $ne: true } });
    const latest = await Appointment.findOne({ tenantId: req.tenantId, read: { $ne: true } }).sort("-createdAt").select("customerName purpose date time status").lean();
    res.json({ count, latest });
  } catch (err) {
    res.status(500).json({ error: "Failed." });
  }
});

router.put("/mark-read", async (req, res) => {
  try {
    await Appointment.updateMany({ tenantId: req.tenantId, read: { $ne: true } }, { $set: { read: true } });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Failed." });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const appt = await Appointment.findOne({ _id: req.params.id, tenantId: req.tenantId });
    if (!appt) return res.status(404).json({ error: "Not found." });
    res.json(appt);
  } catch (err) {
    res.status(500).json({ error: "Failed." });
  }
});

router.put("/:id/status", async (req, res) => {
  try {
    const { status } = req.body;
    if (!["pending", "confirmed", "cancelled", "completed"].includes(status)) return res.status(400).json({ error: "Invalid status." });
    const appt = await Appointment.findOneAndUpdate({ _id: req.params.id, tenantId: req.tenantId }, { status }, { new: true });
    if (!appt) return res.status(404).json({ error: "Not found." });
    res.json(appt);
  } catch (err) {
    res.status(500).json({ error: "Failed." });
  }
});

module.exports = router;
