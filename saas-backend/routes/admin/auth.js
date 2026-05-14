const express = require("express");
const router = express.Router();
const jwt = require("jsonwebtoken");
const Admin = require("../../models/Admin");
const { adminAuth } = require("../../middleware/adminAuth");

/**
 * POST /api/admin/auth/login
 */
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: "Email and password required." });

    const admin = await Admin.findOne({ email: email.toLowerCase(), isActive: true });
    if (!admin) return res.status(401).json({ error: "Invalid credentials." });

    const match = await admin.comparePassword(password);
    if (!match) return res.status(401).json({ error: "Invalid credentials." });

    const token = jwt.sign({ adminId: admin._id }, process.env.JWT_SECRET, { expiresIn: "1h" });

    const refreshToken = jwt.sign(
      { adminId: admin._id, type: "admin_refresh" },
      process.env.JWT_SECRET,
      { expiresIn: "30d" }
    );

    res.json({
      token,
      refreshToken,
      admin: { id: admin._id, name: admin.name, email: admin.email, role: admin.role },
    });
  } catch (err) {
    res.status(500).json({ error: "Login failed." });
  }
});

/**
 * GET /api/admin/auth/me — Current admin profile
 */
router.get("/me", adminAuth, async (req, res) => {
  res.json({ admin: req.admin });
});

/**
 * POST /api/admin/auth/refresh — Refresh expired admin token
 */
router.post("/refresh", async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ error: "Refresh token required." });

    const decoded = jwt.verify(refreshToken, process.env.JWT_SECRET);
    if (decoded.type !== "admin_refresh") return res.status(401).json({ error: "Invalid refresh token." });

    const admin = await Admin.findById(decoded.adminId);
    if (!admin || !admin.isActive) return res.status(401).json({ error: "Invalid admin account." });

    const newToken = jwt.sign({ adminId: admin._id }, process.env.JWT_SECRET, { expiresIn: "1h" });

    const newRefreshToken = jwt.sign(
      { adminId: admin._id, type: "admin_refresh" },
      process.env.JWT_SECRET,
      { expiresIn: "30d" }
    );

    res.json({ token: newToken, refreshToken: newRefreshToken });
  } catch (err) {
    if (err.name === "TokenExpiredError") return res.status(401).json({ error: "Refresh token expired. Please login again." });
    res.status(401).json({ error: "Invalid refresh token." });
  }
});

module.exports = router;
