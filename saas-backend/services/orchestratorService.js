const fs = require("fs");
const path = require("path");
const BusinessTemplate = require("../models/BusinessTemplate");
const Faq = require("../models/Faq");
const Tenant = require("../models/Tenant");

const ORCHESTRATION_DIR = path.join(__dirname, "..", "orchestration");

if (!fs.existsSync(ORCHESTRATION_DIR)) {
  fs.mkdirSync(ORCHESTRATION_DIR, { recursive: true });
}

function getFilePath(tenantId) {
  return path.join(ORCHESTRATION_DIR, `${tenantId}.json`);
}

async function generateOrchestration(tenantId) {
  const [template, faqs, tenant] = await Promise.all([
    BusinessTemplate.findOne({ tenantId }).lean(),
    Faq.find({ tenantId, isActive: true }).lean(),
    Tenant.findById(tenantId).select("companyName ownerName ownerEmail twilioPhoneNumber ownerPhoneNumber forwardingEnabled settings").lean(),
  ]);

  const orchestration = {
    tenantId: tenantId.toString(),
    generatedAt: new Date().toISOString(),

    business: {
      name: template?.businessName || tenant?.companyName || "",
      owner: tenant?.ownerName || "",
      email: template?.email || tenant?.ownerEmail || "",
      type: template?.businessType || "",
      description: template?.description || "",
      contact: template?.contactInfo || "",
      website: template?.website || "",
      location: template?.location || "",
      hours: template?.workingHours || "",
      serviceAreas: template?.serviceAreas || [],
      whatWeOffer: template?.whatWeOffer || "",
    },

    services: template?.services || [],

    keywords: template?.keywords || [],

    faqs: (faqs || []).map(f => ({
      question: f.question,
      answer: f.answer,
      keywords: f.keywords || [],
      category: f.category || "general",
    })),

    settings: tenant?.settings || {},

    forwarding: {
      enabled: tenant?.forwardingEnabled || false,
      ownerPhone: tenant?.ownerPhoneNumber || "",
      twilioPhone: tenant?.twilioPhoneNumber || "",
    },
  };

  const filePath = getFilePath(tenantId);
  fs.writeFileSync(filePath, JSON.stringify(orchestration, null, 2));
  console.log(`[Orchestrator] Generated: ${filePath}`);
  return orchestration;
}

function readOrchestration(tenantId) {
  const filePath = getFilePath(tenantId);
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (e) {
    console.error(`[Orchestrator] Read error for ${tenantId}:`, e.message);
    return null;
  }
}

function deleteOrchestration(tenantId) {
  const filePath = getFilePath(tenantId);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
    console.log(`[Orchestrator] Deleted: ${filePath}`);
  }
}

// Regenerate all orchestrations (call on startup or via admin)
async function regenerateAll() {
  const tenants = await Tenant.find({ isActive: true }).select("_id").lean();
  let count = 0;
  for (const t of tenants) {
    try {
      await generateOrchestration(t._id);
      count++;
    } catch (e) {
      console.error(`[Orchestrator] Failed for ${t._id}:`, e.message);
    }
  }
  console.log(`[Orchestrator] Regenerated ${count} orchestrations`);
  return count;
}

module.exports = { generateOrchestration, readOrchestration, deleteOrchestration, regenerateAll, getFilePath };
