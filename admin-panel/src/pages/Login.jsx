import { useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import { useNavigate } from "react-router-dom";

const styles = {
  container: {
    display: "flex", justifyContent: "center", alignItems: "center",
    minHeight: "100vh", backgroundColor: "#1e1b4b",
  },
  card: {
    backgroundColor: "#fff", borderRadius: 16, padding: 40, width: 400,
    boxShadow: "0 20px 60px rgba(0,0,0,0.3)",
  },
  title: { fontSize: 24, fontWeight: 800, marginBottom: 4, color: "#1e1b4b" },
  subtitle: { fontSize: 14, color: "#6b7280", marginBottom: 28 },
  input: {
    width: "100%", padding: "12px 16px", borderRadius: 10, border: "1.5px solid #e5e7eb",
    fontSize: 15, marginBottom: 16, outline: "none", boxSizing: "border-box",
  },
  btn: {
    width: "100%", padding: "14px", borderRadius: 10, border: "none",
    backgroundColor: "#4F46E5", color: "#fff", fontSize: 16, fontWeight: 600,
    cursor: "pointer", marginTop: 8,
  },
  error: { color: "#ef4444", fontSize: 13, marginBottom: 12, textAlign: "center" },
};

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email, password);
      navigate("/");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={styles.container}>
      <form style={styles.card} onSubmit={handleSubmit}>
        <h1 style={styles.title}>Super Admin</h1>
        <p style={styles.subtitle}>Sign in to manage all businesses</p>
        {error && <div style={styles.error}>{error}</div>}
        <input
          style={styles.input}
          type="email"
          placeholder="Admin Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          style={styles.input}
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <button style={styles.btn} type="submit" disabled={loading}>
          {loading ? "Signing in..." : "Sign In"}
        </button>
      </form>
    </div>
  );
}
