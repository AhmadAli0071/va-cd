import { useState, useEffect, useRef } from "react";

const API = "/api/admin";

function call(path, options = {}) {
  const token = localStorage.getItem("admin_token");
  return fetch(`${API}${path}`, {
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...options.headers },
    ...options,
  }).then(r => r.ok ? r.json() : r.json().then(e => { throw new Error(e.error || "Failed"); }));
}

const LLM_PROVIDERS = [
  { key: "deepseek", label: "DeepSeek", baseURL: "https://api.deepseek.com/v1" },
  { key: "openai", label: "OpenAI", baseURL: "https://api.openai.com/v1" },
  { key: "groq", label: "Groq", baseURL: "https://api.groq.com/openai/v1" },
  { key: "anthropic", label: "Anthropic Claude", baseURL: "https://api.anthropic.com/v1" },
  { key: "gemini", label: "Google Gemini", baseURL: "https://generativelanguage.googleapis.com/v1beta" },
  { key: "mistral", label: "Mistral AI", baseURL: "https://api.mistral.ai/v1" },
  { key: "perplexity", label: "Perplexity", baseURL: "https://api.perplexity.ai" },
  { key: "xai", label: "xAI Grok", baseURL: "https://api.x.ai/v1" },
  { key: "together", label: "Together AI", baseURL: "https://api.together.xyz/v1" },
  { key: "fireworks", label: "Fireworks AI", baseURL: "https://api.fireworks.ai/inference/v1" },
  { key: "replicate", label: "Replicate", baseURL: "https://api.replicate.com/v1" },
  { key: "cohere", label: "Cohere", baseURL: "https://api.cohere.ai/v1" },
  { key: "custom", label: "Custom Provider", baseURL: "" },
];

const ALL_MODELS = [
  { name: "deepseek-reasoner", provider: "deepseek", label: "DeepSeek R1" },
  { name: "deepseek-chat", provider: "deepseek", label: "DeepSeek V3" },
  { name: "gpt-4o", provider: "openai", label: "GPT-4o" },
  { name: "gpt-4o-mini", provider: "openai", label: "GPT-4o Mini" },
  { name: "gpt-4-turbo", provider: "openai", label: "GPT-4 Turbo" },
  { name: "gpt-4", provider: "openai", label: "GPT-4" },
  { name: "gpt-3.5-turbo", provider: "openai", label: "GPT-3.5 Turbo" },
  { name: "o1", provider: "openai", label: "OpenAI o1" },
  { name: "o1-mini", provider: "openai", label: "OpenAI o1 Mini" },
  { name: "o3-mini", provider: "openai", label: "OpenAI o3 Mini" },
  { name: "llama-3.3-70b-versatile", provider: "groq", label: "Llama 3.3 70B" },
  { name: "llama-3.1-8b-instant", provider: "groq", label: "Llama 3.1 8B" },
  { name: "mixtral-8x7b-32768", provider: "groq", label: "Mixtral 8x7B" },
  { name: "gemma2-9b-it", provider: "groq", label: "Gemma 2 9B" },
  { name: "claude-3-opus-20240229", provider: "anthropic", label: "Claude 3 Opus" },
  { name: "claude-3-sonnet-20240229", provider: "anthropic", label: "Claude 3 Sonnet" },
  { name: "claude-3-haiku-20240307", provider: "anthropic", label: "Claude 3 Haiku" },
  { name: "claude-3-5-sonnet-20240620", provider: "anthropic", label: "Claude 3.5 Sonnet" },
  { name: "claude-3-5-haiku-20241022", provider: "anthropic", label: "Claude 3.5 Haiku" },
  { name: "gemini-2.0-flash", provider: "gemini", label: "Gemini 2.0 Flash" },
  { name: "gemini-1.5-pro", provider: "gemini", label: "Gemini 1.5 Pro" },
  { name: "gemini-1.5-flash", provider: "gemini", label: "Gemini 1.5 Flash" },
  { name: "gemini-1.0-pro", provider: "gemini", label: "Gemini 1.0 Pro" },
  { name: "mistral-large-latest", provider: "mistral", label: "Mistral Large" },
  { name: "mistral-small-latest", provider: "mistral", label: "Mistral Small" },
  { name: "mistral-medium", provider: "mistral", label: "Mistral Medium" },
  { name: "codestral-latest", provider: "mistral", label: "Codestral" },
  { name: "sonar-reasoning", provider: "perplexity", label: "Sonar Reasoning" },
  { name: "sonar-pro", provider: "perplexity", label: "Sonar Pro" },
  { name: "sonar", provider: "perplexity", label: "Sonar" },
  { name: "grok-2-1212", provider: "xai", label: "Grok 2" },
  { name: "grok-2-vision-1212", provider: "xai", label: "Grok 2 Vision" },
  { name: "grok-beta", provider: "xai", label: "Grok Beta" },
  { name: "meta-llama/Llama-3.3-70B-Instruct-Turbo", provider: "together", label: "Llama 3.3 70B Turbo" },
  { name: "meta-llama/Llama-3.1-8B-Instruct-Turbo", provider: "together", label: "Llama 3.1 8B Turbo" },
  { name: "Qwen/Qwen2.5-72B-Instruct-Turbo", provider: "together", label: "Qwen 2.5 72B" },
  { name: "mistralai/Mixtral-8x22B-Instruct-v0.1", provider: "together", label: "Mixtral 8x22B" },
  { name: "deepseek-ai/DeepSeek-R1", provider: "together", label: "DeepSeek R1 (Together)" },
  { name: "accounts/fireworks/models/llama-v3p3-70b-instruct", provider: "fireworks", label: "Llama 3.3 70B (FW)" },
  { name: "accounts/fireworks/models/mixtral-8x22b-instruct", provider: "fireworks", label: "Mixtral 8x22B (FW)" },
  { name: "meta/meta-llama-3-70b-instruct", provider: "replicate", label: "Llama 3 70B (Rep)" },
  { name: "command-r-plus", provider: "cohere", label: "Command R+" },
  { name: "command-r", provider: "cohere", label: "Command R" },
  { name: "command", provider: "cohere", label: "Command" },
];

const TTS_PROVIDERS = [
  { key: "polly", label: "Amazon Polly (Free)" },
  { key: "elevenlabs", label: "ElevenLabs (11 Labs)" },
  { key: "openai_tts", label: "OpenAI TTS" },
  { key: "deepgram_tts", label: "Deepgram Aura" },
  { key: "playht", label: "Play.ht" },
  { key: "google_tts", label: "Google Cloud TTS" },
  { key: "azure_tts", label: "Azure TTS" },
  { key: "custom", label: "Custom TTS" },
];

const ALL_VOICES = [
  { name: "Polly.Joanna-Neural", provider: "polly", label: "Joanna (Female, Warm)" },
  { name: "Polly.Matthew-Neural", provider: "polly", label: "Matthew (Male, Friendly)" },
  { name: "Polly.Ruth-Neural", provider: "polly", label: "Ruth (Female, Professional)" },
  { name: "Polly.Amy-Neural", provider: "polly", label: "Amy (Female, British)" },
  { name: "Polly.Stephen-Neural", provider: "polly", label: "Stephen (Male, Deep)" },
  { name: "Polly.Salli-Neural", provider: "polly", label: "Salli (Female, US)" },
  { name: "Polly.Kimberly-Neural", provider: "polly", label: "Kimberly (Female, US)" },
  { name: "Polly.Kendra-Neural", provider: "polly", label: "Kendra (Female, US)" },
  { name: "Rachel", provider: "elevenlabs", label: "Rachel (Female, Warm)" },
  { name: "Adam", provider: "elevenlabs", label: "Adam (Male, Deep)" },
  { name: "Antoni", provider: "elevenlabs", label: "Antoni (Male, British)" },
  { name: "Bella", provider: "elevenlabs", label: "Bella (Female, Young)" },
  { name: "Domi", provider: "elevenlabs", label: "Domi (Female, Energetic)" },
  { name: "Elli", provider: "elevenlabs", label: "Elli (Female, Soft)" },
  { name: "Josh", provider: "elevenlabs", label: "Josh (Male, Casual)" },
  { name: "Arnold", provider: "elevenlabs", label: "Arnold (Male, Authoritative)" },
  { name: "alloy", provider: "openai_tts", label: "Alloy (Neutral)" },
  { name: "echo", provider: "openai_tts", label: "Echo (Male)" },
  { name: "fable", provider: "openai_tts", label: "Fable (British)" },
  { name: "onyx", provider: "openai_tts", label: "Onyx (Deep Male)" },
  { name: "nova", provider: "openai_tts", label: "Nova (Female)" },
  { name: "shimmer", provider: "openai_tts", label: "Shimmer (Soft Female)" },
  { name: "aura-asteria-en", provider: "deepgram_tts", label: "Asteria (Female, US)" },
  { name: "aura-luna-en", provider: "deepgram_tts", label: "Luna (Female, US)" },
  { name: "aura-stella-en", provider: "deepgram_tts", label: "Stella (Female, US)" },
  { name: "aura-athena-en", provider: "deepgram_tts", label: "Athena (Female, UK)" },
  { name: "aura-hera-en", provider: "deepgram_tts", label: "Hera (Female, US)" },
  { name: "aura-orion-en", provider: "deepgram_tts", label: "Orion (Male, US)" },
  { name: "aura-arcas-en", provider: "deepgram_tts", label: "Arcas (Male, US)" },
  { name: "en-US-Standard-C", provider: "google_tts", label: "Standard C (Female, US)" },
  { name: "en-US-Standard-D", provider: "google_tts", label: "Standard D (Male, US)" },
  { name: "en-US-Wavenet-C", provider: "google_tts", label: "Wavenet C (Female, US)" },
  { name: "en-US-Wavenet-D", provider: "google_tts", label: "Wavenet D (Male, US)" },
  { name: "en-US-Studio-O", provider: "google_tts", label: "Studio O (Female, US)" },
  { name: "en-GB-Wavenet-B", provider: "google_tts", label: "Wavenet B (Male, UK)" },
  { name: "en-US-AriaNeural", provider: "azure_tts", label: "Aria (Female, US)" },
  { name: "en-US-GuyNeural", provider: "azure_tts", label: "Guy (Male, US)" },
  { name: "en-US-JennyNeural", provider: "azure_tts", label: "Jenny (Female, US)" },
  { name: "en-GB-SoniaNeural", provider: "azure_tts", label: "Sonia (Female, UK)" },
  { name: "en-GB-RyanNeural", provider: "azure_tts", label: "Ryan (Male, UK)" },
];

const API_KEY_DEFS = [
  { key: "deepseek_api_key", label: "DeepSeek", category: "llm", provider: "deepseek" },
  { key: "openai_api_key", label: "OpenAI", category: "llm", provider: "openai" },
  { key: "groq_api_key", label: "Groq", category: "llm", provider: "groq" },
  { key: "anthropic_api_key", label: "Claude", category: "llm", provider: "anthropic" },
  { key: "gemini_api_key", label: "Gemini", category: "llm", provider: "gemini" },
  { key: "mistral_api_key", label: "Mistral", category: "llm", provider: "mistral" },
  { key: "perplexity_api_key", label: "Perplexity", category: "llm", provider: "perplexity" },
  { key: "xai_api_key", label: "xAI Grok", category: "llm", provider: "xai" },
  { key: "together_api_key", label: "Together AI", category: "llm", provider: "together" },
  { key: "fireworks_api_key", label: "Fireworks AI", category: "llm", provider: "fireworks" },
  { key: "replicate_api_key", label: "Replicate", category: "llm", provider: "replicate" },
  { key: "cohere_api_key", label: "Cohere", category: "llm", provider: "cohere" },
  { key: "elevenlabs_api_key", label: "ElevenLabs", category: "voice", provider: "elevenlabs" },
  { key: "deepgram_api_key", label: "Deepgram", category: "stt", provider: "deepgram" },
  { key: "playht_api_key", label: "Play.ht", category: "voice", provider: "playht" },
  { key: "google_tts_api_key", label: "Google Cloud TTS", category: "voice", provider: "google_tts" },
  { key: "azure_tts_api_key", label: "Azure TTS", category: "voice", provider: "azure_tts" },
];

function SearchInput({ value, onChange, items, placeholder, providerFilter }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState(value || "");
  const ref = useRef(null);

  useEffect(() => { setSearch(value || ""); }, [value]);

  const filtered = (search?.length > 0)
    ? items.filter(m => {
        if (providerFilter && m.provider !== providerFilter) return false;
        return m.name.toLowerCase().includes(search.toLowerCase()) || m.label.toLowerCase().includes(search.toLowerCase());
      }).slice(0, 8)
    : (providerFilter 
        ? items.filter(m => m.provider === providerFilter).slice(0, 6) 
        : items.slice(0, 8));

  const exactMatch = filtered.find(m => m.name === search);

  return (
    <div style={{ position: "relative" }} ref={ref}>
      <input
        style={{ width: "100%", padding: "9px 14px", borderRadius: 10, border: "1.5px solid #e5e7eb", fontSize: 13, outline: "none", background: "#fafafa" }}
        placeholder={placeholder}
        value={search}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 200)}
        onChange={e => { setSearch(e.target.value); setOpen(true); onChange?.(e.target.value); }}
        onKeyDown={e => { if (e.key === "Enter") { onChange?.(search); setOpen(false); } }}
      />
      {open && (
        <div style={{ position: "absolute", top: "100%", left: 0, right: 0, background: "#fff", borderRadius: 10, boxShadow: "0 10px 40px rgba(0,0,0,0.12)", border: "1px solid #e5e7eb", zIndex: 50, maxHeight: 240, overflow: "auto", marginTop: 4 }}>
          {search?.length > 0 && filtered.length > 0 && filtered.map(m => (
            <div key={m.name} onMouseDown={() => { setSearch(m.name); onChange?.(m.name); setOpen(false); }}
              style={{ padding: "8px 14px", cursor: "pointer", fontSize: 13, background: m.name === search ? "#f0f0ff" : "transparent", borderBottom: "1px solid #f3f4f6" }}>
              <div style={{ fontWeight: 600, color: "#111827" }}>{m.label}</div>
              <div style={{ fontSize: 11, color: "#9ca3af" }}>{m.name}</div>
            </div>
          ))}
          {!search?.length && filtered.map(m => (
            <div key={m.name} onMouseDown={() => { setSearch(m.name); onChange?.(m.name); setOpen(false); }}
              style={{ padding: "8px 14px", cursor: "pointer", fontSize: 13, borderBottom: "1px solid #f3f4f6" }}>
              <div style={{ fontWeight: 600, color: "#111827" }}>{m.label}</div>
              <div style={{ fontSize: 11, color: "#9ca3af" }}>{m.name}</div>
            </div>
          ))}
          {!search?.length && (
            <div style={{ padding: "10px 14px", fontSize: 12, color: "#9ca3af" }}>Type to search or pick from above</div>
          )}
          {!exactMatch && search?.length > 1 && (
            <div onMouseDown={() => { setSearch(search); onChange?.(search); setOpen(false); }}
              style={{ padding: "10px 14px", cursor: "pointer", fontSize: 12, background: "#f0fdf4", color: "#16a34a", borderTop: "1px solid #bbf7d0" }}>
              + Use "<strong>{search}</strong>" as custom
            </div>
          )}
          {search?.length > 0 && filtered.length === 0 && (
            <div style={{ padding: "10px 14px", fontSize: 12, color: "#9ca3af" }}>No matches found</div>
          )}
        </div>
      )}
    </div>
  );
}

export default function ApiSettings() {
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [editingKey, setEditingKey] = useState(null);
  const [editValue, setEditValue] = useState("");

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    try { setSettings(await call("/apisettings")); } catch (e) { setErr(e.message); }
    finally { setLoading(false); }
  }

  async function save(silent) {
    setSaving(true);
    if (!silent) { setMsg(""); setErr(""); }
    try {
      await call("/apisettings", { method: "PUT", body: JSON.stringify(settings) });
      if (!silent) setMsg("Saved!");
    } catch (e) { if (!silent) setErr(e.message); }
    finally { setSaving(false); }
  }

  const setVal = (k, v) => {
    const next = { ...settings, [k]: v };
    if (k === "llm_provider" && v !== "custom") {
      const defaultModel = ALL_MODELS.find(m => m.provider === v);
      if (defaultModel) next.llm_model = defaultModel.name;
    }
    if (k === "tts_provider" && v !== "custom") {
      const defaultVoice = ALL_VOICES.find(m => m.provider === v);
      if (defaultVoice) next.tts_voice = defaultVoice.name;
    }
    setSettings(next);
  };

  async function deleteKey(key) {
    if (!confirm(`Remove ${key}?`)) return;
    setSettings(s => ({ ...s, [key]: "" }));
    await save(true);
    load();
  }

  async function editKey(key) {
    setEditingKey(key);
    setEditValue(settings[key] || "");
  }

  async function saveKey() {
    setSettings(s => ({ ...s, [editingKey]: editValue }));
    setEditingKey(null);
    await save(true);
    load();
  }

  const activeKeys = API_KEY_DEFS.filter(d => (settings[d.key] || "").length > 8);
  const prov = settings.llm_provider || "deepseek";

  const s = {
    page: { padding: 32, maxWidth: 900 },
    title: { fontSize: 26, fontWeight: 800, color: "#111827", marginBottom: 4 },
    sub: { fontSize: 13, color: "#6b7280", marginBottom: 28 },
    card: { background: "#fff", borderRadius: 14, padding: 24, marginBottom: 18, boxShadow: "0 1px 3px rgba(0,0,0,0.05)", border: "1px solid #f3f4f6" },
    cardTitle: { fontSize: 15, fontWeight: 700, color: "#111827", marginBottom: 18, display: "flex", alignItems: "center", gap: 8 },
    sectionIcon: (bg) => ({ width: 32, height: 32, borderRadius: 10, background: bg, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }),
    grid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 },
    label: { fontSize: 12, fontWeight: 600, color: "#4b5563", marginBottom: 5, display: "block" },
    input: { width: "100%", padding: "9px 14px", borderRadius: 10, border: "1.5px solid #e5e7eb", fontSize: 13, outline: "none", background: "#fafafa" },
    select: { width: "100%", padding: "9px 14px", borderRadius: 10, border: "1.5px solid #e5e7eb", fontSize: 13, background: "#fff", cursor: "pointer" },
    btn: { padding: "10px 22px", borderRadius: 10, border: "none", cursor: "pointer", fontWeight: 600, fontSize: 13, transition: "all 0.15s" },
    btnPrimary: { background: "#6366f1", color: "#fff" },
    btnGreen: { background: "#f0fdf4", color: "#16a34a", border: "1px solid #bbf7d0" },
    btnRed: { background: "#fef2f2", color: "#ef4444", border: "1px solid #fecaca" },
    keyRow: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 16px", borderRadius: 10, background: "#f9fafb", marginBottom: 8, border: "1px solid #f3f4f6" },
    badge: (active) => ({ display: "inline-block", padding: "3px 10px", borderRadius: 20, fontSize: 11, fontWeight: 700, background: active ? "#d1fae5" : "#fee2e2", color: active ? "#065f46" : "#991b1b" }),
  };

  if (loading) return <div style={{ padding: 40, color: "#9ca3af" }}>Loading...</div>;

  return (
    <div style={s.page}>
      <h1 style={s.title}>API Settings</h1>
      <p style={s.sub}>Configure LLM, voice, and API keys for the AI agent</p>

      {(msg || err) && (
        <div style={{ padding: "12px 18px", background: msg ? "#f0fdf4" : "#fef2f2", color: msg ? "#065f46" : "#dc2626", borderRadius: 12, marginBottom: 20, fontSize: 13, fontWeight: 500 }}>
          {msg || err}
        </div>
      )}

      {/* LLM Provider */}
      <div style={s.card}>
        <div style={s.cardTitle}>
          <span style={s.sectionIcon("#e0e7ff")}>🧠</span> LLM Provider
        </div>
        <div style={s.grid}>
          <div>
            <label style={s.label}>Provider (Search)</label>
            <SearchInput
              value={LLM_PROVIDERS.find(p => p.key === prov)?.label || prov}
              onChange={v => {
                const match = LLM_PROVIDERS.find(p => p.label.toLowerCase() === v.toLowerCase() || p.key === v.toLowerCase());
                if (match) setVal("llm_provider", match.key);
                else setVal("llm_provider", v);
              }}
              items={LLM_PROVIDERS.map(p => ({ name: p.key, provider: p.key, label: p.label }))}
              providerFilter={null}
              placeholder="Search LLM provider..."
            />
          </div>
          <div>
            <label style={s.label}>Model (Search)</label>
            <SearchInput
              value={settings.llm_model || ""}
              onChange={v => setVal("llm_model", v)}
              items={ALL_MODELS}
              providerFilter={prov !== "custom" ? prov : null}
              placeholder="Type to search models..."
            />
          </div>
          {prov !== "custom" && (
            <div style={{ gridColumn: "1 / -1" }}>
              <label style={s.label}>{LLM_PROVIDERS.find(p => p.key === prov)?.label || prov} API Key</label>
              <div style={{ display: "flex", gap: 8 }}>
                <input style={{ ...s.input, flex: 1 }} type="password" value={settings[`${prov}_api_key`] || ""} onChange={e => setVal(`${prov}_api_key`, e.target.value)} placeholder="sk-..." />
                <button onClick={async () => { await save(true); load(); }} disabled={saving} style={{ ...s.btn, padding: "8px 16px", fontSize: 12, background: "#d1fae5", color: "#065f46", flexShrink: 0 }}>Save Key</button>
              </div>
            </div>
          )}
          {prov === "custom" && (
            <div style={{ gridColumn: "1 / -1", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
              <div>
                <label style={s.label}>Custom API Key</label>
                <input style={s.input} type="password" value={settings.custom_llm_api_key || ""} onChange={e => setVal("custom_llm_api_key", e.target.value)} placeholder="sk-..." />
              </div>
              <div>
                <label style={s.label}>Custom Base URL</label>
                <input style={s.input} value={settings.custom_llm_base_url || ""} onChange={e => setVal("custom_llm_base_url", e.target.value)} placeholder="https://api.together.xyz/v1" />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* TTS / Voice */}
      <div style={s.card}>
        <div style={s.cardTitle}>
          <span style={s.sectionIcon("#fef3c7")}>🔊</span> Voice (TTS)
        </div>
        <div style={s.grid}>
          <div>
            <label style={s.label}>TTS Provider (Search)</label>
            <SearchInput
              value={TTS_PROVIDERS.find(p => p.key === (settings.tts_provider || "polly"))?.label || settings.tts_provider || "Amazon Polly (Free)"}
              onChange={v => {
                const match = TTS_PROVIDERS.find(p => p.label.toLowerCase() === v.toLowerCase() || p.key === v.toLowerCase());
                if (match) setVal("tts_provider", match.key);
                else setVal("tts_provider", v);
              }}
              items={TTS_PROVIDERS.map(p => ({ name: p.key, provider: p.key, label: p.label }))}
              providerFilter={null}
              placeholder="Search TTS provider..."
            />
          </div>
          <div>
            <label style={s.label}>Voice (Search)</label>
            <SearchInput
              value={settings.tts_voice || ""}
              onChange={v => setVal("tts_voice", v)}
              items={ALL_VOICES}
              providerFilter={(settings.tts_provider || "polly") !== "custom" ? (settings.tts_provider || "polly") : null}
              placeholder="Type to search voices..."
            />
          </div>
          {(settings.tts_provider || "polly") !== "polly" && (
            <div style={{ gridColumn: "1 / -1" }}>
              <label style={s.label}>{TTS_PROVIDERS.find(p => p.key === (settings.tts_provider || "polly"))?.label || "TTS"} API Key</label>
              <div style={{ display: "flex", gap: 8 }}>
                {(() => {
                  const ttsProv = settings.tts_provider || "polly";
                  const keyMap = { elevenlabs: "elevenlabs_api_key", openai_tts: "openai_api_key", deepgram_tts: "deepgram_api_key", playht: "playht_api_key", google_tts: "google_tts_api_key", azure_tts: "azure_tts_api_key", custom: "custom_tts_api_key" };
                  const key = keyMap[ttsProv] || "custom_tts_api_key";
                  return (
                    <>
                      <input style={{ ...s.input, flex: 1 }} type="password" value={settings[key] || ""} onChange={e => setVal(key, e.target.value)} placeholder="API key..." />
                      <button onClick={async () => { await save(true); load(); }} disabled={saving} style={{ ...s.btn, padding: "8px 16px", fontSize: 12, background: "#d1fae5", color: "#065f46", flexShrink: 0 }}>Save</button>
                    </>
                  );
                })()}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Active API Keys */}
      <div style={s.card}>
        <div style={s.cardTitle}>
          <span style={s.sectionIcon("#d1fae5")}>🔑</span> Active API Keys
          <span style={{ fontSize: 12, fontWeight: 400, color: "#9ca3af", marginLeft: 4 }}>({activeKeys.length} configured)</span>
        </div>
        {activeKeys.length === 0 ? (
          <div style={{ color: "#d1d5db", fontSize: 13, padding: "16px 0" }}>No API keys configured.</div>
        ) : (
          activeKeys.map(def => {
            const val = settings[def.key] || "";
            const last4 = `...${val.slice(-4)}`;
            return (
              <div key={def.key} style={s.keyRow}>
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <span style={{ fontWeight: 600, fontSize: 14, color: "#111827" }}>{def.label}</span>
                  <span style={s.badge(true)}>Active</span>
                  <span style={{ fontSize: 12, color: "#6b7280", fontFamily: "monospace" }}>{last4}</span>
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  <button onClick={() => editKey(def.key)} style={{ ...s.btn, ...s.btnGreen, padding: "5px 14px", fontSize: 11 }}>Edit</button>
                  <button onClick={() => deleteKey(def.key)} style={{ ...s.btn, ...s.btnRed, padding: "5px 14px", fontSize: 11 }}>Delete</button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add Keys */}
      <div style={s.card}>
        <div style={s.cardTitle}>
          <span style={s.sectionIcon("#ede9fe")}>➕</span> Add API Key
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px 20px" }}>
          {API_KEY_DEFS.filter(d => !activeKeys.find(a => a.key === d.key)).map(def => (
            <div key={def.key} style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <input style={{ ...s.input, flex: 1 }} type="password" placeholder={`${def.label} key...`} value={settings[def.key] || ""} onChange={e => setVal(def.key, e.target.value)} />
              <button onClick={async () => { await save(true); load(); }} disabled={saving || !settings[def.key]} style={{ ...s.btn, padding: "8px 14px", fontSize: 11, background: settings[def.key] ? "#f0fdf4" : "#f3f4f6", color: settings[def.key] ? "#16a34a" : "#9ca3af", flexShrink: 0 }}>Add</button>
            </div>
          ))}
        </div>
      </div>

      <button onClick={() => save(false)} disabled={saving} style={{ ...s.btn, ...s.btnPrimary }}>
        {saving ? "Saving..." : "Save All Settings"}
      </button>

      {editingKey && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 100 }} onClick={e => { if (e.target === e.currentTarget) setEditingKey(null); }}>
          <div style={{ background: "#fff", borderRadius: 16, padding: 32, width: "100%", maxWidth: 440, boxShadow: "0 20px 60px rgba(0,0,0,0.15)" }}>
            <h3 style={{ fontSize: 18, fontWeight: 700, marginBottom: 16 }}>Edit {API_KEY_DEFS.find(d => d.key === editingKey)?.label || editingKey}</h3>
            <input style={s.input} type="password" value={editValue} onChange={e => setEditValue(e.target.value)} placeholder="Enter new API key" />
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 16 }}>
              <button onClick={() => setEditingKey(null)} style={{ ...s.btn, background: "#f3f4f6", color: "#374151" }}>Cancel</button>
              <button onClick={saveKey} style={{ ...s.btn, ...s.btnPrimary }}>Save Key</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
