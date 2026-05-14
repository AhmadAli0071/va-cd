const express = require("express");
const router = express.Router();
const jwt = require("jsonwebtoken");
const User = require("../../models/User");
const Tenant = require("../../models/Tenant");
const SubscriptionPlan = require("../../models/SubscriptionPlan");
const Subscription = require("../../models/Subscription");

/**
 * POST /api/auth/register — Tenant self-registration
 * Creates a new tenant + owner user
 */
router.post("/register", async (req, res) => {
  try {
    const { email, password, name, companyName } = req.body;
    if (!email || !password || !name || !companyName) {
      return res.status(400).json({ error: "Email, password, name, and company name are required." });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters." });
    }

    const existingTenant = await Tenant.findOne({ ownerEmail: email.toLowerCase() });
    if (existingTenant) return res.status(409).json({ error: "A business with this email already exists." });

    const tenant = await Tenant.create({
      companyName,
      ownerName: name,
      ownerEmail: email.toLowerCase(),
      plan: "free",
    });

    const owner = await User.create({
      tenantId: tenant._id,
      email: email.toLowerCase(),
      password,
      name,
      role: "owner",
    });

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

    const token = jwt.sign(
      { userId: owner._id, tenantId: tenant._id },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    const refreshToken = jwt.sign(
      { userId: owner._id, tenantId: tenant._id, type: "refresh" },
      process.env.JWT_SECRET,
      { expiresIn: "30d" }
    );

    res.status(201).json({
      token,
      refreshToken,
      user: { id: owner._id, name: owner.name, email: owner.email, role: owner.role, tenantId: tenant._id },
    });
  } catch (err) {
    console.error("Register error:", err);
    res.status(500).json({ error: err.message || "Registration failed." });
  }
});

/**
 * POST /api/auth/login — Tenant user login
 * Returns JWT with tenantId embedded
 */
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ error: "Email and password required." });

    const user = await User.findOne({ email: email.toLowerCase(), isActive: true });
    if (!user) return res.status(401).json({ error: "Invalid credentials." });

    const match = await user.comparePassword(password);
    if (!match) return res.status(401).json({ error: "Invalid credentials." });

    const token = jwt.sign(
      { userId: user._id, tenantId: user.tenantId },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    const refreshToken = jwt.sign(
      { userId: user._id, tenantId: user.tenantId, type: "refresh" },
      process.env.JWT_SECRET,
      { expiresIn: "30d" }
    );

    res.json({
      token,
      refreshToken,
      user: { id: user._id, name: user.name, email: user.email, role: user.role, tenantId: user.tenantId },
    });
  } catch (err) {
    res.status(500).json({ error: "Login failed." });
  }
});

/**
 * GET /api/auth/me — Get current user profile from JWT
 */
router.get("/me", async (req, res) => {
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

    if (!user) return res.status(401).json({ error: "Invalid or inactive account." });

    res.json({
      user: { id: user._id, name: user.name, email: user.email, role: user.role, tenantId: user.tenantId },
    });
  } catch (err) {
    if (err.name === "TokenExpiredError") return res.status(401).json({ error: "Token expired." });
    res.status(401).json({ error: "Invalid token." });
  }
});

/**
 * POST /api/auth/refresh — Refresh expired access token
 */
router.post("/refresh", async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ error: "Refresh token required." });

    const decoded = jwt.verify(refreshToken, process.env.JWT_SECRET);
    if (decoded.type !== "refresh") return res.status(401).json({ error: "Invalid refresh token." });

    const user = await User.findOne({
      _id: decoded.userId,
      tenantId: decoded.tenantId,
      isActive: true,
    }).select("-password");

    if (!user) return res.status(401).json({ error: "Invalid or inactive account." });

    const newToken = jwt.sign(
      { userId: user._id, tenantId: user.tenantId },
      process.env.JWT_SECRET,
      { expiresIn: "1h" }
    );

    const newRefreshToken = jwt.sign(
      { userId: user._id, tenantId: user.tenantId, type: "refresh" },
      process.env.JWT_SECRET,
      { expiresIn: "30d" }
    );

    res.json({ token: newToken, refreshToken: newRefreshToken });
  } catch (err) {
    if (err.name === "TokenExpiredError") return res.status(401).json({ error: "Refresh token expired. Please login again." });
    res.status(401).json({ error: "Invalid refresh token." });
  }
});

/**
 * POST /api/auth/forgot-password — Send reset email
 */
router.post("/forgot-password", async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: "Email required." });

    const user = await User.findOne({ email: email.toLowerCase(), isActive: true });
    if (!user) return res.json({ message: "If account exists, reset email sent." });

    const resetToken = require("crypto").randomBytes(32).toString("hex");
    user.resetPasswordToken = resetToken;
    user.resetPasswordExpires = Date.now() + 3600000; // 1 hour
    await user.save();

    const host = process.env.PUBLIC_HOST || "va.crossdigi.com";
    const resetUrl = `https://${host}/reset-password?token=${resetToken}&email=${encodeURIComponent(user.email)}`;

    const { Resend } = require("resend");
    const resend = new Resend(process.env.RESEND_API_KEY);

    // Resend free tier only sends to verified email
    const sendTo = process.env.OWNER_EMAIL || user.email;

    await resend.emails.send({
      from: "Appointment Agent <onboarding@resend.dev>",
      to: [sendTo],
      subject: `Password Reset - ${user.email}`,
      html: `<!DOCTYPE html>
<html><body style="font-family:Arial;padding:20px;background:#f9fafb">
<div style="max-width:480px;margin:0 auto;background:#fff;border-radius:12px;padding:32px;box-shadow:0 4px 6px rgba(0,0,0,0.05)">
<h2 style="color:#7C3AED;margin-bottom:8px">Password Reset</h2>
<p style="color:#374151;font-size:15px">Password reset requested for <b>${user.email}</b>.</p>
<a href="${resetUrl}" style="display:inline-block;padding:14px 32px;background:#7C3AED;color:#fff;border-radius:10px;text-decoration:none;font-weight:700;margin:16px 0">Reset Password</a>
<p style="color:#6b7280;font-size:12px">This link expires in 1 hour.</p>
</div></body></html>`,
    });

    res.json({ message: "Reset email sent. Check your inbox." });
  } catch (err) {
    console.error("Forgot password error:", err);
    res.status(500).json({ error: "Failed to send reset email." });
  }
});

/**
 * POST /api/auth/reset-password — Reset password with token
 */
router.post("/reset-password", async (req, res) => {
  try {
    const { email, token, newPassword } = req.body;
    if (!email || !token || !newPassword) return res.status(400).json({ error: "Email, token, and new password required." });
    if (newPassword.length < 6) return res.status(400).json({ error: "Password must be at least 6 characters." });

    const user = await User.findOne({
      email: email.toLowerCase(),
      resetPasswordToken: token,
      resetPasswordExpires: { $gt: Date.now() },
    });

    if (!user) return res.status(400).json({ error: "Invalid or expired reset token." });

    user.password = newPassword;
    user.resetPasswordToken = null;
    user.resetPasswordExpires = null;
    await user.save();

    res.json({ message: "Password reset successful. You can now login." });
  } catch (err) {
    res.status(500).json({ error: "Failed to reset password." });
  }
});

module.exports = router;
