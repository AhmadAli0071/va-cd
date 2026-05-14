const express = require("express");
const router = express.Router();
const Faq = require("../../models/Faq");
const { adminAuth, superAdminOnly } = require("../../middleware/adminAuth");
const { paginate } = require("../../utils/helpers");
const { generateOrchestration } = require("../../services/orchestratorService");

router.use(adminAuth);

router.get("/by-tenant/:tenantId", async (req, res) => {
  try {
    const { category, search, page = 1, limit = 50 } = req.query;
    const filter = { tenantId: req.params.tenantId, isActive: true };

    if (category) filter.category = category;
    if (search) {
      filter.$or = [
        { question: { $regex: search, $options: "i" } },
        { answer: { $regex: search, $options: "i" } },
        { keywords: { $regex: search, $options: "i" } },
      ];
    }

    const { skip, limit: lmt, page: pg } = paginate(page, limit);
    const [faqs, total] = await Promise.all([
      Faq.find(filter).sort({ priority: -1, createdAt: -1 }).skip(skip).limit(lmt).lean(),
      Faq.countDocuments(filter),
    ]);

    res.json({ faqs, total, page: pg, limit: lmt, totalPages: Math.ceil(total / lmt) });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch FAQs." });
  }
});

router.post("/by-tenant/:tenantId", superAdminOnly, async (req, res) => {
  try {
    const { question, answer, keywords, category, priority } = req.body;
    if (!question || !answer) {
      return res.status(400).json({ error: "Question and answer are required." });
    }

    const faq = await Faq.create({
      tenantId: req.params.tenantId,
      question: question.trim(),
      answer: answer.trim(),
      keywords: Array.isArray(keywords) ? keywords : [],
      category: category || "general",
      priority: parseInt(priority) || 0,
    });

    generateOrchestration(req.params.tenantId).catch(() => {});

    res.status(201).json(faq);
  } catch (err) {
    res.status(500).json({ error: "Failed to create FAQ." });
  }
});

router.put("/:id", superAdminOnly, async (req, res) => {
  try {
    const { question, answer, keywords, category, priority, isActive } = req.body;
    const updates = {};

    if (question !== undefined) updates.question = question.trim();
    if (answer !== undefined) updates.answer = answer.trim();
    if (keywords !== undefined) updates.keywords = Array.isArray(keywords) ? keywords : [];
    if (category !== undefined) updates.category = category;
    if (priority !== undefined) updates.priority = parseInt(priority) || 0;
    if (isActive !== undefined) updates.isActive = isActive;

    const faq = await Faq.findByIdAndUpdate(req.params.id, { $set: updates }, { new: true });
    if (!faq) return res.status(404).json({ error: "FAQ not found." });

    generateOrchestration(faq.tenantId).catch(() => {});

    res.json(faq);
  } catch (err) {
    res.status(500).json({ error: "Failed to update FAQ." });
  }
});

router.delete("/:id", superAdminOnly, async (req, res) => {
  try {
    const faq = await Faq.findByIdAndDelete(req.params.id);
    if (!faq) return res.status(404).json({ error: "FAQ not found." });

    generateOrchestration(faq.tenantId).catch(() => {});

    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete FAQ." });
  }
});

router.post("/bulk/:tenantId", superAdminOnly, async (req, res) => {
  try {
    const { text, category } = req.body;
    if (!text || typeof text !== "string" || !text.trim()) {
      return res.status(400).json({ error: "Text content is required." });
    }

    const parsed = parseFaqText(text, category || "general");
    if (parsed.length === 0) {
      return res.status(400).json({ error: "No valid Q&A pairs found. Use Q: and A: format." });
    }

    const docs = parsed.map(faq => ({
      tenantId: req.params.tenantId,
      question: faq.question,
      answer: faq.answer,
      keywords: faq.keywords || [],
      category: faq.category || category || "general",
      priority: faq.priority || 0,
    }));

    const created = await Faq.insertMany(docs);

    generateOrchestration(req.params.tenantId).catch(() => {});

    res.status(201).json({ count: created.length, faqs: created });
  } catch (err) {
    console.error("Bulk FAQ error:", err);
    res.status(500).json({ error: "Failed to import FAQs." });
  }
});

function parseFaqText(text, defaultCategory) {
  const faqs = [];
  const blocks = text.split(/\n\s*\n/);

  for (const block of blocks) {
    const lines = block.trim().split("\n");
    let question = "";
    let answer = "";
    let keywords = [];
    let category = defaultCategory;

    for (const line of lines) {
      const trimmed = line.trim();
      if (/^Q\s*[:.-]\s*/i.test(trimmed)) {
        question = trimmed.replace(/^Q\s*[:.-]\s*/i, "").trim();
      } else if (/^A\s*[:.-]\s*/i.test(trimmed)) {
        answer = trimmed.replace(/^A\s*[:.-]\s*/i, "").trim();
      } else if (/^(question|que?)\s*[:.-]\s*/i.test(trimmed)) {
        question = trimmed.replace(/^(question|que?)\s*[:.-]\s*/i, "").trim();
      } else if (/^(answer|ans)\s*[:.-]\s*/i.test(trimmed)) {
        answer = trimmed.replace(/^(answer|ans)\s*[:.-]\s*/i, "").trim();
      } else if (/^(keywords?|kw|tags?)\s*[:.-]\s*/i.test(trimmed)) {
        keywords = trimmed.replace(/^(keywords?|kw|tags?)\s*[:.-]\s*/i, "").split(/[,;]+/).map(k => k.trim()).filter(Boolean);
      } else if (/^(category|cat|type)\s*[:.-]\s*/i.test(trimmed)) {
        category = trimmed.replace(/^(category|cat|type)\s*[:.-]\s*/i, "").trim().toLowerCase();
      } else if (question && !answer) {
        answer = trimmed;
      } else if (!question && trimmed) {
        question = trimmed;
      }
    }

    if (question && answer) {
      faqs.push({ question, answer, keywords, category });
    }
  }

  return faqs;
}

module.exports = router;
