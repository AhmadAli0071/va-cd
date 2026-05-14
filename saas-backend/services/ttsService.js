const fs = require("fs");
const path = require("path");
const { getActiveTTS, getActiveVoice } = require("./providerConfig");

const AUDIO_DIR = path.join(__dirname, "..", "audio");
if (!fs.existsSync(AUDIO_DIR)) fs.mkdirSync(AUDIO_DIR, { recursive: true });

function saveAudio(tenantId, callSid, buffer) {
  const name = `${tenantId || "t"}_${Date.now()}.mp3`;
  const filePath = path.join(AUDIO_DIR, name);
  fs.writeFileSync(filePath, buffer);
  const host = process.env.STREAM_HOST || process.env.PUBLIC_HOST || "va.crossdigi.com";
  return `https://${host}/audio/${name}`;
}

async function textToSpeech(text, tenantId, callSid) {
  const tts = getActiveTTS();
  const voice = getActiveVoice();

  if (tts.type === "polly") {
    return { method: "say", voice };
  }

  if (!tts.apiKey || tts.apiKey.length < 8) {
    return { method: "say", voice: "Polly.Joanna-Neural" };
  }

  try {
    switch (tts.type) {
      case "openai_tts":
        return await openaiTTS(text, voice, tts);
      case "elevenlabs":
        return await elevenlabsTTS(text, voice, tts, tenantId, callSid);
      case "google_tts":
        return await googleTTS(text, voice, tts, tenantId, callSid);
      case "deepgram_tts":
        return await deepgramTTS(text, voice, tts, tenantId, callSid);
      case "azure_tts":
        return await azureTTS(text, voice, tts, tenantId, callSid);
      case "playht":
        return await playhtTTS(text, voice, tts, tenantId, callSid);
      default:
        return { method: "say", voice: "Polly.Joanna-Neural" };
    }
  } catch (e) {
    console.error(`[TTS] ${tts.type} failed:`, e.message);
    return { method: "say", voice: "Polly.Joanna-Neural" };
  }
}

async function openaiTTS(text, voice, config) {
  const resp = await fetch("https://api.openai.com/v1/audio/speech", {
    method: "POST",
    headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: "tts-1", voice: voice || "alloy", input: text }),
  });
  const buffer = Buffer.from(await resp.arrayBuffer());
  const url = saveAudio("tts", "openai", buffer);
  return { method: "play", url };
}

async function elevenlabsTTS(text, voice, config, tenantId, callSid) {
  const voiceMap = {
    "Rachel": "21m00Tcm4TlvDq8ikWAM", "Adam": "pNInz6obpgDQGcFmaJgB", "Antoni": "ErXwobaYiN019PkySvjV",
    "Bella": "EXAVITQu4vr4xnSDxMaL", "Domi": "AZnzlk1XvdvUeBnXmlld", "Elli": "MF3mGyEYCl7XYWbV9V6O",
    "Josh": "TxGEqnHWrfWFTfGW9XjX", "Arnold": "VR6AewLTigWG4xSOukaG",
  };
  const voiceId = voiceMap[voice] || voice || "21m00Tcm4TlvDq8ikWAM";
  const resp = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
    method: "POST",
    headers: { "xi-api-key": config.apiKey, "Content-Type": "application/json" },
    body: JSON.stringify({ text, model_id: "eleven_monolingual_v1", voice_settings: { stability: 0.5, similarity_boost: 0.75 } }),
  });
  const buffer = Buffer.from(await resp.arrayBuffer());
  const url = saveAudio(tenantId, callSid, buffer);
  return { method: "play", url };
}

async function googleTTS(text, voice, config, tenantId, callSid) {
  const voiceName = voice || "en-US-Wavenet-C";
  const resp = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${config.apiKey}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ input: { text }, voice: { languageCode: "en-US", name: voiceName }, audioConfig: { audioEncoding: "MP3" } }),
  });
  const data = await resp.json();
  const buffer = Buffer.from(data.audioContent, "base64");
  const url = saveAudio(tenantId, callSid, buffer);
  return { method: "play", url };
}

async function deepgramTTS(text, voice, config, tenantId, callSid) {
  const model = voice || "aura-asteria-en";
  const resp = await fetch(`https://api.deepgram.com/v1/speak?model=${model}`, {
    method: "POST",
    headers: { Authorization: `Token ${config.apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  const buffer = Buffer.from(await resp.arrayBuffer());
  const url = saveAudio(tenantId, callSid, buffer);
  return { method: "play", url };
}

async function azureTTS(text, voice, config, tenantId, callSid) {
  const voiceName = voice || "en-US-AriaNeural";
  const region = config.baseURL || "eastus";
  const ssml = `<speak version='1.0' xml:lang='en-US'><voice name='${voiceName}'>${text}</voice></speak>`;
  const resp = await fetch(`https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`, {
    method: "POST",
    headers: { "Ocp-Apim-Subscription-Key": config.apiKey, "Content-Type": "application/ssml+xml", "X-Microsoft-OutputFormat": "audio-16khz-128kbitrate-mono-mp3" },
    body: ssml,
  });
  const buffer = Buffer.from(await resp.arrayBuffer());
  const url = saveAudio(tenantId, callSid, buffer);
  return { method: "play", url };
}

async function playhtTTS(text, voice, config, tenantId, callSid) {
  const userId = config.apiKey.split(":")[0];
  const apiKey = config.apiKey.split(":")[1] || config.apiKey;
  const resp = await fetch("https://api.play.ht/api/v2/tts/stream", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "X-User-Id": userId, "Content-Type": "application/json" },
    body: JSON.stringify({ text, voice: voice || "larry" }),
  });
  const buffer = Buffer.from(await resp.arrayBuffer());
  const url = saveAudio(tenantId, callSid, buffer);
  return { method: "play", url };
}

module.exports = { textToSpeech };
