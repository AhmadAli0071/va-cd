const express = require("express");
const router = express.Router();
const BusinessTemplate = require("../../models/BusinessTemplate");
const { adminAuth, superAdminOnly } = require("../../middleware/adminAuth");
const { generateOrchestration } = require("../../services/orchestratorService");

router.use(adminAuth);

function parseTemplateText(text) {
  const result = {
    businessName: "",
    businessType: "",
    description: "",
    keywords: [],
    services: [],
    workingHours: "",
    location: "",
    contactInfo: "",
    faqs: [],
  };

  const sections = text.split(/^#+\s*/m);
  let currentSection = "";

  for (const section of sections) {
    const lines = section.trim().split("\n");
    if (lines.length === 0) continue;

    const firstLine = lines[0].toLowerCase().trim();

    if (firstLine.includes("business") || firstLine.includes("profile")) {
      currentSection = "profile";
    } else if (firstLine.includes("service")) {
      currentSection = "services";
    } else if (firstLine.includes("faq")) {
      currentSection = "faqs";
    } else if (firstLine.includes("keyword")) {
      currentSection = "keywords";
    } else {
      currentSection = "profile";
    }

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;

      // Skip section headers
      if (/^#+\s/.test(trimmed)) continue;

      // Key-value pairs
      const kvMatch = trimmed.match(/^(\w[\w\s]*?)\s*[:=-]\s*(.+)$/i);
      if (kvMatch) {
        const key = kvMatch[1].toLowerCase().trim();
        const value = kvMatch[2].trim();

        switch (key) {
          case "name":
          case "business name":
          case "company name":
            if (!result.businessName) result.businessName = value;
            break;
          case "type":
          case "business type":
          case "category":
            result.businessType = value;
            break;
          case "description":
          case "about":
          case "detail":
            result.description = result.description ? result.description + " " + value : value;
            break;
          case "hours":
          case "working hours":
          case "timing":
            result.workingHours = value;
            break;
          case "location":
          case "address":
            result.location = value;
            break;
          case "contact":
          case "phone":
          case "contact info":
            result.contactInfo = value;
            break;
          case "keywords":
          case "tags":
            result.keywords.push(...value.split(/[,;]+/).map(k => k.trim()).filter(Boolean));
            break;
          case "q":
          case "question":
            result.faqs.push({ question: value, answer: "", keywords: [] });
            break;
          case "a":
          case "answer":
            if (result.faqs.length > 0) {
              result.faqs[result.faqs.length - 1].answer = value;
            }
            break;
          case "services":
            result.services.push(...value.split(/[,;]+/).map(s => s.trim()).filter(Boolean));
            break;
        }
      }
      // Service list items (- or * prefix)
      else if (/^[-*]\s+/.test(trimmed) && currentSection === "services") {
        const svc = trimmed.replace(/^[-*]\s+/, "").trim();
        if (svc) result.services.push(svc);
      }
      // FAQ Q&A continuation
      else if (currentSection === "faqs" && result.faqs.length > 0) {
        const last = result.faqs[result.faqs.length - 1];
        if (!last.answer && !/^Q\s*[:.-]\s*/i.test(trimmed)) {
          last.answer = trimmed;
        }
      }
    }
  }

  // Parse inline FAQ Q: and A: patterns
  const faqBlocks = text.split(/\n(?=Q\s*[:.-]\s*)/im);
  for (const block of faqBlocks) {
    const qMatch = block.match(/^Q\s*[:.-]\s*(.+)$/im);
    const aMatch = block.match(/^A\s*[:.-]\s*(.+)$/im);
    if (qMatch && aMatch) {
      const q = qMatch[1].trim();
      const a = aMatch[1].trim();
      const kwMatch = block.match(/^keywords?\s*[:.-]\s*(.+)$/im);
      const kws = kwMatch ? kwMatch[1].split(/[,;]+/).map(k => k.trim()).filter(Boolean) : [];
      if (!result.faqs.find(f => f.question === q)) {
        result.faqs.push({ question: q, answer: a, keywords: kws });
      }
    }
  }

  return result;
}

router.get("/:tenantId", async (req, res) => {
  try {
    const template = await BusinessTemplate.findOne({ tenantId: req.params.tenantId }).lean();
    res.json(template || null);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch template." });
  }
});

router.post("/:tenantId", superAdminOnly, async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || typeof text !== "string" || !text.trim()) {
      return res.status(400).json({ error: "Text content is required." });
    }

    const parsed = parseTemplateText(text);
    if (!parsed.businessName) {
      return res.status(400).json({
        error: "Could not find business name. Use 'name: Your Business' in your file.",
      });
    }

    const template = await BusinessTemplate.findOneAndUpdate(
      { tenantId: req.params.tenantId },
      {
        tenantId: req.params.tenantId,
        businessName: parsed.businessName,
        businessType: parsed.businessType,
        description: parsed.description,
        keywords: [...new Set(parsed.keywords)],
        services: [...new Set(parsed.services)],
        workingHours: parsed.workingHours,
        location: parsed.location,
        contactInfo: parsed.contactInfo,
        faqs: parsed.faqs,
        rawContent: text,
        llmEnhanced: false,
      },
      { upsert: true, new: true }
    );

    generateOrchestration(req.params.tenantId).catch(() => {});

    res.json({ template, parsed });
  } catch (err) {
    console.error("Template upload error:", err);
    res.status(500).json({ error: "Failed to save template." });
  }
});

router.delete("/:tenantId", superAdminOnly, async (req, res) => {
  try {
    await BusinessTemplate.findOneAndDelete({ tenantId: req.params.tenantId });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Failed." });
  }
});

module.exports = router;
