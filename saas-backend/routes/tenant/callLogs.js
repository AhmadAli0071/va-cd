const express = require("express");
const router = express.Router();
const CallLog = require("../../models/CallLog");
const tenantAuth = require("../../middleware/tenantAuth");
const { paginate } = require("../../utils/helpers");

router.use(tenantAuth);

router.get("/", async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const filter = { tenantId: req.tenantId };
    if (status) filter.status = status;

    const { skip, limit: lmt, page: pg } = paginate(page, limit);
    const [callLogs, total] = await Promise.all([
      CallLog.find(filter).sort("-createdAt").skip(skip).limit(lmt).populate("appointmentId", "customerName purpose date time status").lean(),
      CallLog.countDocuments(filter),
    ]);

    res.json({ callLogs, total, page: pg, limit: lmt, totalPages: Math.ceil(total / lmt) });
  } catch (err) {
    res.status(500).json({ error: "Failed." });
  }
});

router.get("/:callSid", async (req, res) => {
  try {
    const log = await CallLog.findOne({ callSid: req.params.callSid, tenantId: req.tenantId }).populate("appointmentId", "customerName purpose date time status").lean();
    if (!log) return res.status(404).json({ error: "Not found." });
    res.json(log);
  } catch (err) {
    res.status(500).json({ error: "Failed." });
  }
});

module.exports = router;
