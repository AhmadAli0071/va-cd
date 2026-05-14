const WebSocket = require("ws");
const { readOrchestration } = require("./orchestratorService");
const Appointment = require("../models/Appointment");
const CallLog = require("../models/CallLog");
const Tenant = require("../models/Tenant");
const { sendAppointmentEmail } = require("./emailService");

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || process.env.GOOGLE_STT_KEY || "";
const GEMINI_WS_URL = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContent?key=${GEMINI_API_KEY}`;

function buildSystemPrompt(orch) {
  const parts = [];
  const b = orch?.business || {};
  if (b.name) parts.push(`Business: ${b.name}`);
  if (b.owner) parts.push(`Owner: ${b.owner}`);
  if (b.email) parts.push(`Email: ${b.email}`);
  if (b.contact) parts.push(`Phone: ${b.contact}`);
  if (b.type) parts.push(`Category: ${b.type}`);
  if (b.description) parts.push(`About: ${b.description}`);
  if (b.hours) parts.push(`Hours: ${b.hours}`);
  if (b.location) parts.push(`Location: ${b.location}`);
  if (b.whatWeOffer) parts.push(`Offer: ${b.whatWeOffer}`);
  if (orch.services?.length) parts.push(`Services: ${orch.services.join(", ")}`);
  if (orch.keywords?.length) parts.push(`Keywords: ${orch.keywords.join(", ")}`);
  if (orch.faqs?.length) {
    const faqs = orch.faqs.map(f => `Q: ${f.question} | A: ${f.answer}`).join("; ");
    parts.push(`FAQs: ${faqs}`);
  }

  return `You are Alina, a friendly virtual assistant for this business. Use ONLY the information below to answer. Never guess or make up answers. Keep responses short (1-2 sentences). If the answer is not in the context, say: "I don't have that specific information. Let me schedule an appointment with the owner." Always ask for clarification if the customer's speech is unclear. If the customer wants to book, collect their name, phone, purpose, date, and time, then confirm.

=== BUSINESS CONTEXT ===
${parts.join("\n")}

When you have confirmed all booking details (name, phone, purpose, date, time), say: "Great! Your appointment is confirmed. Thank you for calling. Goodbye!"`;
}

async function handleGeminiLive(twilioWs, { _id: tenantId, callSid }) {
  if (!GEMINI_API_KEY) {
    console.error("[GeminiLive] No API key");
    twilioWs.close();
    return;
  }

  // Load tenant data from DB
  let tenant = null;
  if (tenantId && tenantId !== "unknown") {
    tenant = await Tenant.findById(tenantId).select("companyName ownerEmail twilioPhoneNumber ownerPhoneNumber forwardingEnabled").lean();
  }

  const companyName = tenant?.companyName || "Our Business";

  console.log(`[GeminiLive] Starting for ${companyName} (call: ${callSid.slice(-8)})`);

  let geminiWs = null;
  let callLog = null;
  let appointmentData = {};
  let conversation = [];

  try {
    // Load orchestration data
    let orch = null;
    if (tenantId) orch = readOrchestration(tenantId);

    // Find/create call log
    if (tenantId && tenantId !== "unknown") {
      callLog = await CallLog.findOne({ callSid }).exec();
      if (!callLog) {
        callLog = await CallLog.create({
          tenantId,
          callSid,
          fromNumber: "Unknown",
          toNumber: tenant?.twilioPhoneNumber || "",
          status: "in-progress",
        });
      }
    }

    // Connect to Gemini Live
    geminiWs = new WebSocket(GEMINI_WS_URL);

    geminiWs.on("open", () => {
      console.log(`[GeminiLive] Connected for ${companyName}`);

      // Setup message
      geminiWs.send(JSON.stringify({
        setup: {
          model: "gemini-2.5-flash-native-audio-latest",
          generationConfig: {
            responseModalities: ["AUDIO"],
            temperature: 0.7,
            speechConfig: {
              voiceConfig: { prebuiltVoiceConfig: { voiceName: "Puck" } }
            }
          },
          systemInstruction: {
            parts: [{ text: buildSystemPrompt(orch) }]
          },
        }
      }));
    });

    geminiWs.on("message", async (data) => {
      try {
        const msg = JSON.parse(data.toString());

        // Handle setup complete
        if (msg.setupComplete) {
          console.log(`[GeminiLive] Setup complete for ${companyName}`);
          return;
        }

        // Extract text transcription for call log
        if (msg.serverContent?.modelTurn?.parts) {
          const parts = msg.serverContent.modelTurn.parts;
          for (const part of parts) {
            if (part.text) {
              conversation.push({ speaker: "ai", message: part.text });
            }
          }
        }

        // Extract user transcription
        if (msg.userTranscription?.alternatives?.length) {
          const text = msg.userTranscription.alternatives[0].transcript || "";
          conversation.push({ speaker: "customer", message: text });
          console.log(`[GeminiLive] Customer: "${text}"`);
        }

        // Check for booking intent in AI response
        if (msg.serverContent?.modelTurn?.parts) {
          const fullText = msg.serverContent.modelTurn.parts.map(p => p.text || "").join(" ");
          const isConfirmed = /confirmed|booked|appointment is set|goodbye/i.test(fullText);
          if (isConfirmed && appointmentData.name) {
            // Save appointment
            try {
              const appt = await Appointment.create({
                tenantId,
                customerName: appointmentData.name,
                customerPhone: appointmentData.phone || "Unknown",
                purpose: appointmentData.purpose || "General",
                date: new Date(appointmentData.date || Date.now()),
                time: appointmentData.time || "00:00",
                status: "confirmed",
                callSid,
                transcript: conversation.map(c => `${c.speaker}: ${c.message}`).join("\n"),
              });

              if (callLog) {
                callLog.appointmentBooked = true;
                callLog.appointmentId = appt._id;
                callLog.status = "completed";
                callLog.conversation = conversation;
                await callLog.save();
              }

              // Send email
              if (tenant?.ownerEmail) {
                sendAppointmentEmail(appt, tenant).catch(e => console.error("Email fail:", e.message));
              }

              console.log(`[GeminiLive] Appointment booked: ${appointmentData.name}`);
            } catch (e) {
              console.error("[GeminiLive] Appointment save error:", e.message);
            }
          }

          // Try to extract booking data from conversation
          tryExtractBookingData(fullText, appointmentData);
        }

        // Relay Gemini audio to Twilio
        if (msg.serverContent?.modelTurn?.parts) {
          for (const part of msg.serverContent.modelTurn.parts) {
            if (part.inlineData?.data) {
              // Gemini sends PCM 24kHz, Twilio needs PCM 8kHz mu-law
              // Audio format conversion would go here
              // For now, just acknowledge
            }
          }
        }

        // Save call log periodically
        if (callLog && conversation.length > 0 && conversation.length % 4 === 0) {
          callLog.conversation = conversation;
          await callLog.save().catch(() => {});
        }
      } catch (e) {
        console.error("[GeminiLive] Message error:", e.message);
      }
    });

    geminiWs.on("error", (err) => {
      console.error(`[GeminiLive] WS error for ${companyName}:`, err.message);
    });

    geminiWs.on("close", async (code, reason) => {
      console.log(`[GeminiLive] Closed for ${companyName} — code: ${code} reason: ${reason?.toString()?.slice(0, 100)}`);
      if (callLog) {
        callLog.conversation = conversation;
        if (!callLog.status || callLog.status === "in-progress") {
          callLog.status = "completed";
        }
        await callLog.save().catch(() => {});
      }
      try { twilioWs.close(); } catch (e) {}
    });

    // Relay Twilio media → Gemini
    twilioWs.on("message", (data) => {
      if (!geminiWs || geminiWs.readyState !== WebSocket.OPEN) return;
      try {
        const msg = JSON.parse(data.toString());
        if (msg.event === "media" && msg.media?.payload) {
          const payload = msg.media.payload;
          geminiWs.send(JSON.stringify({
            realtimeInput: {
              mediaChunks: [{
                mimeType: "audio/pcm;rate=8000",
                data: payload
              }]
            }
          }));
        }
      } catch (e) {}
    });

    twilioWs.on("close", () => {
      try { geminiWs?.close(); } catch (e) {}
    });

    twilioWs.on("error", () => {
      try { geminiWs?.close(); } catch (e) {}
    });

  } catch (e) {
    console.error(`[GeminiLive] Fatal error for ${companyName}:`, e.message);
    try { geminiWs?.close(); } catch (e) {}
    try { twilioWs.close(); } catch (e) {}
  }
}

function tryExtractBookingData(text, data) {
  const nameMatch = text.match(/(?:name is|I'm|I am|this is) (\w+)/i);
  const phoneMatch = text.match(/(?:phone|number|reach).*?(\+?[\d\s\-()]{7,15})/i);
  const purposeMatch = text.match(/(?:purpose|for|need|want|about) (.+?)(?:\.|$|,|\n)/i);
  const dateMatch = text.match(/(?:date|on) (\d{4}-\d{2}-\d{2}|\w+ \d{1,2}(?:st|nd|rd|th)?)/i);
  const timeMatch = text.match(/(?:time|at) (\d{1,2}[:.]?\d{0,2}\s*(?:am|pm)?)/i);

  if (nameMatch) data.name = nameMatch[1];
  if (phoneMatch) data.phone = phoneMatch[1];
  if (purposeMatch) data.purpose = purposeMatch[1].trim();
  if (dateMatch) data.date = dateMatch[1];
  if (timeMatch) data.time = timeMatch[1];
}

module.exports = { handleGeminiLive };
