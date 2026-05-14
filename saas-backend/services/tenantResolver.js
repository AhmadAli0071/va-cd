const Tenant = require("../models/Tenant");

/**
 * Resolve which tenant owns an incoming Twilio phone number.
 * Called on every voice webhook to determine business context.
 * Caches tenant lookup for performance.
 */
const tenantCache = new Map();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

async function resolveTenantByPhone(toNumber) {
  if (!toNumber) return null;

  // Check cache first
  const cached = tenantCache.get(toNumber);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.tenantId;
  }

  // Normalize the number (remove +, spaces)
  const normalized = toNumber.replace(/[+\s\-()]/g, "");

  let tenant = await Tenant.findOne({
    twilioPhoneNumber: { $regex: normalized.slice(-10) },
    isActive: true,
  }).select("_id companyName twilioPhoneNumber settings ownerEmail forwardingEnabled ownerPhoneNumber").lean();

  if (!tenant) {
    // Try exact match
    tenant = await Tenant.findOne({
      twilioPhoneNumber: toNumber,
      isActive: true,
    }).select("_id companyName twilioPhoneNumber settings ownerEmail forwardingEnabled ownerPhoneNumber").lean();
  }

  if (tenant) {
    tenantCache.set(toNumber, { tenantId: tenant, timestamp: Date.now() });
    return tenant;
  }

  return null;
}

/**
 * Clear cache entry (when tenant changes number)
 */
function clearTenantCache(toNumber) {
  tenantCache.delete(toNumber);
}

/**
 * Middleware: Resolve tenant from Twilio webhook request
 * Attaches tenant + settings to req for subsequent use
 */
async function resolveTenant(req, res, next) {
  try {
    const { To } = req.body;
    const tenant = await resolveTenantByPhone(To);

    if (!tenant) {
      // No tenant found — still respond gracefully
      req.tenant = null;
      req.tenantId = null;
      return next();
    }

    req.tenant = tenant;
    req.tenantId = tenant._id.toString();
    next();
  } catch (err) {
    console.error("Tenant resolution error:", err);
    req.tenant = null;
    req.tenantId = null;
    next();
  }
}

module.exports = { resolveTenantByPhone, resolveTenant, clearTenantCache };
