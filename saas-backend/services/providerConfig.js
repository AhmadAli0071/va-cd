const AdminSettings = require("../models/AdminSettings");

const PROVIDERS = {
  deepseek:  { baseURL: "https://api.deepseek.com/v1", key: "deepseek_api_key", type: "openai" },
  openai:    { baseURL: "https://api.openai.com/v1", key: "openai_api_key", type: "openai" },
  groq:      { baseURL: "https://api.groq.com/openai/v1", key: "groq_api_key", type: "openai" },
  mistral:   { baseURL: "https://api.mistral.ai/v1", key: "mistral_api_key", type: "openai" },
  perplexity:{ baseURL: "https://api.perplexity.ai", key: "perplexity_api_key", type: "openai" },
  xai:       { baseURL: "https://api.x.ai/v1", key: "xai_api_key", type: "openai" },
  together:  { baseURL: "https://api.together.xyz/v1", key: "together_api_key", type: "openai" },
  fireworks: { baseURL: "https://api.fireworks.ai/inference/v1", key: "fireworks_api_key", type: "openai" },
  cohere:    { baseURL: "https://api.cohere.ai/v1", key: "cohere_api_key", type: "cohere" },
  anthropic: { baseURL: "https://api.anthropic.com/v1", key: "anthropic_api_key", type: "anthropic" },
  gemini:    { baseURL: "https://generativelanguage.googleapis.com/v1beta", key: "gemini_api_key", type: "gemini" },
  replicate: { baseURL: "https://api.replicate.com/v1", key: "replicate_api_key", type: "replicate" },
};

let _config = {};
let _loaded = false;

async function loadConfig() {
  if (_loaded) return;
  try {
    const list = await AdminSettings.getAll();
    list.forEach(s => { _config[s.key] = s.value; });
  } catch (e) { /* silent */ }
  _loaded = true;
}

function getProviderConfig(providerKey) {
  const provider = PROVIDERS[providerKey] || PROVIDERS.deepseek;
  const apiKey = _config[provider.key] || process.env[provider.key?.toUpperCase()] || "";
  return { ...provider, apiKey };
}

function getActiveProvider() {
  const key = _config.llm_provider || "deepseek";
  return getProviderConfig(key);
}

function getActiveModel() {
  return _config.llm_model || "deepseek-chat";
}

function getCustomBaseURL() {
  return _config.custom_llm_base_url || "";
}

function getCustomAPIKey() {
  return _config.custom_llm_api_key || "";
}

const TTS_PROVIDERS = {
  polly:       { type: "polly", key: null },
  elevenlabs:  { type: "elevenlabs", key: "elevenlabs_api_key", baseURL: "https://api.elevenlabs.io/v1" },
  openai_tts:  { type: "openai_tts", key: "openai_api_key", baseURL: "https://api.openai.com/v1" },
  deepgram_tts:{ type: "deepgram_tts", key: "deepgram_api_key", baseURL: "https://api.deepgram.com/v1" },
  google_tts:  { type: "google_tts", key: "google_tts_api_key", baseURL: "https://texttospeech.googleapis.com/v1" },
  azure_tts:   { type: "azure_tts", key: "azure_tts_api_key", baseURL: "" },
  playht:      { type: "playht", key: "playht_api_key", baseURL: "https://api.play.ht/api/v2" },
  custom:      { type: "custom", key: "custom_tts_api_key", baseURL: "" },
};

function getTTSProviderConfig(providerKey) {
  const provider = TTS_PROVIDERS[providerKey] || TTS_PROVIDERS.polly;
  if (!provider.key) return { ...provider, apiKey: "" };
  const apiKey = _config[provider.key] || process.env[provider.key?.toUpperCase()] || "";
  return { ...provider, apiKey };
}

function getActiveTTS() {
  const key = _config.tts_provider || "polly";
  return getTTSProviderConfig(key);
}

function getActiveVoice() {
  return _config.tts_voice || "Polly.Joanna-Neural";
}

module.exports = {
  loadConfig,
  getProviderConfig,
  getActiveProvider,
  getActiveModel,
  getCustomBaseURL,
  getCustomAPIKey,
  getTTSProviderConfig,
  getActiveTTS,
  getActiveVoice,
  PROVIDERS,
  TTS_PROVIDERS,
};
