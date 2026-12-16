import { createContext, useContext, useEffect, useMemo, useState } from "react";
import api from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("dabba_token");
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get("/api/auth/me")
      .then((res) => setUser(res.data.user))
      .catch(() => localStorage.removeItem("dabba_token"))
      .finally(() => setLoading(false));
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      async login(identifier, password) {
        const { data } = await api.post("/api/auth/login", { identifier, email: identifier, password });
        localStorage.setItem("dabba_token", data.token);
        setUser(data.user);
        return data.user;
      },
      async register(payload) {
        const { data } = await api.post("/api/auth/register", payload);
        localStorage.setItem("dabba_token", data.token);
        setUser(data.user);
        return data.user;
      },
      async refresh() {
        const { data } = await api.get("/api/auth/me");
        setUser(data.user);
        return data;
      },
      logout() {
        localStorage.removeItem("dabba_token");
        setUser(null);
      },
    }),
    [user, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  return useContext(AuthContext);
}
