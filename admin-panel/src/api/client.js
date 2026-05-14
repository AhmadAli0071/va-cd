const API_BASE = "/api/admin";

let token = localStorage.getItem("admin_token");
let refreshToken = localStorage.getItem("admin_refresh_token");
let isRefreshing = false;
let refreshPromise = null;

function setToken(t) {
  token = t;
  if (t) localStorage.setItem("admin_token", t);
  else localStorage.removeItem("admin_token");
}

function setRefreshToken(rt) {
  refreshToken = rt;
  if (rt) localStorage.setItem("admin_refresh_token", rt);
  else localStorage.removeItem("admin_refresh_token");
}

function getToken() {
  return token;
}

function clearTokens() {
  token = null;
  refreshToken = null;
  localStorage.removeItem("admin_token");
  localStorage.removeItem("admin_refresh_token");
}

async function tryRefresh() {
  if (!refreshToken) return false;
  if (isRefreshing) {
    try {
      await refreshPromise;
      return true;
    } catch {
      return false;
    }
  }

  isRefreshing = true;
  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) throw new Error("Refresh failed");
      const data = await res.json();
      setToken(data.token);
      setRefreshToken(data.refreshToken);
      return true;
    } catch {
      clearTokens();
      return false;
    }
  })();

  try {
    const result = await refreshPromise;
    return result;
  } finally {
    isRefreshing = false;
    refreshPromise = null;
  }
}

async function request(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...options.headers };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  let res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  let data = await res.json();

  if (res.status === 401 && refreshToken) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      headers["Authorization"] = `Bearer ${token}`;
      res = await fetch(`${API_BASE}${path}`, { ...options, headers });
      data = await res.json();
    }
  }

  if (res.status === 401) {
    clearTokens();
    window.location.href = "/login";
    throw new Error("Session expired. Please login again.");
  }

  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

// Auth
export const authAPI = {
  login: async (email, password) => {
    const data = await request("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
    if (data.token) setToken(data.token);
    if (data.refreshToken) setRefreshToken(data.refreshToken);
    return data;
  },
  me: () => request("/auth/me"),
};

// Tenants
export const tenantsAPI = {
  list: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return request(`/tenants?${q}`);
  },
  stats: () => request("/tenants/stats"),
  get: (id) => request(`/tenants/${id}`),
  create: (data) => request("/tenants", { method: "POST", body: JSON.stringify(data) }),
  update: (id, data) => request(`/tenants/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  deactivate: (id) => request(`/tenants/${id}`, { method: "DELETE" }),
};

// Twilio Numbers
export const numbersAPI = {
  list: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return request(`/twilio-numbers?${q}`);
  },
  create: (data) => request("/twilio-numbers", { method: "POST", body: JSON.stringify(data) }),
  assign: (id, tenantId) =>
    request(`/twilio-numbers/${id}/assign`, { method: "PUT", body: JSON.stringify({ tenantId }) }),
  unassign: (id) =>
    request(`/twilio-numbers/${id}/unassign`, { method: "PUT" }),
  unassignTenant: (tenantId) =>
    request(`/twilio-numbers/unassign-tenant/${tenantId}`, { method: "PUT" }),
};

// Subscriptions
export const subsAPI = {
  plans: () => request("/subscriptions/plans"),
  createPlan: (data) => request("/subscriptions/plans", { method: "POST", body: JSON.stringify(data) }),
  updatePlan: (id, data) => request(`/subscriptions/plans/${id}`, { method: "PUT", body: JSON.stringify(data) }),
  list: (params = {}) => {
    const q = new URLSearchParams(params).toString();
    return request(`/subscriptions?${q}`);
  },
  assign: (data) => request("/subscriptions/assign", { method: "POST", body: JSON.stringify(data) }),
  cancel: (id) => request(`/subscriptions/${id}/cancel`, { method: "PUT" }),
};

// Analytics
export const analyticsAPI = {
  overview: () => request("/analytics/overview"),
  tenant: (id) => request(`/analytics/tenant/${id}`),
};

export { setToken, getToken, clearTokens };
