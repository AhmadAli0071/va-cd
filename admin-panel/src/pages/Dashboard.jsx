import { useState, useEffect } from "react";

const API = "/api/admin";

function api(path) {
  const token = localStorage.getItem("admin_token");
  return fetch(`${API}${path}`, {
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  }).then(r => r.ok ? r.json() : r.json().then(e => { throw new Error(e.error || "Failed"); }));
}

export default function Dashboard() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    api("/tenants/stats").then(setStats).catch(() => {});
  }, []);

  const cards = [
    { label: "Total Businesses", value: stats?.total || 0, icon: "🏢", color: "#6366f1" },
    { label: "Active", value: stats?.active || 0, icon: "✅", color: "#10b981" },
    { label: "Total Appointments", value: stats?.totalAppointments || 0, icon: "📅", color: "#f59e0b" },
    { label: "Total Calls", value: stats?.totalCalls || 0, icon: "📞", color: "#ec4899" },
  ];

  return (
    <div style={{ padding: 32 }}>
      <h1 style={{ fontSize: 24, fontWeight: 800, color: "#111827", marginBottom: 4 }}>Dashboard</h1>
      <p style={{ fontSize: 13, color: "#6b7280", marginBottom: 24 }}>Overview of your AI Agent platform</p>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: 16 }}>
        {cards.map((c, i) => (
          <div key={i} style={{
            background: "#fff", borderRadius: 12, padding: 24,
            boxShadow: "0 1px 2px rgba(0,0,0,0.04)", border: "1px solid #f3f4f6",
          }}>
            <div style={{ fontSize: 32, marginBottom: 8 }}>{c.icon}</div>
            <div style={{ fontSize: 32, fontWeight: 800, color: "#111827" }}>{c.value}</div>
            <div style={{ fontSize: 13, color: "#6b7280", marginTop: 4 }}>{c.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
