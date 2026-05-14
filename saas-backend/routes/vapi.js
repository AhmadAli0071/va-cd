const express = require("express");
const router = express.Router();
const Appointment = require("../models/Appointment");
const CallLog = require("../models/CallLog");
const { resolveTenantByPhone } = require("../services/tenantResolver");
const { sendAppointmentEmail } = require("../services/emailService");
const Tenant = require("../models/Tenant");

/**
 * POST /api/vapi/appointment — Vapi webhook when appointment booked
 */
router.post("/appointment", async (req, res) => {
  try {
    const { name, phone, purpose, date, time, toNumber, fromNumber } = req.body;

    if (!name || !phone || !purpose || !date || !time) {
      return res.status(400).json({ error: "Name, phone, purpose, date, and time required." });
    }

    // Resolve tenant from incoming phone number or accept direct tenantId
    let tenant = null;
    if (req.body.tenantId) {
      tenant = await Tenant.findById(req.body.tenantId).select("_id companyName ownerEmail twilioPhoneNumber settings").lean();
    } else {
      tenant = await resolveTenantByPhone(toNumber);
    }
    const tenantId = tenant?._id || null;
    const companyName = tenant?.companyName || "Unknown";

    const appointment = await Appointment.create({
      tenantId,
      customerName: name,
      customerPhone: phone,
      purpose,
      date: new Date(date),
      time,
      status: "confirmed",
      transcript: `Customer: ${purpose}\nDate: ${date}\nTime: ${time}\nStatus: Confirmed via Vapi AI`,
    });

    // Create call log
    if (tenantId) {
      await CallLog.create({
        tenantId,
        callSid: `VAPI-${Date.now()}`,
        fromNumber: fromNumber || phone,
        toNumber: toNumber || "",
        status: "completed",
        transcript: appointment.transcript,
        appointmentBooked: true,
        appointmentId: appointment._id,
      });
    }

    // Send email notification
    if (tenant?.ownerEmail) {
      sendAppointmentEmail(appointment, tenant).catch(e => console.error("Vapi email fail:", e.message));
    }

    console.log(`Vapi appointment: ${name} - ${purpose} on ${date} at ${time} for ${companyName}`);

    res.json({ success: true, appointmentId: appointment._id });
  } catch (err) {
    console.error("Vapi webhook error:", err);
    res.status(500).json({ error: "Failed to save appointment." });
  }
});

module.exports = router;
