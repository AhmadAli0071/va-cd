import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";

const API = "/api/admin";

function api(path, options = {}) {
  const token = localStorage.getItem("admin_token");
  return fetch(`${API}${path}`, {
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...options.headers },
    ...options,
  }).then(r => r.ok ? r.json() : r.json().then(e => { throw new Error(e.error || "Failed"); }));
}

export default function BusinessDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [tenant, setTenant] = useState(null);
  const [template, setTemplate] = useState(null);
  const [numbers, setNumbers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [showUpload, setShowUpload] = useState(false);
  const [uploadText, setUploadText] = useState("");
  const [uploading, setUploading] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [editing, setEditing] = useState(false);

  useEffect(() => { load(); }, [id]);

  async function load() {
    setLoading(true);
    try {
      const [t, tp, nums] = await Promise.allSettled([
        api(`/tenants/${id}`),
        api(`/templates/${id}`),
        api("/twilio-numbers?status=available&limit=100"),
      ]);
      if (t.status === "fulfilled") setTenant(t.value.tenant || t.value);
      if (tp.status === "fulfilled" && tp.value) setTemplate(tp.value);
      if (nums.status === "fulfilled") setNumbers(nums.value.numbers || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function assignNumber(numberId) {
    try {
      await api(`/twilio-numbers/${numberId}/assign`, {
        method: "PUT",
        body: JSON.stringify({ tenantId: id }),
      });
      setMsg("Number assigned!");
      load();
    } catch (e) {
      setErr(e.message);
    }
  }

  async function unassignNumber() {
    if (!confirm("Remove number from this business?")) return;
    try {
      await api(`/twilio-numbers/unassign-tenant/${id}`, { method: "PUT" });
      setMsg("Number unassigned");
      load();
    } catch (e) {
      setErr(e.message);
    }
  }

  async function deleteBusiness() {
    if (!confirm("Delete this business? All access will be revoked.")) return;
    try {
      await api(`/tenants/${id}`, { method: "DELETE" });
      navigate("/businesses");
    } catch (e) {
      setErr(e.message);
    }
  }

  async function toggleActive() {
    try {
      await api(`/tenants/${id}`, {
        method: "PUT",
        body: JSON.stringify({ isActive: !tenant.isActive }),
      });
      setMsg(`Business ${tenant.isActive ? "deactivated" : "activated"}`);
      load();
    } catch (e) { setErr(e.message); }
  }

  async function changePlan(plan) {
    try {
      await api(`/tenants/${id}`, { method: "PUT", body: JSON.stringify({ plan }) });
      setMsg("Plan updated");
      load();
    } catch (e) { setErr(e.message); }
  }

  function handleFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => setUploadText(ev.target.result || "");
    reader.readAsText(file);
  }

  async function uploadTemplate() {
    if (!uploadText.trim()) return setErr("Paste or select business info");
    setUploading(true);
    try {
      await api(`/templates/${id}`, {
        method: "POST",
        body: JSON.stringify({ text: uploadText }),
      });
      setUploadText("");
      setShowUpload(false);
      setMsg("Business template uploaded!");
      load();
    } catch (e) {
      setErr(e.message);
    } finally {
      setUploading(false);
    }
  }

  function openEdit() {
    const t = template || {};
    setEditForm({
      businessName: t.businessName || "",
      businessType: t.businessType || "",
      contactInfo: t.contactInfo || "",
      email: t.email || "",
      website: t.website || "",
      location: t.location || "",
      workingHours: t.workingHours || "",
      serviceAreas: (t.serviceAreas || []).join(", "),
      services: (t.services || []).join(", "),
      whatWeOffer: t.whatWeOffer || "",
      targetKeywords: (t.keywords || []).join(", "),
      reviews: t.reviews || "",
      verification: t.verification || "",
      competitors: t.competitors || "",
      googleMaps: t.googleMaps || "",
      yelp: t.yelp || "",
      homeAdvisor: t.homeAdvisor || "",
    });
    setShowEdit(true);
  }

  async function saveProfile() {
    setEditing(true);
    try {
      await api(`/templates/${id}`, {
        method: "POST",
        body: JSON.stringify({
          text: [
            `name: ${editForm.businessName}`,
            `type: ${editForm.businessType}`,
            `contact: ${editForm.contactInfo}`,
            `email: ${editForm.email}`,
            `website: ${editForm.website}`,
            `location: ${editForm.location}`,
            `hours: ${editForm.workingHours}`,
            `services: ${editForm.services}`,
            `serviceAreas: ${editForm.serviceAreas}`,
            `whatWeOffer: ${editForm.whatWeOffer}`,
            `keywords: ${editForm.targetKeywords}`,
            `reviews: ${editForm.reviews}`,
            `verification: ${editForm.verification}`,
            `competitors: ${editForm.competitors}`,
            `googleMaps: ${editForm.googleMaps}`,
            `yelp: ${editForm.yelp}`,
            `homeAdvisor: ${editForm.homeAdvisor}`,
          ].join("\n"),
        }),
      });
      setShowEdit(false);
      setMsg("Profile updated!");
      load();
    } catch (e) {
      setErr(e.message);
    } finally {
      setEditing(false);
    }
  }

  const s = {
    page: { padding: 32, maxWidth: 1100 },
    header: { display: "flex", alignItems: "center", gap: 16, marginBottom: 24, flexWrap: "wrap" },
    back: { background: "none", border: "none", color: "#6366f1", cursor: "pointer", fontSize: 14 },
    title: { fontSize: 24, fontWeight: 800, color: "#111827" },
    card: { background: "#fff", borderRadius: 12, padding: 24, marginBottom: 16, boxShadow: "0 1px 2px rgba(0,0,0,0.04)", border: "1px solid #f3f4f6" },
    cardTitle: { fontSize: 14, fontWeight: 700, color: "#374151", marginBottom: 16, borderBottom: "1px solid #f3f4f6", paddingBottom: 10 },
    grid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))", gap: "10px 24px" },
    label: { fontSize: 11, color: "#9ca3af", fontWeight: 600, textTransform: "uppercase", marginBottom: 2 },
    value: { fontSize: 14, color: "#111827", wordBreak: "break-word" },
    badge: (bg, c) => ({ display: "inline-block", padding: "3px 10px", borderRadius: 20, fontSize: 11, fontWeight: 600, background: bg, color: c, marginRight: 6, marginBottom: 6 }),
    tag: { display: "inline-block", padding: "4px 10px", borderRadius: 6, fontSize: 12, background: "#f3f4f6", color: "#374151", marginRight: 6, marginBottom: 6 },
    empty: { color: "#d1d5db", fontSize: 13, fontStyle: "italic" },
    faq: { padding: "12px 16px", background: "#f9fafb", borderRadius: 8, marginBottom: 8 },
    faqQ: { fontSize: 13, fontWeight: 600, color: "#111827", marginBottom: 4 },
    faqA: { fontSize: 13, color: "#4b5563" },
    btn: { padding: "8px 16px", borderRadius: 8, border: "none", cursor: "pointer", fontSize: 13, fontWeight: 600 },
    btnOutline: { padding: "8px 16px", borderRadius: 8, border: "1px solid #d1d5db", background: "#fff", cursor: "pointer", fontSize: 13 },
    btnPrimary: { background: "#6366f1", color: "#fff" },
    btnDanger: { background: "#fef2f2", color: "#ef4444", border: "1px solid #fecaca" },
    select: { padding: "8px 12px", borderRadius: 8, border: "1px solid #e5e7eb", fontSize: 13, background: "#fff" },
    textarea: { width: "100%", minHeight: 300, padding: 16, borderRadius: 12, border: "1px solid #e5e7eb", fontSize: 13, fontFamily: "monospace", outline: "none", resize: "vertical" },
    modal: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 100 },
    modalCard: { background: "#fff", borderRadius: 16, padding: 32, width: "100%", maxWidth: 640, maxHeight: "90vh", overflow: "auto" },
  };

  if (loading) return <div style={{ padding: 40, color: "#9ca3af" }}>Loading...</div>;
  if (!tenant) return <div style={{ padding: 40, color: "#ef4444" }}>Business not found</div>;

  const t = template || {};

  return (
    <div style={s.page}>
      {(msg || err) && (
        <div style={{ padding: 12, background: msg ? "#f0fdf4" : "#fef2f2", color: msg ? "#065f46" : "#dc2626", borderRadius: 10, marginBottom: 16, fontSize: 13, display: "flex", justifyContent: "space-between" }}>
          <span>{msg || err}</span>
          <button onClick={() => { setMsg(""); setErr(""); }} style={{ background: "none", border: "none", cursor: "pointer", fontWeight: 600, fontSize: 16 }}>x</button>
        </div>
      )}

      <div style={s.header}>
        <button style={s.back} onClick={() => navigate("/businesses")}>&larr; Back</button>
        <h1 style={s.title}>{tenant.companyName}</h1>
        <span style={s.badge(tenant.isActive ? "#d1fae5" : "#fee2e2", tenant.isActive ? "#065f46" : "#991b1b")}>
          {tenant.isActive ? "Active" : "Inactive"}
        </span>
        {tenant.forwardingEnabled && <span style={s.badge("#e0e7ff", "#3730a3")}>AI Active</span>}
      </div>

      {/* Actions */}
      <div style={{ ...s.card, display: "flex", gap: 12, flexWrap: "wrap", alignItems: "center" }}>
        <button style={s.btnOutline} onClick={toggleActive}>{tenant.isActive ? "Deactivate" : "Activate"}</button>
        <select style={s.select} value={tenant.plan} onChange={e => changePlan(e.target.value)}>
          <option value="free">Free</option>
          <option value="pro">Pro</option>
          <option value="enterprise">Enterprise</option>
        </select>
        <button style={s.btnOutline} onClick={() => setShowUpload(true)}>📄 Upload Business Doc</button>
        <button style={{ ...s.btn, ...s.btnDanger, marginLeft: "auto" }} onClick={deleteBusiness}>🗑 Delete Business</button>
      </div>

      {/* Phone Number */}
      <div style={s.card}>
        <div style={s.cardTitle}>Phone Number</div>
        <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          {tenant.twilioPhoneNumber ? (
            <>
              <span style={s.badge("#e0e7ff", "#3730a3")}>{tenant.twilioPhoneNumber}</span>
              <button style={s.btnOutline} onClick={unassignNumber}>Unassign</button>
            </>
          ) : (
            <>
              <span style={{ fontSize: 13, color: "#9ca3af" }}>No number assigned</span>
              {numbers.length > 0 && (
                <select style={s.select} onChange={e => { if (e.target.value) assignNumber(e.target.value); }} defaultValue="">
                  <option value="" disabled>Assign a number...</option>
                  {numbers.map(n => (
                    <option key={n._id} value={n._id}>{n.phoneNumber}</option>
                  ))}
                </select>
              )}
              {numbers.length === 0 && <span style={{ fontSize: 12, color: "#f59e0b" }}>No available numbers. Add numbers first.</span>}
            </>
          )}
        </div>
      </div>

      {/* Account Info */}
      <div style={s.card}>
        <div style={s.cardTitle}>Account Info</div>
        <div style={s.grid}>
          <div><div style={s.label}>Owner</div><div style={s.value}>{tenant.ownerName || "-"}</div></div>
          <div><div style={s.label}>Email</div><div style={s.value}>{tenant.ownerEmail || "-"}</div></div>
          <div><div style={s.label}>Plan</div><div style={s.value}>{tenant.plan?.toUpperCase()}</div></div>
          <div><div style={s.label}>Owner Phone</div><div style={s.value}>{tenant.ownerPhoneNumber || "-"}</div></div>
          <div><div style={s.label}>AI Forwarding</div><div style={s.value}>{tenant.forwardingEnabled ? "ON" : "OFF"}</div></div>
          <div><div style={s.label}>Total Calls</div><div style={s.value}>{tenant.stats?.totalCalls || 0}</div></div>
          <div><div style={s.label}>Appointments</div><div style={s.value}>{tenant.stats?.totalAppointments || 0}</div></div>
        </div>
      </div>

      {/* Business Profile */}
      <div style={s.card}>
        <div style={{ ...s.cardTitle, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span>Business Profile {!t.businessName && <span style={{ color: "#9ca3af", fontWeight: 400, fontSize: 12 }}>(Not filled)</span>}</span>
          <button onClick={openEdit} style={{ ...s.btn, padding: "4px 14px", fontSize: 11, background: "#e0e7ff", color: "#3730a3" }}>Edit</button>
        </div>
        <div style={s.grid}>
          <div><div style={s.label}>Name</div><div style={s.value}>{t.businessName || "-"}</div></div>
          <div><div style={s.label}>Category</div><div style={s.value}>{t.businessType || "-"}</div></div>
          <div><div style={s.label}>Phone</div><div style={s.value}>{t.contactInfo || "-"}</div></div>
          <div><div style={s.label}>Email</div><div style={s.value}>{t.email || "-"}</div></div>
          <div><div style={s.label}>Website</div><div style={s.value}>{t.website || "-"}</div></div>
          <div><div style={s.label}>Hours</div><div style={s.value}>{t.workingHours || "-"}</div></div>
          <div><div style={s.label}>Location</div><div style={s.value}>{t.location || "-"}</div></div>
          <div><div style={s.label}>Reviews</div><div style={s.value}>{t.reviews || "-"}</div></div>
          <div><div style={s.label}>Verification</div><div style={s.value}>{t.verification || "-"}</div></div>
        </div>
      </div>

      {/* Services */}
      <div style={s.card}>
        <div style={s.cardTitle}>Services</div>
        {t.services?.length > 0 ? <div>{t.services.map((sv, i) => <span key={i} style={s.tag}>{sv}</span>)}</div> : <div style={s.empty}>No services</div>}
        {t.serviceAreas?.length > 0 && <div style={{ marginTop: 12 }}><div style={s.label}>Service Areas</div><div>{t.serviceAreas.map((a, i) => <span key={i} style={s.tag}>{a}</span>)}</div></div>}
        {t.whatWeOffer && <div style={{ marginTop: 12 }}><div style={s.label}>What We Offer</div><div style={s.value}>{t.whatWeOffer}</div></div>}
      </div>

      {/* Keywords */}
      <div style={s.card}>
        <div style={s.cardTitle}>Target Keywords</div>
        {t.keywords?.length > 0 ? <div>{t.keywords.map((k, i) => <span key={i} style={s.tag}>{k}</span>)}</div> : <div style={s.empty}>No keywords</div>}
      </div>

      {/* FAQs */}
      <div style={s.card}>
        <div style={s.cardTitle}>FAQs {t.faqs?.length > 0 && <span style={{ fontWeight: 400, fontSize: 12, color: "#6b7280" }}>({t.faqs.length})</span>}</div>
        {t.faqs?.length > 0 ? t.faqs.map((f, i) => (
          <div key={i} style={s.faq}>
            <div style={s.faqQ}>Q: {f.question}</div>
            <div style={s.faqA}>A: {f.answer}</div>
          </div>
        )) : <div style={s.empty}>No FAQs</div>}
      </div>

      {/* Upload Modal */}
      {showUpload && (
        <div style={s.modal} onClick={e => { if (e.target === e.currentTarget) setShowUpload(false); }}>
          <div style={s.modalCard}>
            <h2 style={{ fontSize: 20, fontWeight: 800, marginBottom: 8, color: "#111827" }}>Upload Business Document</h2>
            <p style={{ fontSize: 13, color: "#6b7280", marginBottom: 16 }}>Upload a .txt file with business info, services, keywords & FAQs. This data helps the AI agent answer customer questions.</p>

            <label style={{ ...s.btnOutline, cursor: "pointer", display: "inline-block", marginBottom: 12 }}>
              📎 Choose .txt File
              <input type="file" accept=".txt" onChange={handleFile} style={{ display: "none" }} />
            </label>

            <textarea
              style={s.textarea}
              placeholder={`# Business Profile\nname: Ahmad's Digital Agency\ntype: Digital Marketing\ndescription: We provide SEO and marketing services.\nkeywords: SEO, marketing, Google Ads\nhours: 9 AM to 6 PM\n\n# Services\n- SEO Optimization\n- Social Media Management\n\n# FAQs\nQ: What services do you offer?\nA: SEO, social media, Google Ads, web development.`}
              value={uploadText}
              onChange={e => setUploadText(e.target.value)}
            />

            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 16 }}>
              <button onClick={() => setShowUpload(false)} style={{ ...s.btnOutline, background: "#f3f4f6", border: "none" }}>Cancel</button>
              <button onClick={uploadTemplate} disabled={uploading} style={{ ...s.btn, ...s.btnPrimary }}>
                {uploading ? "Uploading..." : "Upload & Save"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Profile Modal */}
      {showEdit && (
        <div style={s.modal} onClick={e => { if (e.target === e.currentTarget) setShowEdit(false); }}>
          <div style={{ ...s.modalCard, maxWidth: 700, maxHeight: "85vh" }}>
            <h2 style={{ fontSize: 20, fontWeight: 800, marginBottom: 16, color: "#111827" }}>Edit Business Profile</h2>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              {[
                ["businessName", "Business Name"],
                ["businessType", "Category"],
                ["contactInfo", "Phone"],
                ["email", "Email"],
                ["website", "Website"],
                ["location", "Address"],
                ["workingHours", "Business Hours"],
                ["serviceAreas", "Service Areas (comma)"],
                ["services", "Services (comma)"],
                ["whatWeOffer", "What We Offer"],
                ["targetKeywords", "Keywords (comma)"],
                ["reviews", "Reviews"],
                ["verification", "Verification"],
                ["competitors", "Competitors"],
                ["googleMaps", "Google Maps URL"],
                ["yelp", "Yelp URL"],
                ["homeAdvisor", "Home Advisor URL"],
              ].map(([key, label]) => (
                <div key={key} style={{ gridColumn: ["whatWeOffer", "targetKeywords", "services", "serviceAreas"].includes(key) ? "1 / -1" : "auto" }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: "#374151", marginBottom: 4 }}>{label}</div>
                  {["whatWeOffer"].includes(key) ? (
                    <textarea
                      style={{ width: "100%", padding: "8px 12px", borderRadius: 8, border: "1px solid #e5e7eb", fontSize: 13, outline: "none", resize: "vertical", minHeight: 60 }}
                      value={editForm[key] || ""}
                      onChange={e => setEditForm({ ...editForm, [key]: e.target.value })}
                    />
                  ) : (
                    <input
                      style={{ width: "100%", padding: "8px 12px", borderRadius: 8, border: "1px solid #e5e7eb", fontSize: 13, outline: "none" }}
                      value={editForm[key] || ""}
                      onChange={e => setEditForm({ ...editForm, [key]: e.target.value })}
                    />
                  )}
                </div>
              ))}
            </div>
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 16 }}>
              <button onClick={() => setShowEdit(false)} style={{ ...s.btnOutline, background: "#f3f4f6", border: "none" }}>Cancel</button>
              <button onClick={saveProfile} disabled={editing} style={{ ...s.btn, ...s.btnPrimary }}>
                {editing ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
