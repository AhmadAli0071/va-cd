const express = require("express");
const router = express.Router();
const AdminSettings = require("../../models/AdminSettings");
const { adminAuth, superAdminOnly } = require("../../middleware/adminAuth");

router.use(adminAuth);

router.get("/", async (req, res) => {
  try {
    const settings = await AdminSettings.getAll();
    const result = {};
    settings.forEach(s => { result[s.key] = s.value; });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: "Failed." });
  }
});

router.put("/", superAdminOnly, async (req, res) => {
  try {
    await AdminSettings.setMultiple(req.body);
    const settings = await AdminSettings.getAll();
    const result = {};
    settings.forEach(s => { result[s.key] = s.value; });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: "Failed." });
  }
});

module.exports = router;
