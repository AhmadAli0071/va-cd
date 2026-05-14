const express = require("express");
const router = express.Router();
const OpenAI = require("openai");
const CallLog = require("../models/CallLog");
const Appointment = require("../models/Appointment");
const { resolveTenant } = require("../services/tenantResolver");
const { generateTwiML, generateFinalTwiML, generateHangupTwiML, generateRetryTwiML, generateForwardTwiML } = require("../services/twilioService");
const { extractName, extractPurpose, extractDate, extractTime } = require("../services/openaiService");
const { sendAppointmentEmail } = require("../services/emailService");
const { transcribeGoogle } = require("../services/googleSttService");
const { readOrchestration } = require("../services/orchestratorService");
const { getActiveProvider, getActiveModel } = require("../services/providerConfig");
const { cleanSpeechResult, formatDateReadable, formatTimeReadable, buildTranscript } = require("../utils/helpers");

router.use(resolveTenant);

function timeToMinutes(t) { const [h, m] = t.split(":").map(Number); return h * 60 + m; }
function minutesToTime(m) { return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; }
function isSlotAvailable(time, dur, apps) {
  const s = timeToMinutes(time), e = s + dur;
  return !apps.some(a => { const as = timeToMinutes(a.time), ae = as + (a.duration || dur); return s < ae && e > as; });
}
function generateSlots(hours, dur, apps, limit = 4) {
  const slots = [];
  for (let m = timeToMinutes(hours.start); m + dur <= timeToMinutes(hours.end); m += dur) {
    const t = minutesToTime(m); if (isSlotAvailable(t, dur, apps)) { slots.push(t); if (slots.length >= limit) break; }
  }
  return slots;
}

// ---------- LLM Helper ----------
function getLLM() {
  const p = getActiveProvider();
  return new OpenAI({ apiKey: p.apiKey || "sk-placeholder", baseURL: p.baseURL });
}

async function askLLM(tenantId, speech) {
  const orch = readOrchestration(tenantId);
  if (!orch) return null;
  const ctx = [], b = orch.business || {};
  if (b.name) ctx.push(`Business: ${b.name}`);
  if (b.owner) ctx.push(`Owner: ${b.owner}`);
  if (b.email) ctx.push(`Email: ${b.email}`);
  if (b.contact) ctx.push(`Phone: ${b.contact}`);
  if (b.type) ctx.push(`Category: ${b.type}`);
  if (b.hours) ctx.push(`Hours: ${b.hours}`);
  if (b.location) ctx.push(`Location: ${b.location}`);
  if (orch.services?.length) ctx.push(`Services: ${orch.services.join(", ")}`);
  if (orch.keywords?.length) ctx.push(`Keywords: ${orch.keywords.join(", ")}`);
  if (orch.faqs?.length) ctx.push(`FAQs: ` + orch.faqs.map(f => `Q:${f.question}|A:${f.answer}`).join("; "));
  const context = ctx.join("\n");
  if (!context) return null;
  try {
    const resp = await getLLM().chat.completions.create({
      model: getActiveModel(),
      messages: [{
        role: "system",
        content: `You are Alina, a virtual assistant for this business. Answer ONLY from the context below. Keep answers SHORT (1-2 sentences). If unclear, ask to rephrase. If the answer is not in the context, say: "I don't have that specific information. Let me schedule an appointment with the owner."

BUSINESS CONTEXT:
${context}`
      }, { role: "user", content: speech }],
      temperature: 0.3, max_tokens: 200
    });
    return resp.choices[0].message.content?.trim() || null;
  } catch (e) { console.error("LLM error:", e.message); return null; }
}

// ---------- POST /api/voice ----------
router.post("/", async (req, res) => {
  try {
    const { CallSid, From, To } = req.body;
    if (!CallSid) return res.type("text/xml").send(generateRetryTwiML("name"));

    const tenant = req.tenant;
    const tenantId = tenant?._id?.toString() || null;

    // Forwarding OFF → dial owner
    if (tenant && tenant.forwardingEnabled === false && tenant.ownerPhoneNumber) {
      return res.type("text/xml").send(generateForwardTwiML(tenant.ownerPhoneNumber));
    }
    if (!tenant) return res.type("text/xml").send(generateHangupTwiML("Sorry, this number is not configured."));

    if (tenantId) {
      await CallLog.findOneAndUpdate({ callSid: CallSid },
        { callSid: CallSid, tenantId, fromNumber: From || "Unknown", toNumber: To || "Unknown", status: "in-progress" },
        { upsert: true, new: true });
    }

    const settings = tenant.settings || {};
    res.type("text/xml").send(generateTwiML("greeting", { businessName: tenant.companyName, welcomeMessage: settings.welcomeMessage }));
  } catch (e) { console.error("Voice error:", e.message); res.type("text/xml").send(generateRetryTwiML("name")); }
});

// ---------- POST /api/voice/gather ----------
router.post("/gather", async (req, res) => {
  try {
    const { CallSid, SpeechResult } = req.body;
    const step = req.query.step || "faq_check";
    if (!CallSid) return res.type("text/xml").send(generateRetryTwiML("name"));

    const callLog = await CallLog.findOne({ callSid: CallSid });
    if (!callLog) return res.type("text/xml").send(generateRetryTwiML("name"));

    let speech = cleanSpeechResult(SpeechResult);

    // Google STT fallback
    if (!speech && req.body.RecordingUrl) {
      try {
        const g = await transcribeGoogle(req.body.RecordingUrl);
        if (g?.text) speech = g.text;
      } catch (e) {}
    }

    const tenant = req.tenant;
    const tenantId = tenant?._id?.toString();
    const companyName = tenant?.companyName || "Our Business";
    const settings = tenant?.settings || {};

    callLog.retryCount = (callLog.retryCount || 0);

    if (!speech) {
      callLog.retryCount++;
      if (callLog.retryCount >= 5) {
        callLog.status = "completed";
        await callLog.save();
        return res.type("text/xml").send(generateHangupTwiML("We're having trouble hearing you. Please try again later."));
      }
      return res.type("text/xml").send(generateRetryTwiML(step));
    }
    callLog.retryCount = 0;
    callLog.conversation = callLog.conversation || [];
    callLog.conversation.push({ speaker: "customer", message: speech });

    // Step routing
    if (step === "faq_check") {
      // Booking intent → go to name
      if (/book|appointment|schedule/i.test(speech) && /want|need|would like|can you|please|yes/i.test(speech)) {
        callLog.conversation.push({ speaker: "ai", message: "Great! Let me book that for you. May I have your full name?" });
        await callLog.save();
        return res.type("text/xml").send(generateTwiML("name", { businessName: companyName }));
      }

      const aiAnswer = await askLLM(tenantId, speech);
      if (aiAnswer) {
        const noAnswer = /don('|')t have|not sure|cannot answer/i.test(aiAnswer);
        if (noAnswer) {
          callLog.conversation.push({ speaker: "ai", message: "I don't have that specific information. Let me schedule an appointment with the owner. May I have your name?" });
          await callLog.save();
          return res.type("text/xml").send(generateTwiML("name", { businessName: companyName }));
        }
        callLog.conversation.push({ speaker: "ai", message: aiAnswer });
        callLog.conversation.push({ speaker: "ai", message: "Is there anything else I can help you with?" });
        await callLog.save();
        return res.type("text/xml").send(generateTwiML("faq_check", { message: `${aiAnswer} Is there anything else I can help you with?`, nextStep: "faq_check" }));
      }
      callLog.conversation.push({ speaker: "ai", message: "I'd love to help. Let me schedule a callback. May I have your name?" });
      await callLog.save();
      return res.type("text/xml").send(generateTwiML("name", { businessName: companyName }));
    }

    if (step === "name") {
      const r = await extractName(speech, callLog.conversation);
      let name = r.name || (speech.split(/\s+/).length <= 3 ? speech.replace(/[^a-zA-Z.\-'\s]/g, "").trim() : null);
      if (!name) { callLog.conversation.push({ speaker: "ai", message: "I didn't catch that. Could you say your name again?" }); await callLog.save(); return res.type("text/xml").send(generateRetryTwiML("name")); }
      callLog.interimData = callLog.interimData || new Map();
      callLog.interimData.set("customerName", name);
      callLog.conversation.push({ speaker: "ai", message: `${name}, what is the purpose of your appointment?` });
      await callLog.save();
      return res.type("text/xml").send(generateTwiML("purpose"));
    }

    if (step === "purpose") {
      const r = await extractPurpose(speech, callLog.conversation);
      if (!r.purpose) { callLog.conversation.push({ speaker: "ai", message: "I didn't get that. What service do you need?" }); await callLog.save(); return res.type("text/xml").send(generateRetryTwiML("purpose")); }
      callLog.interimData.set("purpose", r.purpose);
      callLog.conversation.push({ speaker: "ai", message: "Got it. What date?" });
      await callLog.save();
      return res.type("text/xml").send(generateTwiML("date"));
    }

    if (step === "date") {
      const r = await extractDate(speech, settings?.timezone, callLog.conversation);
      if (!r.date) { callLog.conversation.push({ speaker: "ai", message: "I couldn't understand the date. Try again." }); await callLog.save(); return res.type("text/xml").send(generateRetryTwiML("date")); }
      callLog.interimData.set("date", r.date);
      callLog.conversation.push({ speaker: "ai", message: `${formatDateReadable(r.date)}. What time?` });
      await callLog.save();
      return res.type("text/xml").send(generateTwiML("time"));
    }

    if (step === "time") {
      const r = await extractTime(speech, callLog.conversation);
      if (!r.time) { callLog.conversation.push({ speaker: "ai", message: "I didn't catch the time. Please repeat." }); await callLog.save(); return res.type("text/xml").send(generateRetryTwiML("time")); }
      const hours = settings?.businessHours || { start: "09:00", end: "17:00" };
      const rm = timeToMinutes(r.time), sm = timeToMinutes(hours.start), em = timeToMinutes(hours.end);
      const within = sm <= em ? (rm >= sm && rm <= em) : (rm >= sm || rm <= em);
      if (!within) { callLog.conversation.push({ speaker: "ai", message: `We're open ${formatTimeReadable(hours.start)} to ${formatTimeReadable(hours.end)}. Please pick a time within those hours.` }); await callLog.save(); return res.type("text/xml").send(generateTwiML("time", { message: `We're open ${formatTimeReadable(hours.start)} to ${formatTimeReadable(hours.end)}.` })); }
      const dur = settings?.appointmentDuration || 30;
      const date = callLog.interimData.get("date");
      const dayApps = await Appointment.find({ tenantId: callLog.tenantId, date: { $gte: new Date(date + "T00:00:00.000Z"), $lte: new Date(date + "T23:59:59.999Z") }, status: { $in: ["confirmed", "pending"] } }).select("time").lean();
      if (!isSlotAvailable(r.time, dur, dayApps)) {
        const slots = generateSlots(hours, dur, dayApps);
        const msg = slots.length > 0 ? `That time is booked. Available: ${slots.map(formatTimeReadable).join(", ")}. Which works?` : "That time is booked and no other slots are free. Try a different date.";
        callLog.conversation.push({ speaker: "ai", message: msg }); await callLog.save(); return res.type("text/xml").send(generateTwiML("time", { message: msg }));
      }
      callLog.interimData.set("time", r.time);
      const nm = callLog.interimData.get("customerName"), pr = callLog.interimData.get("purpose");
      callLog.conversation.push({ speaker: "ai", message: `Confirming: ${nm}, ${pr} on ${formatDateReadable(date)} at ${r.time}. Correct?` });
      await callLog.save();
      return res.type("text/xml").send(generateTwiML("confirm", { purpose: pr, date: formatDateReadable(date), time: r.time }));
    }

    if (step === "confirm") {
      const lowered = speech.toLowerCase();
      const yes = /yes|yeah|correct|yep|sure|ok|confirm|good|right|fine/i.test(lowered);
      const no = /no|nope|not|wrong|incorrect|cancel|restart/i.test(lowered);
      if (yes && !no) {
        const nm = callLog.interimData.get("customerName"), pr = callLog.interimData.get("purpose");
        const dt = callLog.interimData.get("date"), tm = callLog.interimData.get("time");
        if (!nm || !pr || !dt || !tm) { callLog.conversation.push({ speaker: "ai", message: "Let's start over. What's your full name?" }); await callLog.save(); return res.type("text/xml").send(generateTwiML("name", { businessName: companyName })); }
        const appt = await Appointment.create({ tenantId: callLog.tenantId, customerName: nm, customerPhone: callLog.fromNumber, purpose: pr, date: new Date(dt), time: tm, status: "confirmed", callSid: callLog.callSid, transcript: buildTranscript(callLog.conversation) });
        callLog.appointmentBooked = true; callLog.appointmentId = appt._id; callLog.status = "completed";
        await callLog.save();
        if (settings.emailNotifications !== false && tenant?.ownerEmail) sendAppointmentEmail(appt, tenant).catch(() => {});
        return res.type("text/xml").send(generateFinalTwiML(`Excellent! Your appointment is confirmed for ${formatDateReadable(dt)} at ${tm}.`));
      }
      if (no) { callLog.interimData.clear(); callLog.conversation.push({ speaker: "ai", message: "No problem. Let's start over. What's your full name?" }); await callLog.save(); return res.type("text/xml").send(generateTwiML("name", { businessName: companyName, message: "No problem, let's start over. What's your full name?" })); }
      callLog.conversation.push({ speaker: "ai", message: "Please say yes or no." }); await callLog.save();
      return res.type("text/xml").send(generateRetryTwiML("confirm"));
    }

    return res.type("text/xml").send(generateRetryTwiML("faq_check"));
  } catch (e) { console.error("Gather error:", e.message); res.type("text/xml").send(generateRetryTwiML(req.query.step || "faq_check")); }
});

router.post("/status", async (req, res) => {
  try { await CallLog.findOneAndUpdate({ callSid: req.body.CallSid }, { status: req.body.CallStatus, duration: parseInt(req.body.CallDuration) || 0 }); } catch (e) {}
  res.sendStatus(200);
});

module.exports = router;
