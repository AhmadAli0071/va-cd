const mongoose = require("mongoose");

const adminSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    value: {
      type: String,
      default: "",
    },
    label: {
      type: String,
      trim: true,
    },
    category: {
      type: String,
      enum: ["llm", "voice", "stt", "email", "other"],
      default: "other",
    },
  },
  { timestamps: true }
);

async function get(key) {
  const doc = await mongoose.model("AdminSettings").findOne({ key }).lean();
  return doc?.value || null;
}

async function getAll() {
  return mongoose.model("AdminSettings").find().lean();
}

async function setMultiple(settings) {
  const ops = Object.entries(settings).map(([key, value]) => ({
    updateOne: {
      filter: { key },
      update: { $set: { value: String(value) } },
      upsert: true,
    },
  }));
  if (ops.length > 0) {
    await mongoose.model("AdminSettings").bulkWrite(ops);
  }
}

async function seedDefaults() {
  const defaults = [
    { key: "llm_provider", value: "deepseek", label: "LLM Provider", category: "llm" },
    { key: "llm_model", value: process.env.DEEPSEEK_MODEL || "deepseek-reasoner", label: "LLM Model", category: "llm" },
    { key: "tts_provider", value: "polly", label: "TTS Provider", category: "voice" },
    { key: "tts_voice", value: "Polly.Joanna-Neural", label: "TTS Voice", category: "voice" },
    { key: "deepseek_api_key", value: process.env.DEEPSEEK_API_KEY || "", label: "DeepSeek API Key", category: "llm" },
    { key: "openai_api_key", value: process.env.OPENAI_API_KEY || "", label: "OpenAI API Key", category: "llm" },
    { key: "groq_api_key", value: process.env.GROQ_API_KEY || "", label: "Groq API Key", category: "llm" },
    { key: "anthropic_api_key", value: process.env.ANTHROPIC_API_KEY || "", label: "Claude API Key", category: "llm" },
    { key: "gemini_api_key", value: process.env.GEMINI_API_KEY || "", label: "Gemini API Key", category: "llm" },
    { key: "mistral_api_key", value: process.env.MISTRAL_API_KEY || "", label: "Mistral API Key", category: "llm" },
    { key: "perplexity_api_key", value: process.env.PERPLEXITY_API_KEY || "", label: "Perplexity API Key", category: "llm" },
    { key: "xai_api_key", value: process.env.XAI_API_KEY || "", label: "xAI Grok API Key", category: "llm" },
    { key: "elevenlabs_api_key", value: process.env.ELEVENLABS_API_KEY || "", label: "ElevenLabs API Key", category: "voice" },
    { key: "deepgram_api_key", value: process.env.DEEPGRAM_API_KEY || "", label: "Deepgram API Key", category: "stt" },
    { key: "google_stt_key", value: process.env.GOOGLE_STT_KEY || process.env.GEMINI_API_KEY || "", label: "Google STT Key", category: "stt" },
  ];

  for (const d of defaults) {
    await mongoose.model("AdminSettings").findOneAndUpdate(
      { key: d.key },
      { $setOnInsert: d },
      { upsert: true, new: true }
    );
  }
}

module.exports = mongoose.model("AdminSettings", adminSettingsSchema);
module.exports.get = get;
module.exports.getAll = getAll;
module.exports.setMultiple = setMultiple;
module.exports.seedDefaults = seedDefaults;
