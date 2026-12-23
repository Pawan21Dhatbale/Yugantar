import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase";
import { fetchMe, upsertProfile } from "../lib/api";
import type { PortalType, ProfileUpsertPayload, UserProfile } from "../types/app";

interface SignUpInput {
  email: string;
  password: string;
  full_name: string;
  role: "student" | "faculty" | "hod";
  department_name?: string;
  roll_number?: string;
  designation?: string;
  graduation_year?: number;
}

interface AuthContextValue {
  supabaseConfigured: boolean;
  session: Session | null;
  profile: UserProfile | null;
  loading: boolean;
  authError: string | null;
  isFacultyRole: boolean;
  signInForPortal: (email: string, password: string, portal: PortalType) => Promise<UserProfile>;
  signUpForPortal: (
    input: SignUpInput
  ) => Promise<{ needsEmailConfirmation: boolean; profile: UserProfile | null }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function isFaculty(role?: string | null): boolean {
  return role === "faculty" || role === "hod" || role === "admin";
}

function buildFallbackProfile(session: Session): UserProfile {
  const meta = (session.user.user_metadata ?? {}) as Record<string, unknown>;
  const rawRole = String(meta.role ?? "student").toLowerCase();
  const role = rawRole === "faculty" || rawRole === "hod" ? rawRole : "student";
  const rawYear = Number(meta.graduation_year);
  return {
    id: session.user.id,
    email: session.user.email ?? null,
    full_name: typeof meta.full_name === "string" && meta.full_name.trim() ? meta.full_name.trim() : null,
    role,
    department_id: null,
    department_name:
      typeof meta.department_name === "string" && meta.department_name.trim()
        ? meta.department_name.trim()
        : null,
    roll_number:
      typeof meta.roll_number === "string" && meta.roll_number.trim()
        ? meta.roll_number.trim()
        : null,
    designation:
      typeof meta.designation === "string" && meta.designation.trim()
        ? meta.designation.trim()
        : null,
    graduation_year: Number.isInteger(rawYear) && rawYear >= 2000 ? rawYear : null,
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(supabase));
  const [authError, setAuthError] = useState<string | null>(null);

  const loadProfileForSession = useCallback(async (activeSession: Session): Promise<UserProfile> => {
    try {
      const serverProfile = await fetchMe(activeSession.access_token);
      setProfile(serverProfile);
      setAuthError(null);
      return serverProfile;
    } catch {
      const fallback = buildFallbackProfile(activeSession);
      setProfile(fallback);
      return fallback;
    }
  }, []);

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      const activeSession = data.session;
      setSession(activeSession);
      if (activeSession) {
        await loadProfileForSession(activeSession);
      } else {
        setProfile(null);
      }
      if (mounted) setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      if (nextSession) {
        await loadProfileForSession(nextSession);
      } else {
        setProfile(null);
      }
      if (mounted) setLoading(false);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [loadProfileForSession]);

  const signInForPortal = useCallback(
    async (email: string, password: string, portal: PortalType): Promise<UserProfile> => {
      if (!supabase) {
        throw new Error("Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to frontend/.env.");
      }
      setAuthError(null);
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error || !data.session) {
        throw new Error(error?.message ?? "Unable to sign in. Please verify your email and password.");
      }

      const loaded = await loadProfileForSession(data.session);
      const userIsFaculty = isFaculty(loaded.role);

      if (portal === "faculty" && !userIsFaculty) {
        await supabase.auth.signOut();
        setSession(null);
        setProfile(null);
        throw new Error(
          "This account is registered as a Student. Please switch to the Student Login portal."
        );
      }

      if (portal === "student" && userIsFaculty) {
        await supabase.auth.signOut();
        setSession(null);
        setProfile(null);
        throw new Error(
          "This account is registered under HOD & Faculty. Please switch to the HOD & Faculty Login portal."
        );
      }

      setSession(data.session);
      return loaded;
    },
    [loadProfileForSession]
  );

  const signUpForPortal = useCallback(
    async (
      input: SignUpInput
    ): Promise<{ needsEmailConfirmation: boolean; profile: UserProfile | null }> => {
      if (!supabase) {
        throw new Error("Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to frontend/.env.");
      }
      setAuthError(null);

      const { data, error } = await supabase.auth.signUp({
        email: input.email,
        password: input.password,
        options: {
          data: {
            full_name: input.full_name.trim(),
            role: input.role,
            department_name: input.department_name?.trim() || undefined,
            roll_number: input.roll_number?.trim() || undefined,
            designation: input.designation?.trim() || undefined,
            graduation_year: input.graduation_year || undefined,
          },
        },
      });

      if (error) {
        throw new Error(error.message);
      }

      if (!data.session) {
        return { needsEmailConfirmation: true, profile: null };
      }

      setSession(data.session);
      const payload: ProfileUpsertPayload = {
        full_name: input.full_name.trim(),
        role: input.role,
        department_name: input.department_name?.trim() || undefined,
        roll_number: input.roll_number?.trim() || undefined,
        designation: input.designation?.trim() || undefined,
        graduation_year: input.graduation_year || undefined,
      };
      try {
        const created = await upsertProfile(data.session.access_token, payload);
        setProfile(created);
        return { needsEmailConfirmation: false, profile: created };
      } catch {
        const loaded = await loadProfileForSession(data.session);
        return { needsEmailConfirmation: false, profile: loaded };
      }
    },
    [loadProfileForSession]
  );

  const signOut = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setProfile(null);
    setAuthError(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (session) {
      await loadProfileForSession(session);
    }
  }, [loadProfileForSession, session]);

  return (
    <AuthContext.Provider
      value={{
        supabaseConfigured: Boolean(supabase),
        session,
        profile,
        loading,
        authError,
        isFacultyRole: isFaculty(profile?.role),
        signInForPortal,
        signUpForPortal,
        signOut,
        refreshProfile,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
