import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, setActiveUserId, type HealthResponse, type LocalUser, type RoleSummary } from "./api";

const STORAGE_KEY = "dnyansetu_active_user";

interface AppContextValue {
  user: LocalUser | null;
  loginUser: (name: string, email: string, role: "student" | "faculty") => Promise<void>;
  logoutUser: () => void;
  quickSwitchRole: (targetRole: "student" | "faculty") => Promise<void>;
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
    if (parsed?.id && (parsed.role === "student" || parsed.role === "faculty")) {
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
  const [activeRoleId, setActiveRoleId] = useState("role-backend");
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

  const loginUser = useCallback(async (name: string, email: string, role: "student" | "faculty") => {
    const res = await api.login(name, email, role);
    persistUser(res.user);
    setRefreshKey((k) => k + 1);
  }, []);

  const logoutUser = useCallback(() => {
    persistUser(null);
  }, []);

  const quickSwitchRole = useCallback(
    async (targetRole: "student" | "faculty") => {
      if (!user) return;
      const baseName = user.name.trim() || (targetRole === "faculty" ? "Teacher" : "Student");
      const baseEmail = user.email.trim();
      const res = await api.login(baseName, baseEmail, targetRole);
      persistUser(res.user);
      setRefreshKey((k) => k + 1);
    },
    [user],
  );

  // Sync user with backend on reload (if backend restarted in memory)
  useEffect(() => {
    if (user) {
      setActiveUserId(user.id);
      api.login(user.name, user.email, user.role).catch(() => {});
    }
    api.health().then(setHealth).catch(() => setHealth(null));
    loadRoles();
  }, [loadRoles, refreshKey, user?.id]);

  return (
    <AppContext.Provider
      value={{
        user,
        loginUser,
        logoutUser,
        quickSwitchRole,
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
