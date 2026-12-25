import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, setActiveUserId, type HealthResponse, type LocalUser, type RegisterPayload, type RoleSummary } from "./api";

const STORAGE_KEY = "dnyansetu_active_user";

interface AppContextValue {
  user: LocalUser | null;
  loginUser: (email: string) => Promise<LocalUser>;
  registerUser: (payload: RegisterPayload) => Promise<LocalUser>;
  logoutUser: () => void;
  roles: RoleSummary[];
  activeRoleId: string;
  setActiveRoleId: (id: string) => void;
  selectedSkillForVerify: string | null;
  setSelectedSkillForVerify: (skillId: string | null) => void;
  health: HealthResponse | null;
  refreshKey: number;
  refreshAll: () => void;
  loadRoles: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function readStoredUser(): LocalUser | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocalUser;
    if (parsed?.id && parsed?.email && (parsed.role === "student" || parsed.role === "faculty")) {
      setActiveUserId(parsed.id);
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<LocalUser | null>(() => readStoredUser());
  const [roles, setRoles] = useState<RoleSummary[]>([]);
  const [activeRoleId, setActiveRoleId] = useState("role-fullstack");
  const [selectedSkillForVerify, setSelectedSkillForVerify] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const loadRoles = useCallback(async () => {
    try {
      const resp = await api.listRoles();
      setRoles(resp.items);
      if (resp.items.length > 0 && !resp.items.some((r) => r.id === activeRoleId)) {
        setActiveRoleId(resp.items[0].id);
      }
    } catch {
      // backend offline — handled gracefully
    }
  }, [activeRoleId]);

  const refreshAll = useCallback(() => {
    setRefreshKey((k) => k + 1);
  }, []);

  const persistUser = (u: LocalUser | null) => {
    setUser(u);
    if (u) {
      setActiveUserId(u.id);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(u));
    } else {
      setActiveUserId("");
      localStorage.removeItem(STORAGE_KEY);
    }
  };

  const loginUser = useCallback(async (email: string) => {
    const res = await api.login(email.trim());
    persistUser(res.user);
    setRefreshKey((k) => k + 1);
    return res.user;
  }, []);

  const registerUser = useCallback(async (payload: RegisterPayload) => {
    const res = await api.register({
      ...payload,
      full_name: payload.full_name.trim(),
      email: payload.email.trim(),
      department: payload.department?.trim() || undefined,
      roll_number: payload.roll_number?.trim() || undefined,
    });
    persistUser(res.user);
    setRefreshKey((k) => k + 1);
    return res.user;
  }, []);

  const logoutUser = useCallback(() => {
    persistUser(null);
  }, []);

  useEffect(() => {
    if (user?.email) {
      setActiveUserId(user.id);
      api.login(user.email).catch(() => {
        // Re-hydrate custom-email registered user across serverless cold starts
        api
          .register({
            full_name: user.name,
            email: user.email,
            role: user.role,
            department: user.department ?? undefined,
            roll_number: user.roll_number ?? undefined,
          })
          .catch(() => {});
      });
    }
    api.health().then(setHealth).catch(() => setHealth(null));
    loadRoles();
  }, [loadRoles, refreshKey, user?.id]);

  return (
    <AppContext.Provider
      value={{
        user,
        loginUser,
        registerUser,
        logoutUser,
        roles,
        activeRoleId,
        setActiveRoleId,
        selectedSkillForVerify,
        setSelectedSkillForVerify,
        health,
        refreshKey,
        refreshAll,
        loadRoles,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useAppContext must be used inside AppProvider");
  return ctx;
}
