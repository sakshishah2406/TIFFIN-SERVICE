import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "",
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("dabba_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// A suspended account is signed out everywhere: drop the token and land on the sign-in page with the reason.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const data = error.response?.data;
    const isLoginAttempt = String(error.config?.url || "").includes("/api/auth/login");
    if (error.response?.status === 403 && data?.code === "SUSPENDED" && !isLoginAttempt) {
      localStorage.removeItem("dabba_token");
      sessionStorage.setItem("dabba_signout_reason", data.message);
      if (window.location.pathname !== "/login") window.location.assign("/login");
    }
    return Promise.reject(error);
  },
);

export default api;
