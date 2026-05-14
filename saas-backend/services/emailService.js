const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 587,
  secure: false,
  auth: {
    user: process.env.EMAIL_USER || process.env.OWNER_EMAIL,
    pass: process.env.EMAIL_PASS,
  },
});

async function sendAppointmentEmail(appointment, tenant, isReminder = false) {
  const ownerEmail = tenant.ownerEmail;
  if (!ownerEmail) return { success: false, error: "No owner email" };

  const subject = isReminder
    ? `Reminder: ${appointment.customerName} in 30 minutes`
    : `New Appointment: ${appointment.customerName}`;
  const headerTitle = isReminder ? "Upcoming Appointment" : "New Appointment";
  const headerColor = isReminder ? "#F59E0B" : "#4F46E5";

  const html = "<!DOCTYPE html>\n<html><head><meta charset=\"utf-8\"><style>\nbody{font-family:Arial,sans-serif;line-height:1.6;color:#333}\n.container{max-width:600px;margin:0 auto;padding:20px}\n.header{background:" + headerColor + ";color:#fff;padding:20px;border-radius:8px 8px 0 0}\n.content{background:#f9fafb;padding:20px;border:1px solid #e5e7eb}\n.row{display:flex;padding:10px 0;border-bottom:1px solid #e5e7eb}\n.label{font-weight:700;width:100px;color:#4F46E5}\n.val{flex:1}.badge{display:inline-block;background:#10B981;color:#fff;padding:3px 10px;border-radius:12px;font-size:12px}\n.reminder{border:2px solid #F59E0B;border-radius:8px;padding:12px;margin:12px 0;background:#FFFBEB;text-align:center;font-weight:700;color:#92400E}\n</style></head><body><div class=\"container\">\n<div class=\"header\"><h2 style=\"margin:0\">" + headerTitle + "</h2><p style=\"margin:4px 0 0;opacity:0.85\">" + tenant.companyName + "</p></div>\n<div class=\"content\">\n" + (isReminder ? '<div class=\"reminder\">Appointment in 30 minutes!</div>\n' : '') + "<div class=\"row\"><div class=\"label\">Customer</div><div class=\"val\">" + appointment.customerName + "</div></div>\n<div class=\"row\"><div class=\"label\">Phone</div><div class=\"val\">" + appointment.customerPhone + "</div></div>\n<div class=\"row\"><div class=\"label\">Purpose</div><div class=\"val\">" + appointment.purpose + "</div></div>\n<div class=\"row\"><div class=\"label\">Date</div><div class=\"val\">" + new Date(appointment.date).toLocaleDateString("en-US",{weekday:"long",year:"numeric",month:"long",day:"numeric"}) + "</div></div>\n<div class=\"row\"><div class=\"label\">Time</div><div class=\"val\">" + appointment.time + "</div></div>\n<div class=\"row\"><div class=\"label\">Call SID</div><div class=\"val\">" + (appointment.callSid || "N/A") + "</div></div>\n<div class=\"row\"><div class=\"label\">Status</div><div class=\"val\"><span class=\"badge\">" + appointment.status + "</span></div></div>\n</div></div></body></html>";

  try {
    const info = await transporter.sendMail({
      from: `"${tenant.companyName}" <${process.env.EMAIL_USER || process.env.OWNER_EMAIL}>`,
      to: ownerEmail,
      subject,
      html,
    });
    console.log(`Email sent to ${ownerEmail} — ID: ${info.messageId}`);
    return { success: true, id: info.messageId };
  } catch (err) {
    console.error("Email send error:", err.message);
    return { success: false, error: err.message };
  }
}

module.exports = { sendAppointmentEmail };
