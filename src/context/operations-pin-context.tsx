import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSegments } from "expo-router";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useAppSession } from "@/context/app-session-context";
import { apiFetch } from "@/lib/api-client";

const BIOMETRIC_ENROLLED_KEY = "skrachart:ops-biometric-enabled";

interface PinStatusResponse {
  hasPin: boolean;
  role: string;
  permissions?: string[];
  pinResetRequested: boolean;
}

export function isOperationsZoneSegments(segments: string[]): boolean {
  if (!segments.length) return false;
  const [root, sub] = segments;
  if (root === "ops") return true;
  if (root === "(tabs)" && sub === "ops") return true;
  return false;
}

export function isOperationsChatSegments(segments: string[]): boolean {
  return segments[0] === "ops" && segments[1] === "chat";
}

interface OperationsPinContextValue {
  isUnlocked: boolean;
  isLoading: boolean;
  hasPin: boolean | null;
  pinResetRequested: boolean;
  permissions: string[];
  biometricReady: boolean;
  unlock: () => void;
  lock: () => void;
  refreshStatus: () => Promise<void>;
  markBiometricEnrolled: () => Promise<void>;
}

const OperationsPinContext = createContext<OperationsPinContextValue | null>(null);

export function OperationsPinProvider({ children }: { children: React.ReactNode }) {
  const segments = useSegments();
  const { user, role } = useAppSession();

  const [isUnlocked, setIsUnlocked] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [hasPin, setHasPin] = useState<boolean | null>(null);
  const [pinResetRequested, setPinResetRequested] = useState(false);
  const [livePermissions, setLivePermissions] = useState<string[] | null>(null);
  const [biometricReady, setBiometricReady] = useState(false);

  const isStaff = role === "ADMIN" || role === "MANAGEMENT";

  const refreshStatus = useCallback(async () => {
    if (!user || !isStaff) {
      setIsLoading(false);
      setHasPin(null);
      setPinResetRequested(false);
      setLivePermissions(null);
      return;
    }

    try {
      setIsLoading(true);
      const data = await apiFetch<PinStatusResponse>("/api/v1/operations/pin/status");
      setHasPin(Boolean(data.hasPin));
      setPinResetRequested(Boolean(data.pinResetRequested));
      if (Array.isArray(data.permissions)) {
        setLivePermissions(data.permissions.filter((p): p is string => typeof p === "string"));
      }
    } catch {
      // Preserve last known values on transient network errors
    } finally {
      setIsLoading(false);
    }
  }, [user, isStaff]);

  useEffect(() => {
    setIsUnlocked(false);
    setLivePermissions(null);
    if (!user || !isStaff) {
      setBiometricReady(false);
      setIsLoading(false);
      setHasPin(null);
      setPinResetRequested(false);
      return;
    }

    void refreshStatus();
    AsyncStorage.getItem(`${BIOMETRIC_ENROLLED_KEY}:${user.id}`)
      .then((val) => setBiometricReady(val === "1"))
      .catch(() => setBiometricReady(false));
  }, [user?.id, isStaff, refreshStatus]);

  // Auto-lock immediately when leaving the Operations zone (matches webapp behavior)
  useEffect(() => {
    const segs = segments as string[];
    if (!segs.length || !isUnlocked) return;
    if (!isOperationsZoneSegments(segs)) {
      setIsUnlocked(false);
    }
  }, [segments, isUnlocked]);

  // Refresh live permissions & PIN status whenever entering Operations zone
  const inOpsZone = isOperationsZoneSegments(segments as string[]);
  useEffect(() => {
    if (inOpsZone && user && isStaff) {
      void refreshStatus();
    }
  }, [inOpsZone, user?.id, isStaff, refreshStatus]);

  const unlock = useCallback(() => setIsUnlocked(true), []);
  const lock = useCallback(() => setIsUnlocked(false), []);

  const markBiometricEnrolled = useCallback(async () => {
    if (!user) return;
    setBiometricReady(true);
    await AsyncStorage.setItem(`${BIOMETRIC_ENROLLED_KEY}:${user.id}`, "1").catch(() => {});
  }, [user]);

  const permissions = useMemo(
    () => livePermissions ?? user?.permissions ?? [],
    [livePermissions, user?.permissions]
  );

  const value = useMemo<OperationsPinContextValue>(
    () => ({
      isUnlocked,
      isLoading,
      hasPin,
      pinResetRequested,
      permissions,
      biometricReady,
      unlock,
      lock,
      refreshStatus,
      markBiometricEnrolled,
    }),
    [
      isUnlocked,
      isLoading,
      hasPin,
      pinResetRequested,
      permissions,
      biometricReady,
      unlock,
      lock,
      refreshStatus,
      markBiometricEnrolled,
    ]
  );

  return (
    <OperationsPinContext.Provider value={value}>
      {children}
    </OperationsPinContext.Provider>
  );
}

export function useOperationsPin(): OperationsPinContextValue {
  const ctx = useContext(OperationsPinContext);
  if (!ctx) {
    throw new Error("useOperationsPin must be used within OperationsPinProvider");
  }
  return ctx;
}
