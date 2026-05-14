const jwt = require("jsonwebtoken");
const User = require("../models/User");

/**
 * Tenant user auth middleware
 * Verifies JWT and extracts userId + tenantId
 * All subsequent queries use req.tenantId for data isolation
 */
async function tenantAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Access denied." });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findOne({
      _id: decoded.userId,
      tenantId: decoded.tenantId,
      isActive: true,
    }).select("-password");

    if (!user) {
      return res.status(401).json({ error: "Invalid or inactive account." });
    }

    req.user = user;
    req.tenantId = user.tenantId.toString();
    req.userId = user._id.toString();
    next();
  } catch (err) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({ error: "Token expired." });
    }
    return res.status(401).json({ error: "Invalid token." });
  }
}

module.exports = tenantAuth;
