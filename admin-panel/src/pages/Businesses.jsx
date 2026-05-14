import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";

const API = "/api/admin";

function api(path, options = {}) {
  const token = localStorage.getItem("admin_token");
  return fetch(`${API}${path}`, {
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...options.headers },
    ...options,
  }).then(r => r.ok ? r.json() : r.json().then(e => { throw new Error(e.error || "Failed"); }));
}

export default function Businesses() {
  const navigate = useNavigate();
  const [tenants, setTenants] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ companyName: "", ownerName: "", ownerEmail: "", password: "", plan: "free" });

  useEffect(() => { load(); }, [search]);

  async function load() {
    setLoading(true);
    try {
      const p = new URLSearchParams();
      if (search) p.set("search", search);
      const [d, s] = await Promise.all([
        api(`/tenants?${p}`),
        api("/tenants/stats"),
      ]);
      setTenants(d.tenants || []);
      setStats(s);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }

  async function addBusiness() {
    if (!form.companyName || !form.ownerEmail || !form.password) {
      return setError("Company name, email, and password are required");
    }
    setSaving(true);
    setError("");
    try {
      await api("/tenants", {
        method: "POST",
        body: JSON.stringify({
          companyName: form.companyName,
          ownerName: form.ownerName,
          ownerEmail: form.ownerEmail,
          ownerPassword: form.password,
          plan: form.plan,
        }),
      });
      setShowAdd(false);
      setForm({ companyName: "", ownerName: "", ownerEmail: "", password: "", plan: "free" });
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  const s = {
    page: { padding: 32, maxWidth: 1100 },
    header: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 },
    title: { fontSize: 24, fontWeight: 800, color: "#111827" },
    sub: { fontSize: 13, color: "#6b7280", marginBottom: 24 },
    search: { width: "100%", padding: "10px 16px", borderRadius: 10, border: "1px solid #d1d5db", fontSize: 14, outline: "none", marginBottom: 20 },
    card: { background: "#fff", borderRadius: 12, padding: 20, marginBottom: 10, boxShadow: "0 1px 2px rgba(0,0,0,0.04)", cursor: "pointer", border: "1px solid #f3f4f6" },
    name: { fontSize: 16, fontWeight: 700, color: "#111827" },
    email: { fontSize: 13, color: "#6b7280" },
    meta: { display: "flex", gap: 10, marginTop: 8, flexWrap: "wrap" },
    badge: (bg, c) => ({ padding: "3px 10px", borderRadius: 20, fontSize: 11, fontWeight: 600, background: bg, color: c }),
    btn: { padding: "10px 20px", borderRadius: 10, border: "none", cursor: "pointer", fontWeight: 600, fontSize: 14 },
    btnPrimary: { background: "#6366f1", color: "#fff" },
    statCard: { background: "#fff", borderRadius: 12, padding: 20, boxShadow: "0 1px 2px rgba(0,0,0,0.04)", border: "1px solid #f3f4f6" },
    statNum: { fontSize: 28, fontWeight: 800, color: "#111827" },
    statLabel: { fontSize: 12, color: "#6b7280", marginTop: 4 },
    modal: { position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", display: "flex", justifyContent: "center", alignItems: "center", zIndex: 100 },
    modalCard: { background: "#fff", borderRadius: 16, padding: 32, width: "100%", maxWidth: 480, boxShadow: "0 20px 60px rgba(0,0,0,0.15)" },
    input: { width: "100%", padding: "10px 14px", borderRadius: 10, border: "1px solid #e5e7eb", fontSize: 14, outline: "none", marginBottom: 12 },
    select: { width: "100%", padding: "10px 14px", borderRadius: 10, border: "1px solid #e5e7eb", fontSize: 14, background: "#fff", marginBottom: 12 },
    label: { fontSize: 13, fontWeight: 600, color: "#374151", marginBottom: 4, display: "block" },
  };

  return (
    <div style={s.page}>
      <div style={s.header}>
        <div>
          <h1 style={s.title}>Businesses</h1>
          <p style={s.sub}>All registered businesses using the AI agent</p>
        </div>
        <button onClick={() => { setError(""); setShowAdd(true); }} style={{ ...s.btn, ...s.btnPrimary }}>
          + Add Business
        </button>
      </div>

      {stats && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 12, marginBottom: 24 }}>
          <div style={s.statCard}><div style={s.statNum}>{stats.total}</div><div style={s.statLabel}>Total</div></div>
          <div style={s.statCard}><div style={s.statNum}>{stats.active || 0}</div><div style={s.statLabel}>Active</div></div>
          <div style={s.statCard}><div style={s.statNum}>{stats.totalAppointments || 0}</div><div style={s.statLabel}>Appointments</div></div>
          <div style={s.statCard}><div style={s.statNum}>{stats.totalCalls || 0}</div><div style={s.statLabel}>Calls</div></div>
        </div>
      )}

      <input style={s.search} placeholder="Search businesses..." value={search} onChange={e => setSearch(e.target.value)} />

      {loading ? <div style={{ textAlign: "center", padding: 40, color: "#9ca3af" }}>Loading...</div>
      : tenants.length === 0 ? <div style={{ textAlign: "center", padding: 40, color: "#9ca3af" }}>No businesses</div>
      : tenants.map(t => (
        <div key={t._id} style={s.card} onClick={() => navigate(`/businesses/${t._id}`)}>
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <div>
              <div style={s.name}>{t.companyName}</div>
              <div style={s.email}>{t.ownerEmail} · {t.ownerName}</div>
            </div>
            <div style={{ textAlign: "right" }}>
              <span style={s.badge(t.isActive ? "#d1fae5" : "#fee2e2", t.isActive ? "#065f46" : "#991b1b")}>
                {t.isActive ? "Active" : "Inactive"}
              </span>
              <div style={{ fontSize: 12, color: "#9ca3af", marginTop: 4 }}>{t.plan?.toUpperCase()}</div>
            </div>
          </div>
          <div style={s.meta}>
            {t.twilioPhoneNumber && <span style={s.badge("#e0e7ff", "#3730a3")}>{t.twilioPhoneNumber}</span>}
            {t.forwardingEnabled && <span style={s.badge("#d1fae5", "#065f46")}>AI Active</span>}
          </div>
        </div>
      ))}

      {showAdd && (
        <div style={s.modal} onClick={e => { if (e.target === e.currentTarget) setShowAdd(false); }}>
          <div style={s.modalCard}>
            <h2 style={{ fontSize: 20, fontWeight: 800, marginBottom: 20, color: "#111827" }}>Add Business</h2>
            {error && <div style={{ padding: 10, background: "#fef2f2", color: "#dc2626", borderRadius: 8, marginBottom: 12, fontSize: 13 }}>{error}</div>}
            <label style={s.label}>Company Name *</label>
            <input style={s.input} value={form.companyName} onChange={e => setForm({ ...form, companyName: e.target.value })} placeholder="Business name" />
            <label style={s.label}>Owner Name</label>
            <input style={s.input} value={form.ownerName} onChange={e => setForm({ ...form, ownerName: e.target.value })} placeholder="Owner full name" />
            <label style={s.label}>Email *</label>
            <input style={s.input} value={form.ownerEmail} onChange={e => setForm({ ...form, ownerEmail: e.target.value })} placeholder="owner@business.com" type="email" />
            <label style={s.label}>Password *</label>
            <input style={s.input} value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} placeholder="Min 6 characters" type="password" />
            <label style={s.label}>Plan</label>
            <select style={s.select} value={form.plan} onChange={e => setForm({ ...form, plan: e.target.value })}>
              <option value="free">Free</option>
              <option value="pro">Pro</option>
              <option value="enterprise">Enterprise</option>
            </select>
            <div style={{ display: "flex", gap: 10, justifyContent: "flex-end", marginTop: 8 }}>
              <button onClick={() => setShowAdd(false)} style={{ ...s.btn, background: "#f3f4f6", color: "#374151" }}>Cancel</button>
              <button onClick={addBusiness} disabled={saving} style={{ ...s.btn, ...s.btnPrimary }}>
                {saving ? "Creating..." : "Create Business"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
