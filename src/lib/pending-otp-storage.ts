import AsyncStorage from "@react-native-async-storage/async-storage";

export const PENDING_OTP_STORAGE_KEY = "skrach_pending_otp";
export const PENDING_OTP_TTL_MS = 5 * 60 * 1000;

export interface PendingOtpState {
  email: string;
  step: "verify";
  expiresAt: number;
  name?: string;
  newsletter?: boolean;
}

export interface SavePendingOtpInput {
  email: string;
  name?: string;
  newsletter?: boolean;
  ttlMs?: number;
}

export async function savePendingOtp(input: SavePendingOtpInput): Promise<PendingOtpState> {
  const state: PendingOtpState = {
    email: input.email.trim().toLowerCase(),
    step: "verify",
    expiresAt: Date.now() + (input.ttlMs ?? PENDING_OTP_TTL_MS),
    ...(input.name?.trim() ? { name: input.name.trim() } : {}),
    ...(input.newsletter ? { newsletter: true } : {}),
  };

  try {
    await AsyncStorage.setItem(PENDING_OTP_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Non-fatal if storage is unavailable; in-memory navigation params still work
  }

  return state;
}

export async function loadPendingOtp(): Promise<PendingOtpState | null> {
  try {
    const raw = await AsyncStorage.getItem(PENDING_OTP_STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<PendingOtpState> | null;
    if (
      !parsed ||
      typeof parsed.email !== "string" ||
      !parsed.email.trim() ||
      parsed.step !== "verify" ||
      typeof parsed.expiresAt !== "number" ||
      !Number.isFinite(parsed.expiresAt)
    ) {
      await clearPendingOtp();
      return null;
    }

    if (Date.now() >= parsed.expiresAt) {
      await clearPendingOtp();
      return null;
    }

    return {
      email: parsed.email.trim().toLowerCase(),
      step: "verify",
      expiresAt: parsed.expiresAt,
      ...(typeof parsed.name === "string" && parsed.name.trim() ? { name: parsed.name.trim() } : {}),
      ...(parsed.newsletter === true ? { newsletter: true } : {}),
    };
  } catch {
    await clearPendingOtp();
    return null;
  }
}

export async function clearPendingOtp(): Promise<void> {
  try {
    await AsyncStorage.removeItem(PENDING_OTP_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

export function buildVerifyRouteParams(state: PendingOtpState): Record<string, string> {
  const params: Record<string, string> = { email: state.email };
  if (state.name) {
    params.name = state.name;
  }
  if (state.newsletter) {
    params.newsletter = "true";
  }
  return params;
}
