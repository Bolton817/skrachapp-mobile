import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { authClient } from "@/lib/auth-client";
import {
  registerDeviceForPushNotifications,
  unregisterDevicePushToken,
} from "@/lib/push-notifications";
import { queryClient } from "@/lib/query-client";
import type { SessionUser, UserRole } from "@/types/api";

const VALID_ROLES = new Set<UserRole>(["USER", "STUDENT", "ARTIST", "MANAGEMENT", "ADMIN"]);

function normalizeRole(value: unknown): UserRole {
  if (typeof value === "string" && VALID_ROLES.has(value as UserRole)) {
    return value as UserRole;
  }
  return "USER";
}

interface AppSessionContextValue {
  user: SessionUser | null;
  role: UserRole;
  isAuthenticated: boolean;
  isPending: boolean;
  /** Optional dev preview override for verifying role-based navigation before Stage 3 login */
  previewRole: UserRole | null;
  setPreviewRole: (role: UserRole | null) => void;
  refreshSession: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AppSessionContext = createContext<AppSessionContextValue | null>(null);

export function AppSessionProvider({ children }: { children: React.ReactNode }) {
  const sessionState = authClient.useSession();
  const [previewRole, setPreviewRole] = useState<UserRole | null>(null);

  const user = useMemo<SessionUser | null>(() => {
    const rawUser = sessionState.data?.user as Record<string, unknown> | undefined;
    if (!rawUser || typeof rawUser.id !== "string") return null;

    return {
      id: rawUser.id,
      name: typeof rawUser.name === "string" ? rawUser.name : "Skrach Art Member",
      email: typeof rawUser.email === "string" ? rawUser.email : "",
      image: typeof rawUser.image === "string" ? rawUser.image : null,
      role: normalizeRole(rawUser.role),
      status: typeof rawUser.status === "string" ? rawUser.status : "ACTIVE",
      permissions: Array.isArray(rawUser.permissions)
        ? rawUser.permissions.filter((p): p is string => typeof p === "string")
        : [],
    };
  }, [sessionState.data]);

  const role: UserRole = user ? user.role : previewRole ?? "USER";

  const refreshSession = useCallback(async () => {
    await sessionState.refetch();
  }, [sessionState]);

  useEffect(() => {
    if (user && user.status === "ACTIVE") {
      void registerDeviceForPushNotifications();
    }
  }, [user?.id, user?.status]);

  const signOut = useCallback(async () => {
    try {
      await unregisterDevicePushToken();
      await authClient.signOut();
    } finally {
      setPreviewRole(null);
      queryClient.clear();
    }
  }, []);

  const value = useMemo<AppSessionContextValue>(
    () => ({
      user,
      role,
      isAuthenticated: Boolean(user),
      isPending: sessionState.isPending,
      previewRole,
      setPreviewRole,
      refreshSession,
      signOut,
    }),
    [user, role, sessionState.isPending, previewRole, refreshSession, signOut]
  );

  return <AppSessionContext.Provider value={value}>{children}</AppSessionContext.Provider>;
}

export function useAppSession(): AppSessionContextValue {
  const ctx = useContext(AppSessionContext);
  if (!ctx) {
    throw new Error("useAppSession must be used within an AppSessionProvider");
  }
  return ctx;
}
