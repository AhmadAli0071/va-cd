require("dotenv").config();
const express = require("express");
const http = require("http");
const { WebSocketServer } = require("ws");
const url = require("url");
const path = require("path");
const mongoose = require("mongoose");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const rateLimit = require("express-rate-limit");
const { handleTwilioStream } = require("./services/deepgramService");
const { regenerateAll } = require("./services/orchestratorService");
const { loadConfig } = require("./services/providerConfig");

// Import routes
const voiceRoutes = require("./routes/voice");
const tenantAuthRoutes = require("./routes/tenant/auth");
const appointmentRoutes = require("./routes/tenant/appointments");
const callLogRoutes = require("./routes/tenant/callLogs");
const settingRoutes = require("./routes/tenant/settings");
const adminAuthRoutes = require("./routes/admin/auth");
const adminTenantRoutes = require("./routes/admin/tenants");
const adminTwilioRoutes = require("./routes/admin/twilioNumbers");
const adminSubscriptionRoutes = require("./routes/admin/subscriptions");
const adminAnalyticsRoutes = require("./routes/admin/analytics");
const adminFaqRoutes = require("./routes/admin/faqs");
const adminTemplateRoutes = require("./routes/admin/templates");
const adminApiSettingsRoutes = require("./routes/admin/apisettings");
const vapiRoutes = require("./routes/vapi");

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 3000;

// ------------- Middleware -------------
app.use(helmet());
app.use(cors({ origin: "*", methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"], allowedHeaders: ["Content-Type", "Authorization"] }));
app.use(morgan("dev"));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve generated TTS audio files
app.use("/audio", express.static(path.join(__dirname, "audio")));

// Global rate limiter: 200 requests per 15 minutes per IP
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests, please try again later." },
});
app.use(globalLimiter);

// Stricter rate limiter for auth routes: 20 requests per 15 minutes per IP
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many auth attempts, please try again later." },
});

// ------------- Public Routes -------------
app.use("/api/voice", voiceRoutes); // Twilio webhook — no auth needed

// ------------- Tenant Routes -------------
app.use("/api/auth", authLimiter, tenantAuthRoutes); // Login + Register

// ------------- Protected Tenant Routes -------------
app.use("/api/appointments", appointmentRoutes);
app.use("/api/call-logs", callLogRoutes);
app.use("/api/settings", settingRoutes);

// ------------- Admin Routes -------------
app.use("/api/admin/auth", authLimiter, adminAuthRoutes);
app.use("/api/admin/tenants", adminTenantRoutes);
app.use("/api/admin/twilio-numbers", adminTwilioRoutes);
app.use("/api/admin/subscriptions", adminSubscriptionRoutes);
app.use("/api/admin/analytics", adminAnalyticsRoutes);
app.use("/api/admin/faqs", adminFaqRoutes);
app.use("/api/admin/templates", adminTemplateRoutes);
app.use("/api/admin/apisettings", adminApiSettingsRoutes);

// Vapi AI webhook
app.use("/api/vapi", vapiRoutes);

// ------------- Health & Admin Panel -------------
app.get("/", (req, res) => {
  res.json({
    name: "AI Appointment Scheduling Agent (SaaS)",
    version: "2.0.0",
    status: "running",
    timestamp: new Date().toISOString(),
  });
});

// 404
app.use((req, res) => { res.status(404).json({ error: "Route not found." }); });

// Error handler
app.use((err, req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: err.message || "Internal server error." });
});

// ------------- WebSocket: Twilio Media Streams → Deepgram (backup) -------------
const wss = new WebSocketServer({ server });

wss.on("connection", (ws, req) => {
  const query = url.parse(req.url, true).query;
  const callSid = query.callSid || "unknown";
  console.log(`[WebSocket] Twilio stream: ${callSid}`);
  // Deepgram optional - Google STT is primary now
});

wss.on("error", (err) => {
  console.error("[WebSocket] Server error:", err.message);
});

// ------------- Start -------------
async function start() {
  if (!process.env.MONGODB_URI) {
    console.error("MONGODB_URI required in .env");
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGODB_URI);
  console.log("Connected to MongoDB");

  // Seed default data
  await seedDefaults();

  // Generate orchestration files for all tenants
  regenerateAll().catch(err => console.error("Orchestration init error:", err));

  // Load provider config (API keys from DB)
  loadConfig().catch(err => console.error("Provider config init error:", err));

  server.listen(PORT, () => {
    console.log(`Server running on port ${PORT} (HTTP + WebSocket)`);
    console.log(`Voice webhook: POST /api/voice`);
    console.log(`Admin API: /api/admin/*`);
    console.log(`Deepgram STT: ${process.env.DEEPGRAM_API_KEY ? "ENABLED" : "DISABLED (no API key)"}`);
  });

  // Start reminder checker
  startReminderSystem();
}

/**
 * Auto-create super admin & subscription plans on first run
 */
async function seedDefaults() {
  const Admin = require("./models/Admin");
  const SubscriptionPlan = require("./models/SubscriptionPlan");
  const AdminSettings = require("./models/AdminSettings");

  // Super admin
  const adminEmail = process.env.ADMIN_SEED_EMAIL || "admin@yourapp.com";
  const adminPassword = process.env.ADMIN_SEED_PASSWORD || "admin123change";

  const existingAdmin = await Admin.findOne({ email: adminEmail });
  if (!existingAdmin) {
    await Admin.create({
      email: adminEmail,
      password: adminPassword,
      name: "Super Admin",
      role: "super_admin",
    });
    console.log(`Default admin created: ${adminEmail}`);
  }

  // Subscription plans
  const existingPlans = await SubscriptionPlan.countDocuments();
  if (existingPlans === 0) {
    await SubscriptionPlan.insertMany([
      {
        name: "Free",
        code: "free",
        priceMonthly: 0,
        priceYearly: 0,
        features: { maxAppointments: 50, maxCallMinutes: 200, customGreeting: false, analytics: false, emailNotifications: true, prioritySupport: false, whiteLabel: false },
        sortOrder: 1,
      },
      {
        name: "Pro",
        code: "pro",
        priceMonthly: 29,
        priceYearly: 290,
        features: { maxAppointments: 500, maxCallMinutes: 2000, customGreeting: true, analytics: true, emailNotifications: true, prioritySupport: true, whiteLabel: false },
        sortOrder: 2,
      },
      {
        name: "Enterprise",
        code: "enterprise",
        priceMonthly: 99,
        priceYearly: 990,
        features: { maxAppointments: 9999, maxCallMinutes: 10000, customGreeting: true, analytics: true, emailNotifications: true, prioritySupport: true, whiteLabel: true },
        sortOrder: 3,
      },
    ]);
    console.log("Default subscription plans seeded.");
  }

  // Seed admin settings
  await AdminSettings.seedDefaults();
  console.log("Admin settings seeded.");
}

/**
 * 30-min email reminder system
 */
function startReminderSystem() {
  const Appointment = require("./models/Appointment");
  const Tenant = require("./models/Tenant");
  const { sendAppointmentEmail } = require("./services/emailService");

  // Run every 60 seconds
  setInterval(async () => {
    try {
      const now = new Date();

      // Find confirmed appointments starting within 30-31 minutes from now
      const appointments = await Appointment.find({
        status: "confirmed",
        date: {
          $gte: new Date(now.toISOString().split("T")[0]),
          $lte: new Date(now.toISOString().split("T")[0]),
        },
      });

      for (const appt of appointments) {
        const [h, m] = (appt.time || "00:00").split(":").map(Number);
        const apptTime = new Date(appt.date);
        apptTime.setHours(h, m, 0, 0);

        const diffMs = apptTime.getTime() - now.getTime();
        const diffMin = Math.floor(diffMs / 60000);

        // Notify at exactly 30 min before (within the 60s window)
        if (diffMin >= 29 && diffMin <= 31) {
          if (appt.reminderSent) continue;

          const tenant = await Tenant.findById(appt.tenantId);
          if (tenant?.ownerEmail) {
            sendAppointmentEmail(appt, tenant, true).catch(e =>
              console.error("Reminder email fail:", e.message)
            );

            appt.reminderSent = true;
            await appt.save();
            console.log(`Reminder sent for appointment: ${appt.customerName} at ${appt.time}`);
          }
        }
      }
    } catch (e) {
      console.error("Reminder check error:", e.message);
    }
  }, 60000);
}

start();
