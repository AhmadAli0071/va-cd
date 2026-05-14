import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

const links = [
  { to: "/", label: "Dashboard", icon: "📊" },
  { to: "/businesses", label: "Businesses", icon: "🏢" },
  { to: "/settings", label: "API Settings", icon: "⚙️" },
];

export default function Sidebar() {
  const { admin, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div style={{
      width: 220, minHeight: "100vh", background: "#111827", color: "#e5e7eb",
      display: "flex", flexDirection: "column", padding: "20px 0",
    }}>
      <div style={{ padding: "0 20px 24px", fontSize: 18, fontWeight: 800, color: "#fff" }}>
        VA Agent
      </div>

      <nav style={{ flex: 1 }}>
        {links.map(l => (
          <NavLink
            key={l.to}
            to={l.to}
            end={l.to === "/"}
            style={({ isActive }) => ({
              display: "flex", alignItems: "center", gap: 10, padding: "10px 20px",
              textDecoration: "none", color: isActive ? "#fff" : "#9ca3af",
              background: isActive ? "#1f2937" : "transparent",
              borderLeft: isActive ? "3px solid #6366f1" : "3px solid transparent",
              fontSize: 14, fontWeight: 500,
            })}
          >
            <span>{l.icon}</span> {l.label}
          </NavLink>
        ))}
      </nav>

      <div style={{ padding: "0 20px", borderTop: "1px solid #1f2937", paddingTop: 16 }}>
        <div style={{ fontSize: 12, color: "#6b7280", marginBottom: 8 }}>{admin?.email}</div>
        <button
          onClick={() => { logout(); navigate("/login"); }}
          style={{
            background: "none", border: "1px solid #374151", color: "#9ca3af",
            padding: "6px 14px", borderRadius: 6, cursor: "pointer", fontSize: 12,
          }}
        >
          Logout
        </button>
      </div>
    </div>
  );
}
