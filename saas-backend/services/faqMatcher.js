const Faq = require("../models/Faq");
const OpenAI = require("openai");
const { loadConfig, getActiveProvider, getActiveModel, getCustomBaseURL, getCustomAPIKey } = require("./providerConfig");

let _groq = null;

function getGroq() {
  if (!_groq) {
    const provider = getActiveProvider();
    let apiKey = provider.apiKey;
    let baseURL = provider.baseURL;

    if (!apiKey) {
      apiKey = "sk-placeholder";
    }

    if (provider.type !== "openai" && provider.type !== "cohere") {
      baseURL = getCustomBaseURL() || "https://api.deepseek.com/v1";
    }

    _groq = new OpenAI({ apiKey, baseURL });
  }
  return _groq;
}

function getModel() {
  return getActiveModel();
}

function cleanText(text) {
  if (!text) return "";
  return text.toLowerCase().replace(/[.,?!;:'"()]+/g, "").trim();
}

function tokenize(text) {
  return cleanText(text).split(/\s+/).filter(w => w.length > 2);
}

function isPartialMatch(a, b) {
  if (a === b) return true;
  if (a.length < 3 || b.length < 3) return false;
  return a.includes(b) || b.includes(a);
}

function matchScore(faq, customerTokens) {
  let score = 0;
  const questionTokens = tokenize(faq.question);

  if (faq.keywords && Array.isArray(faq.keywords)) {
    for (const ct of customerTokens) {
      for (const kw of faq.keywords) {
        const cleanKw = cleanText(kw);
        if (isPartialMatch(ct, cleanKw)) {
          score += 4;
        }
      }
    }
  }

  for (const ct of customerTokens) {
    for (const qt of questionTokens) {
      if (isPartialMatch(ct, qt)) {
        score += 2;
      }
    }
  }

  return score;
}

async function llmFindBestFaq(customerSpeech, candidateFaqs, companyName) {
  if (!candidateFaqs || candidateFaqs.length === 0) return null;

  const faqList = candidateFaqs.map((f, i) =>
    `[${i}] Q: "${f.question}" | Keywords: ${(f.keywords || []).join(", ")}`
  ).join("\n");

  try {
    const response = await getGroq().chat.completions.create({
      model: getModel(),
      messages: [
        {
          role: "system",
          content: `You are a semantic FAQ matcher for ${companyName || "a business"}.
Given a customer's speech and a list of FAQ candidates, determine which FAQ (if any) matches the customer's intent.
The customer may use different words — focus on MEANING, not exact words.
Respond ONLY with JSON: {"match": true/false, "index": <number>, "confidence": <0-100>}
If no FAQ matches the customer's intent, return {"match": false, "confidence": 0}.`,
        },
        {
          role: "user",
          content: `Customer said: "${customerSpeech}"\n\nCandidate FAQs:\n${faqList}\n\nWhich FAQ best matches? Respond with JSON.`,
        },
      ],
      temperature: 0.1,
      max_tokens: 150,
    });

    const content = response.choices[0].message.content;
    const jsonMatch = (content || "").match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;

    const parsed = JSON.parse(jsonMatch[0]);
    if (parsed.match && parsed.index >= 0 && parsed.index < candidateFaqs.length) {
      return { faq: candidateFaqs[parsed.index], score: 10, llmConfidence: parsed.confidence };
    }
    return null;
  } catch (e) {
    console.error("[faqMatcher] LLM fallback error:", e.message);
    return null;
  }
}

async function findBestFaq(tenantId, customerSpeech, companyName) {
  if (!tenantId || !customerSpeech) return null;

  const faqs = await Faq.find({ tenantId, isActive: true })
    .sort({ priority: -1 })
    .lean();

  if (!faqs || faqs.length === 0) return null;

  const customerTokens = tokenize(customerSpeech);
  if (customerTokens.length === 0) return null;

  // Detect specific service mentions (not just "services" in general)
  const specificTerms = ["gmb", "backlink", "on-page", "off-page", "onpage", "offpage", "technical",
    "keyword research", "content marketing", "local seo", "ecommerce", "e-commerce", "migration",
    "google my business", "google maps", "wavenet", "google tts", "elevenlabs", "azure"];

  const customerHasSpecific = specificTerms.some(t => customerSpeech.toLowerCase().includes(t));
  const isAskingAboutAll = /what.*service|services.*offer|services.*provide|list.*service|tell.*about.*service|all.*service/i.test(customerSpeech);

  let bestFaq = null;
  let bestScore = 0;

  for (const faq of faqs) {
    const score = matchScore(faq, customerTokens);

    // Penalize generic "what services" FAQ when customer asks about specific service
    const isGenericServiceFaq = /what services do you offer/i.test(faq.question);
    if (isGenericServiceFaq && customerHasSpecific && !isAskingAboutAll) {
      continue;
    }

    if (score > bestScore) {
      bestScore = score;
      bestFaq = faq;
    }
  }

  // High confidence: direct match (6+ means multiple keyword hits or strong overlap)
  if (bestScore >= 6) {
    return { faq: bestFaq, score: bestScore, method: "keyword" };
  }

  // Medium/low confidence: use LLM to verify
  if (bestScore >= 2) {
    // Get top 3 candidates by score
    const scored = faqs.map(f => ({ faq: f, score: matchScore(f, customerTokens) }));
    scored.sort((a, b) => b.score - a.score);
    const top3 = scored.slice(0, 3).map(s => s.faq);

    const llmResult = await llmFindBestFaq(customerSpeech, top3, companyName);
    if (llmResult) {
      return { ...llmResult, method: "llm" };
    }
    // LLM failed or said no match → fall through to null
    return null;
  }

  // No match at all
  return null;
}

module.exports = { findBestFaq, matchScore, cleanText, tokenize };
