/**
 * Local keyword/pattern matcher — instant, no API call.
 * Runs BEFORE Groq AI. If match found, returns result immediately.
 * If no match, returns null → fallback to Groq AI.
 */

function matchIntent(speech) {
  if (!speech) return null;
  const lowered = speech.toLowerCase().trim();

  const bookingPatterns = [
    /book|schedule|appointment|reservation|meeting|visit|come in/i,
    /haircut|hair|barber|salon|doctor|dentist|checkup|cleaning|repair|fix/i,
    /yes|yeah|yep|sure|okay|ok|please|need|want|i'd like/i,
    /\b(appointment|booking|schedule|reserve)\b/i,
  ];

  for (const p of bookingPatterns) {
    if (p.test(lowered)) return { isAppointment: true, response: "I'd be happy to help you with that!" };
  }

  const declinePatterns = [
    /^(no|nope|not|wrong|cancel)$/i,
    /not now|no thanks|wrong number|just looking/i,
  ];

  for (const p of declinePatterns) {
    if (p.test(lowered)) return { isAppointment: false, response: "No problem. Feel free to call back anytime!" };
  }

  return null; // fallback to Groq
}

function matchName(speech) {
  if (!speech) return null;
  const cleaned = speech.trim().replace(/[.,!?;:'"]+$/g, '').trim();

  // Common non-name phrases (caller confused, answered wrong question)
  const notNames = /^(yes|yeah|yep|no|nope|okay|ok|what|how|when|where|why|hello|hi|hey|good|book|schedule|appointment|help|please|thanks?|thank you|i want|i need|i am|i'm|i dont know|i don't know|nothing|whatever|who are you|what is this)$/i;
  if (notNames.test(cleaned)) return null;

  // If it has "my name is" or "call me" or "this is", extract the name part
  const nameExtract = cleaned.match(/(?:my name is|call me|this is|i am|i'm)\s+(.+)/i);
  if (nameExtract) {
    const raw = nameExtract[1].replace(/[^a-zA-Z\s.\-']/g, '').trim();
    if (raw && raw.split(/\s+/).length <= 3) return { name: raw };
  }

  // Any short response (1-3 words) that isn't a known non-name → accept as name
  const words = cleaned.split(/\s+/).filter(w => w.length > 0);
  if (words.length >= 1 && words.length <= 3 && words.length < 5) {
    // Clean: remove non-letter chars except period, hyphen, apostrophe
    const cleanName = cleaned.replace(/[^a-zA-Z.\-'\s]/g, '').trim();
    if (cleanName && cleanName.length >= 2) {
      return { name: cleanName };
    }
  }

  return null; // fallback to Groq
}

function matchPurpose(speech) {
  if (!speech) return null;
  const lowered = speech.toLowerCase().trim();

  const serviceMap = {
    'haircut': 'Haircut',
    'hair cut': 'Haircut',
    'hair': 'Haircut',
    'hair style': 'Hair Style',
    'barber': 'Barber',
    'beard': 'Beard Trim',
    'shave': 'Shave',
    'doctor': 'Doctor Visit',
    'dentist': 'Dental',
    'dental': 'Dental',
    'checkup': 'Checkup',
    'cleaning': 'Cleaning',
    'car repair': 'Car Repair',
    'car': 'Car Service',
    'fix': 'Repair',
    'repair': 'Repair',
    'consultation': 'Consultation',
    'massage': 'Massage',
    'nails': 'Nail Service',
    'facial': 'Facial',
    'meeting': 'Meeting',
    'test': 'Test',
  };

  for (const [key, value] of Object.entries(serviceMap)) {
    if (lowered.includes(key)) return { purpose: value };
  }

  // Short phrase that looks like a service (2-5 words, no common words)
  const cleanedPurpose = speech.toLowerCase().replace(/[^a-z0-9\s]/g, "").trim();
  const words = cleanedPurpose.split(/\s+/);
  if (words.length >= 1 && words.length <= 5) {
    const commonWords = /^(yes|no|ok|okay|please|thanks?|hello|hi|hey|what|when|where|why|how|the|a|an|i|me|my|this|that|book|schedule|appointment)$/i;
    const meaningful = words.filter(w => !commonWords.test(w));
    if (meaningful.length >= 1) {
      return { purpose: meaningful.map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') };
    }
  }

  return null; // fallback to Groq
}

function matchTime(speech) {
  if (!speech) return null;
  const speech2 = speech.toLowerCase().trim();

  // Pattern: "4:10 PM" or "4:10pm" or "16:10" or "4 10 pm"
  let match = speech2.match(/(\d{1,2})\s*[:.]\s*(\d{2})\s*(am|pm)?/i);
  if (!match) {
    // Pattern: "4 PM" or "4pm" or "4 p.m." or "4 in the evening"
    match = speech2.match(/(\d{1,2})\s*(am|pm|a\.m\.|p\.m\.|in the morning|in the afternoon|in the evening|at night)/i);
    if (match) {
      let hour = parseInt(match[1]);
      const ampm = match[2].toLowerCase();
      if (ampm.includes('pm') || ampm.includes('afternoon') || ampm.includes('evening') || ampm.includes('night')) {
        if (hour !== 12) hour += 12;
      } else {
        if (hour === 12) hour = 0;
      }
      return { time: `${String(hour).padStart(2, '0')}:00` };
    }
  } else {
    let hour = parseInt(match[1]);
    const min = match[2];
    const ampm = match[3] ? match[3].toLowerCase() : null;

    if (ampm) {
      if (ampm.includes('pm') && hour !== 12) hour += 12;
      if (ampm.includes('am') && hour === 12) hour = 0;
    } else if (hour < 7) {
      hour += 12;
    }
    return { time: `${String(hour).padStart(2, '0')}:${min}` };
  }

  // "noon" / "midnight"
  if (/noon/i.test(speech2)) return { time: '12:00' };
  if (/midnight/i.test(speech2)) return { time: '00:00' };

  // "quarter past X" / "half past X"
  match = speech2.match(/(?:quarter|15)\s+past\s+(\d{1,2})/i);
  if (match) {
    let hour = parseInt(match[1]);
    if (hour < 7) hour += 12;
    return { time: `${String(hour).padStart(2, '0')}:15` };
  }
  match = speech2.match(/half\s+past\s+(\d{1,2})/i);
  if (match) {
    let hour = parseInt(match[1]);
    if (hour < 7) hour += 12;
    return { time: `${String(hour).padStart(2, '0')}:30` };
  }

  // "ten past four" / "twenty past four" etc.
  const pastPatterns = [
    [/ten\s+past\s+(\d{1,2})/i, '10'],
    [/quarter\s+past\s+(\d{1,2})/i, '15'],
    [/twenty\s+past\s+(\d{1,2})/i, '20'],
    [/half\s+past\s+(\d{1,2})/i, '30'],
  ];
  for (const [pattern, mins] of pastPatterns) {
    match = speech2.match(pattern);
    if (match) {
      let hour = parseInt(match[1]);
      if (hour < 7) hour += 12;
      return { time: `${String(hour).padStart(2, '0')}:${mins}` };
    }
  }

  return null; // fallback to Groq
}

function matchDate(speech) {
  if (!speech) return null;
  const lowered = speech.toLowerCase().trim();

  const today = new Date();
  const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

  // "today"
  if (lowered === 'today') {
    return { date: today.toISOString().split('T')[0] };
  }

  // "tomorrow"
  if (lowered === 'tomorrow') {
    const d = new Date(today);
    d.setDate(d.getDate() + 1);
    return { date: d.toISOString().split('T')[0] };
  }

  // "day after tomorrow"
  if (lowered === 'day after tomorrow' || lowered === 'day after') {
    const d = new Date(today);
    d.setDate(d.getDate() + 2);
    return { date: d.toISOString().split('T')[0] };
  }

  // "next Monday", "this Friday" etc.
  const dayMatch = lowered.match(/(?:next|this|coming)\s+(\w+)/i);
  if (dayMatch) {
    const target = dayMatch[1].toLowerCase();
    const dayIndex = dayNames.indexOf(target);
    if (dayIndex >= 0) {
      const todayDay = today.getDay();
      let daysToAdd = dayIndex - todayDay;
      if (daysToAdd <= 0) daysToAdd += 7;
      const d = new Date(today);
      d.setDate(d.getDate() + daysToAdd);
      return { date: d.toISOString().split('T')[0] };
    }
  }

  return null; // fallback to Groq
}

module.exports = {
  matchIntent,
  matchName,
  matchPurpose,
  matchDate,
  matchTime,
};
