/**
 * Deepgram Real-Time STT via Twilio Media Streams + WebSocket
 * Real-time: audio streams → Deepgram transcribes live → stored by CallSid
 * Fallback: RecordingUrl → Deepgram prerecorded API
 */
const { Deepgram } = require("@deepgram/sdk");

const DEEPGRAM_API_KEY = process.env.DEEPGRAM_API_KEY || "";

// In-memory store for real-time transcriptions
const transcriptions = new Map();
const TTL = 5 * 60 * 1000;

function getTranscription(callSid) {
  const entry = transcriptions.get(callSid);
  if (!entry) return null;
  if (Date.now() - entry.ts > TTL) {
    transcriptions.delete(callSid);
    return null;
  }
  return { text: entry.text, confidence: entry.confidence, isFinal: entry.isFinal };
}

function clearTranscription(callSid) {
  transcriptions.delete(callSid);
}

/**
 * Handle Twilio Media Stream WebSocket → Deepgram real-time STT
 */
async function handleTwilioStream(twilioWs, callSid) {
  if (!DEEPGRAM_API_KEY) {
    console.warn("[Deepgram] No API key — closing stream");
    twilioWs.close();
    return;
  }

  const deepgram = new Deepgram(DEEPGRAM_API_KEY);
  let transcriptText = "";
  let transcriptConfidence = 0;

  try {
    const dgConnection = deepgram.listen.live({
      model: "nova-3-phonecall",
      language: "en-US",
      smart_format: true,
      punctuate: true,
      utterances: true,
      interim_results: false,
      endpointing: 300,
      encoding: "mulaw",
      channels: 1,
    });

    dgConnection.on("open", () => {
      console.log(`[Deepgram] Stream opened: ${callSid}`);
    });

    dgConnection.on("transcript", (data) => {
      const utterance = data.channel?.alternatives?.[0];
      if (!utterance || !utterance.transcript) return;

      const text = utterance.transcript.trim();
      const confidence = utterance.confidence || 0;
      const sid = resolvedCallSid || callSid;

      if (data.is_final) {
        transcriptText = text;
        transcriptConfidence = confidence;
        transcriptions.set(sid, {
          text: transcriptText,
          confidence: transcriptConfidence,
          isFinal: true,
          ts: Date.now(),
        });
        console.log(`[Deepgram] FINAL ${sid}: "${text}" (${confidence.toFixed(2)})`);
      } else {
        transcriptions.set(sid, {
          text,
          confidence,
          isFinal: false,
          ts: Date.now(),
        });
      }
    });

    dgConnection.on("error", (err) => {
      console.error(`[Deepgram] Error ${callSid}:`, err.message);
    });

    dgConnection.on("close", () => {
      console.log(`[Deepgram] Stream closed: ${callSid}`);
    });

    // Forward Twilio audio (mu-law) to Deepgram
    // First message from Twilio contains start event with callSid
    let resolvedCallSid = callSid;
    
    twilioWs.on("message", (data) => {
      try {
        const msg = JSON.parse(data.toString());
        
        // Extract callSid from Twilio start event
        if (msg.event === "start" && msg.start?.callSid) {
          resolvedCallSid = msg.start.callSid;
          console.log(`[Deepgram] CallSid resolved: ${resolvedCallSid}`);
        }

        if (msg.event === "media" && msg.media) {
          const audio = Buffer.from(msg.media.payload, "base64");
          if (dgConnection.getReadyState() === 1) {
            dgConnection.send(audio);
          }
        }
        if (msg.event === "stop" || msg.event === "closed") {
          dgConnection.finalize();
          twilioWs.close();
        }
      } catch (e) {
        // ignore
      }
    });

    twilioWs.on("close", () => {
      dgConnection.finalize();
    });
  } catch (err) {
    console.error(`[Deepgram] Setup error ${callSid}:`, err.message);
    twilioWs.close();
  }
}

/**
 * Fallback: Transcribe via RecordingUrl (when stream unavailable)
 */
async function transcribeRecording(recordingUrl, twilioSpeechResult = "") {
  if (!DEEPGRAM_API_KEY || !recordingUrl) return null;

  try {
    const deepgram = new Deepgram(DEEPGRAM_API_KEY);
    const { result, error } = await deepgram.listen.prerecorded.transcribeUrl(
      { url: recordingUrl },
      { model: "nova-3-phonecall", language: "en-US", encoding: "mulaw", sample_rate: 8000, smart_format: true, punctuate: true, utterances: true }
    );
    if (error) return null;

    const t = result?.results?.channels?.[0]?.alternatives?.[0];
    if (!t?.transcript) return null;

    const text = t.transcript.trim();
    const confidence = t.confidence || 0;

    if (text && (!twilioSpeechResult || twilioSpeechResult === "undefined" || confidence > 0.5)) {
      console.log(`[Deepgram] Recording: "${text}" (${confidence.toFixed(2)})`);
      return { text, confidence };
    }
    return null;
  } catch (e) {
    return null;
  }
}

module.exports = { handleTwilioStream, getTranscription, clearTranscription, transcribeRecording };
