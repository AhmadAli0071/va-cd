const OpenAI = require("openai");
const { matchIntent, matchName, matchPurpose, matchDate, matchTime } = require("./keywordMatcher");
const { getActiveProvider, getActiveModel } = require("./providerConfig");

let _groq = null;
function getGroq() {
  if (!_groq) {
    const provider = getActiveProvider();
    const apiKey = provider.apiKey || process.env.GROQ_API_KEY || "sk-placeholder";
    _groq = new OpenAI({ apiKey, baseURL: provider.baseURL });
  }
  return _groq;
}
function getModel() { return getActiveModel(); }

function parseJSONResponse(content) {
  if (!content) return {};
  const cleaned = content.trim();
  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return {};
  try {
    return JSON.parse(jsonMatch[0]);
  } catch {
    return {};
  }
}

function buildContext(conversationHistory, currentSpeech) {
  if (!conversationHistory || conversationHistory.length === 0) return currentSpeech;
  const recent = conversationHistory.slice(-4);
  const context = recent
    .filter(m => m.message && m.message.trim())
    .map(m => `${m.speaker === "customer" ? "Caller" : "Agent"}: ${m.message}`)
    .join("\n");
  return `Recent conversation:\n${context}\n\nCurrent caller speech: "${currentSpeech}"`;
}

// FAST path: try local match first, Groq AI only as fallback
async function extractName(speechResult, conversationHistory = []) {
  const local = matchName(speechResult);
  if (local) return local;
  const context = buildContext(conversationHistory, speechResult);
  const response = await getGroq().chat.completions.create({
    model: getModel(),
    messages: [
      { role: "system", content: 'You are a friendly receptionist assistant. Extract the person\'s name from their speech. Accept single names, multiple names, or phrases like \'my name is X\'. Use the conversation context if the caller is repeating or clarifying. Respond ONLY with valid JSON: {"name": "extracted name"} or {"error": "Could not understand"}' },
      { role: "user", content: context },
    ],
    temperature: 0.2,
    max_tokens: 100,
  });
  return parseJSONResponse(response.choices[0].message.content);
}

async function extractPurpose(speechResult, conversationHistory = []) {
  const local = matchPurpose(speechResult);
  if (local) return local;
  const context = buildContext(conversationHistory, speechResult);
  const response = await getGroq().chat.completions.create({
    model: getModel(),
    messages: [
      { role: "system", content: 'You are a friendly receptionist. Extract the appointment purpose/service needed. Keep it short (2-5 words). Respond ONLY with valid JSON: {"purpose": "extracted"} or {"error": "Could not understand"}. Examples: \'haircut\' → {"purpose": "Haircut"}, \'I need to fix my car\' → {"purpose": "Car Repair"}' },
      { role: "user", content: context },
    ],
    temperature: 0.2,
    max_tokens: 100,
  });
  return parseJSONResponse(response.choices[0].message.content);
}

async function extractDate(speechResult, timezone = "America/New_York", conversationHistory = []) {
  // Fast path: local date matching
  const local = matchDate(speechResult);
  if (local) return local;

  const now = new Date();
  const today = new Date(now.toLocaleString("en-US", { timeZone: timezone }));
  const todayStr = today.toISOString().split("T")[0];
  const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

  let dateMapping = `Today is ${todayStr} (${dayNames[today.getDay()]}).`;
  for (let i = 1; i <= 30; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() + i);
    const dow = dayNames[d.getDay()];
    const ds = d.toISOString().split("T")[0];
    let label;
    if (i === 1) label = "tomorrow";
    else if (i <= 7) label = `in ${i} days = next ${dow}`;
    else label = `${dow} ${d.toLocaleString("en-US", { month: "short" })} ${d.getDate()}`;
    dateMapping += ` "${label}" = ${ds},`;
  }

  const context = buildContext(conversationHistory, speechResult);
  const response = await getGroq().chat.completions.create({
    model: getModel(),
    messages: [
      { role: "system", content: `You are a scheduling assistant. ${dateMapping} Use the mapping to convert "next Friday", "tomorrow", "May 15th", etc. into YYYY-MM-DD. If speech contains an explicit date like "May 15th" or "15th of May", use that. Also handle relative dates like "next month" by finding the earliest matching day. If no clear date is found, return {"error": "Could not understand"}. Respond ONLY with valid JSON: {"date": "YYYY-MM-DD"} or {"error": "Could not understand"}.` },
      { role: "user", content: context },
    ],
    temperature: 0.1,
    max_tokens: 100,
  });
  return parseJSONResponse(response.choices[0].message.content);
}

async function extractTime(speechResult, conversationHistory = []) {
  // Fast path: regex time matching
  const local = matchTime(speechResult);
  if (local) return local;

  const context = buildContext(conversationHistory, speechResult);
  const response = await getGroq().chat.completions.create({
    model: getModel(),
    messages: [
      { role: "system", content: 'You are a scheduling assistant. Convert ANY time mentioned into 24-hour HH:MM format. Be extremely flexible. Examples: \'4 PM\' → {"time": "16:00"}, \'4:10 PM\' → {"time": "16:10"}, \'4:20 PM\' → {"time": "16:20"}, \'7:20 AM\' → {"time": "07:20"}, \'3:05\' → {"time": "15:05"}, \'noon\' → {"time": "12:00"}, \'midnight\' → {"time": "00:00"}, \'ten past four\' → {"time": "16:10"}, \'twenty past four\' → {"time": "16:20"}, \'quarter past three\' → {"time": "15:15"}, \'half past ten\' → {"time": "10:30"}. Respond ONLY with valid JSON: {"time": "HH:MM"} or {"error": "Could not understand"}.' },
      { role: "user", content: context },
    ],
    temperature: 0.1,
    max_tokens: 100,
  });
  return parseJSONResponse(response.choices[0].message.content);
}

async function checkAppointmentIntent(speechResult) {
  return handleConversation(speechResult, "Our Business", {});
}

async function handleConversation(speechResult, companyName, settings = {}) {
  // Fast path: local intent matching
  const local = matchIntent(speechResult);
  if (local) {
    console.log(`[LOCAL] handleConversation: "${speechResult}" → isAppointment=${local.isAppointment}`);
    return local;
  }

  const bizHours = settings?.businessHours || { start: "09:00", end: "17:00" };
  const hoursInfo = `Business hours: ${bizHours.start} to ${bizHours.end}. Timezone: ${settings?.timezone || "America/New_York"}.`;

  console.log(`[GROQ] handleConversation input: "${speechResult}"`);

  const response = await getGroq().chat.completions.create({
    model: getModel(),
    messages: [
      { role: "system", content: `You are Alina, a warm and friendly AI receptionist for ${companyName}. Your ONLY job is booking appointments.

${hoursInfo}

Classify customer speech into: booking (isAppointment:true), declining (isAppointment:false), hours question, small talk, or unclear.
Respond ONLY with valid JSON: {"isAppointment": true/false, "response": "your response here"}` },
      { role: "user", content: speechResult },
    ],
    temperature: 0.2,
    max_tokens: 200,
  });

  const result = parseJSONResponse(response.choices[0].message.content);
  console.log(`[GROQ] handleConversation output: isAppointment=${result.isAppointment} response="${result.response}"`);
  return result;
}

module.exports = { extractName, extractPurpose, extractDate, extractTime, checkAppointmentIntent, handleConversation };
