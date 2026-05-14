const fetch = (...args) => import("node-fetch").then(({ default: f }) => f(...args));
const https = require("https");
const http = require("http");

const GOOGLE_STT_KEY = process.env.GOOGLE_STT_KEY || process.env.GEMINI_API_KEY || "";

function downloadAudio(url) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith("https") ? https : http;
    const chunks = [];
    client.get(url, (res) => {
      res.on("data", chunk => chunks.push(chunk));
      res.on("end", () => resolve(Buffer.concat(chunks)));
      res.on("error", reject);
    });
  });
}

async function transcribeGoogle(audioUrl) {
  try {
    // Download the audio recording
    const audioBuffer = await downloadAudio(audioUrl);
    const base64 = audioBuffer.toString("base64");

    const resp = await fetch(
      `https://speech.googleapis.com/v1/speech:recognize?key=${GOOGLE_STT_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          config: {
            encoding: "MULAW",
            sampleRateHertz: 8000,
            languageCode: "en-US",
            model: "phone_call",
            useEnhanced: true,
            enableAutomaticPunctuation: true,
          },
          audio: { content: base64 },
        }),
      }
    );

    const data = await resp.json();
    if (data.error) {
      console.error("[GoogleSTT] Error:", data.error.message);
      return null;
    }

    if (data.results && data.results.length > 0) {
      const transcript = data.results
        .map(r => r.alternatives?.[0]?.transcript || "")
        .join(" ");
      const confidence = data.results[0]?.alternatives?.[0]?.confidence || 0;
      return { text: transcript.trim(), confidence };
    }

    return null;
  } catch (e) {
    console.error("[GoogleSTT] Exception:", e.message);
    return null;
  }
}

module.exports = { transcribeGoogle };
