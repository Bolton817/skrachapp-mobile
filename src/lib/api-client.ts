import { Platform } from "react-native";
import { authClient } from "@/lib/auth-client";
import { APP_CONFIG } from "@/lib/config";

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly details?: unknown;

  constructor(status: number, message: string, code?: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type UnauthorizedListener = () => void;
let unauthorizedListener: UnauthorizedListener | null = null;

export function setUnauthorizedListener(listener: UnauthorizedListener | null) {
  unauthorizedListener = listener;
}

export interface ApiRequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  skipAuth?: boolean;
}

/**
 * Typed REST client talking directly to the shared Skrachart Next.js backend.
 * Injects the Better Auth Expo SecureStore session cookie automatically.
 */
export async function apiFetch<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const url = path.startsWith("http")
    ? path
    : `${APP_CONFIG.apiBaseUrl}${path.startsWith("/") ? path : `/${path}`}`;

  const headers: Record<string, string> = {
    Accept: "application/json",
    ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
    ...options.headers,
  };

  const isWeb = Platform.OS === "web";

  if (!options.skipAuth && !isWeb) {
    const clientWithCookie = authClient as typeof authClient & {
      getCookie?: () => Promise<string> | string;
    };
    const cookie = clientWithCookie.getCookie
      ? await clientWithCookie.getCookie()
      : "";
    if (cookie) {
      headers.Cookie = cookie;
    }
  }

  const response = await fetch(url, {
    method: options.method ?? "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    // Web preview uses browser cookies (credentials: include); native sends manual SecureStore Cookie header
    credentials: isWeb ? "include" : "omit",
    signal: options.signal,
  });

  const text = await response.text();
  let parsed: unknown = null;
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { raw: text };
    }
  }

  if (!response.ok) {
    const errObj = (parsed ?? {}) as { error?: string; message?: string; code?: string };
    const message =
      errObj.error || errObj.message || `Request failed with status ${response.status}`;

    if (response.status === 401 && !options.skipAuth && unauthorizedListener) {
      unauthorizedListener();
    }

    throw new ApiError(response.status, message, errObj.code, parsed);
  }

  return parsed as T;
}
