function escapeXml(str) {
  if (!str) return "";
  return str.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
}

function generateTwiML(step, options = {}) {
  const { businessName = "Our Business", welcomeMessage, purpose, date, time, returnToConfirm, message: customMessage } = options;
  let message, nextStep;
  if (customMessage) { message = customMessage; nextStep = step; }
  else {
    switch (step) {
      case "greeting": message = welcomeMessage || `Thank you for calling ${businessName}. I'm Alina, your virtual assistant. How can I help you?`; nextStep = "faq_check"; break;
      case "name": message = "Great! May I have your full name?"; nextStep = returnToConfirm ? "confirm" : "name"; break;
      case "purpose": message = "What type of service do you need?"; nextStep = returnToConfirm ? "confirm" : "purpose"; break;
      case "date": message = "Which date? For example, tomorrow or next Monday."; nextStep = returnToConfirm ? "confirm" : "date"; break;
      case "time": message = "What time works best for you?"; nextStep = returnToConfirm ? "confirm" : "time"; break;
      case "confirm": message = `Let me confirm: ${purpose || "service"} on ${date || "that date"} at ${time || "that time"}. Is that correct?`; nextStep = "confirm"; break;
      default: message = "Sorry, let's start over. What's your full name?"; nextStep = "name";
    }
  }
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Gather input="speech" action="/api/voice/gather?step=${nextStep}" speechTimeout="auto"><Say voice="Polly.Joanna-Neural">${escapeXml(message)}</Say></Gather><Say voice="Polly.Joanna-Neural">${escapeXml(message)}</Say><Redirect>/api/voice/gather?step=${nextStep}</Redirect></Response>`;
}

function generateFinalTwiML(message) { return `<?xml version="1.0" encoding="UTF-8"?><Response><Say voice="Polly.Joanna-Neural">${escapeXml(message)} Thank you for calling. Goodbye!</Say><Hangup/></Response>`; }
function generateHangupTwiML(message) { return `<?xml version="1.0" encoding="UTF-8"?><Response><Say voice="Polly.Joanna-Neural">${escapeXml(message)}</Say><Hangup/></Response>`; }
function generateRetryTwiML(step) {
  const msgs = { faq_check: "Sorry, I didn't catch that. How can I help you today?", name: "I didn't quite get your name. Could you please say it again?", purpose: "I didn't understand. What service do you need?", date: "I couldn't catch the date. Try saying next Monday or tomorrow.", time: "I didn't catch the time. Could you say it again?", confirm: "Just say yes to confirm, or no to restart." };
  const msg = msgs[step] || "I'm sorry, could you repeat that please?";
  return `<?xml version="1.0" encoding="UTF-8"?><Response><Gather input="speech" action="/api/voice/gather?step=${step}" speechTimeout="auto"><Say voice="Polly.Joanna-Neural">${escapeXml(msg)}</Say></Gather><Redirect>/api/voice/gather?step=${step}</Redirect></Response>`;
}
function generateForwardTwiML(ownerPhoneNumber, msg) { return `<?xml version="1.0" encoding="UTF-8"?><Response><Say voice="Polly.Joanna-Neural">${escapeXml(msg || "Please wait while we connect your call.")}</Say><Dial>${escapeXml(ownerPhoneNumber)}</Dial></Response>`; }

module.exports = { generateTwiML, generateFinalTwiML, generateHangupTwiML, generateRetryTwiML, generateForwardTwiML };
