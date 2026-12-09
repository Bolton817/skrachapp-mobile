import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAppSession } from "@/context/app-session-context";

const BIOMETRIC_ENROLLED_KEY = "skrachart:ops-biometric-enabled";

interface OperationsPinContextValue {
  isUnlocked: boolean;
  biometricReady: boolean;
  unlock: () => void;
  lock: () => void;
  markBiometricEnrolled: () => Promise<void>;
}

const OperationsPinContext = createContext<OperationsPinContextValue | null>(null);

export function OperationsPinProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAppSession();
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [biometricReady, setBiometricReady] = useState(false);

  useEffect(() => {
    // Re-lock whenever user changes or signs out
    setIsUnlocked(false);
    if (!user) return;
    AsyncStorage.getItem(`${BIOMETRIC_ENROLLED_KEY}:${user.id}`)
      .then((val) => setBiometricReady(val === "1"))
      .catch(() => setBiometricReady(false));
  }, [user?.id]);

  const unlock = useCallback(() => setIsUnlocked(true), []);
  const lock = useCallback(() => setIsUnlocked(false), []);

  const markBiometricEnrolled = useCallback(async () => {
    if (!user) return;
    setBiometricReady(true);
    await AsyncStorage.setItem(`${BIOMETRIC_ENROLLED_KEY}:${user.id}`, "1").catch(() => {});
  }, [user]);

  const value = useMemo(
    () => ({ isUnlocked, biometricReady, unlock, lock, markBiometricEnrolled }),
    [isUnlocked, biometricReady, unlock, lock, markBiometricEnrolled]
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
