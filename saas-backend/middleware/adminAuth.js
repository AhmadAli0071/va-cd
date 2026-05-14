const jwt = require("jsonwebtoken");
const Admin = require("../models/Admin");

/**
 * Super Admin auth middleware
 * Only super_admin role can manage tenants, numbers, subscriptions
 */
async function adminAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Admin access denied." });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const admin = await Admin.findById(decoded.adminId).select("-password");
    if (!admin || !admin.isActive) {
      return res.status(401).json({ error: "Invalid admin account." });
    }

    req.admin = admin;
    req.adminId = admin._id.toString();
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid admin token." });
  }
}

/**
 * Optional: requires super_admin role specifically
 */
function superAdminOnly(req, res, next) {
  if (req.admin.role !== "super_admin") {
    return res.status(403).json({ error: "Super admin access required." });
  }
  next();
}

module.exports = { adminAuth, superAdminOnly };
