import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { fetchMe, login as apiLogin, logout as apiLogout, type AdminSession } from "./admin-auth";

type AdminAuthValue = {
  admin: AdminSession;
  loading: boolean;
  login: (email: string, password: string, code?: string) => Promise<"ok" | "code">;
  logout: () => Promise<void>;
};

const AdminAuthContext = createContext<AdminAuthValue | null>(null);

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<AdminSession>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMe()
      .then(setAdmin)
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email: string, password: string, code?: string) => {
    const result = await apiLogin(email, password, code);
    if (result === "ok") setAdmin(await fetchMe());
    return result;
  }, []);

  const logout = useCallback(async () => {
    await apiLogout();
    setAdmin(null);
  }, []);

  return <AdminAuthContext.Provider value={{ admin, loading, login, logout }}>{children}</AdminAuthContext.Provider>;
}

export function useAdminAuth(): AdminAuthValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error("useAdminAuth must be used within an AdminAuthProvider");
  return ctx;
}
