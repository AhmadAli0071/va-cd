/**
 * Format date to YYYY-MM-DD string
 */
function formatDate(date) {
  if (!date) return "";
  return new Date(date).toISOString().split("T")[0];
}

function formatDateReadable(date) {
  if (!date) return "";
  return new Date(date).toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function buildTranscript(conversation) {
  if (!conversation || !conversation.length) return "";
  return conversation
    .map((item) => {
      const speaker = item.speaker === "ai" ? "AI Agent" : "Customer";
      return `${speaker}: ${item.message}`;
    })
    .join("\n");
}

function cleanSpeechResult(speechResult) {
  if (!speechResult) return "";
  const cleaned = speechResult.trim().replace(/\s+/g, " ");
  // Twilio sometimes sends literal string "undefined"
  if (!cleaned || cleaned.toLowerCase() === "undefined") return "";
  return cleaned;
}

/**
 * Validate time range HH:MM format
 */
function formatTimeReadable(time) {
  if (!time) return "";
  const [h, m] = time.split(":").map(Number);
  const hour = h % 12 || 12;
  const ampm = h < 12 ? "AM" : "PM";
  return m === 0 ? `${hour} ${ampm}` : `${hour}:${String(m).padStart(2, "0")} ${ampm}`;
}

function isValidTimeRange(start, end) {
  const regex = /^([01]\d|2[0-3]):([0-5]\d)$/;
  return regex.test(start) && regex.test(end) && start < end;
}

/**
 * Pagination helper
 */
function paginate(page = 1, limit = 20) {
  const p = Math.max(1, parseInt(page));
  const l = Math.min(100, Math.max(1, parseInt(limit)));
  const skip = (p - 1) * l;
  return { skip, limit: l, page: p };
}

module.exports = {
  formatDate,
  formatDateReadable,
  formatTimeReadable,
  buildTranscript,
  cleanSpeechResult,
  isValidTimeRange,
  paginate,
};
