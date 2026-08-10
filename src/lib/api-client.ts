// Thin fetch wrapper for the Django REST API.
//
// Auth model: the access token lives ONLY in memory (this module), never in
// localStorage/sessionStorage — it's re-acquired on page load via the
// httpOnly refresh cookie (see `refreshAccessToken`). This mirrors the
// backend contract in apps.accounts.views exactly (see chemsafe_refresh
// cookie, scoped to /api/auth/, set by login/register/refresh).

const API_BASE_URL: string =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) || "http://localhost:8000";

let accessToken: string | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

export class ApiError extends Error {
  status: number;
  body: unknown;

  constructor(status: number, body: unknown, message?: string) {
    super(message || `Request failed with status ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

/** Best-effort extraction of a human-readable message from a DRF error body. */
export function apiErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    const body = err.body;
    if (typeof body === "string") return body;
    if (body && typeof body === "object") {
      const b = body as Record<string, unknown>;
      if (typeof b.detail === "string") return b.detail;
      // DRF field-error shape: { field: ["message", ...] }
      const firstField = Object.values(b).find((v) => Array.isArray(v) && v.length);
      if (Array.isArray(firstField) && typeof firstField[0] === "string") return firstField[0];
    }
    return err.message;
  }
  return err instanceof Error ? err.message : String(err);
}

let refreshPromise: Promise<boolean> | null = null;

/** Exchanges the httpOnly refresh cookie for a new access token. Coalesces
 * concurrent callers into a single in-flight request. */
export async function refreshAccessToken(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/auth/refresh/`, {
          method: "POST",
          credentials: "include",
        });
        if (!res.ok) {
          setAccessToken(null);
          return false;
        }
        const data = (await res.json()) as { access: string };
        setAccessToken(data.access);
        return true;
      } catch {
        setAccessToken(null);
        return false;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  /** Set true when `body` is already a FormData instance (file uploads). */
  isFormData?: boolean;
  /** Internal — prevents infinite refresh loops. */
  _retried?: boolean;
};

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", body, isFormData, _retried } = options;

  const headers: Record<string, string> = {};
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  if (body !== undefined && !isFormData) headers["Content-Type"] = "application/json";

  const res = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers,
    credentials: "include",
    body: body === undefined ? undefined : isFormData ? (body as FormData) : JSON.stringify(body),
  });

  // Access token expired mid-session — refresh once and retry the same call.
  if (res.status === 401 && !_retried && path !== "/api/auth/refresh/") {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      return request<T>(path, { ...options, _retried: true });
    }
  }

  if (res.status === 204) return undefined as T;

  const contentType = res.headers.get("content-type") || "";
  const data = contentType.includes("application/json") ? await res.json().catch(() => null) : null;

  if (!res.ok) {
    throw new ApiError(res.status, data, typeof data === "string" ? data : undefined);
  }

  return data as T;
}

export const apiClient = {
  get: <T>(path: string) => request<T>(path, { method: "GET" }),
  post: <T>(path: string, body?: unknown, opts?: { isFormData?: boolean }) =>
    request<T>(path, { method: "POST", body, isFormData: opts?.isFormData }),
  put: <T>(path: string, body?: unknown) => request<T>(path, { method: "PUT", body }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: "PATCH", body }),
  delete: <T>(path: string) => request<T>(path, { method: "DELETE" }),
};

/** For endpoints that return a real file (reports, exports) rather than
 * JSON. Shares the same bearer-attach + refresh-on-401 behavior as
 * request(), but returns the raw Blob and the filename the server
 * suggested via Content-Disposition, instead of trying to parse JSON. */
export async function downloadFile(
  path: string,
  _retried = false,
): Promise<{ blob: Blob; filename: string }> {
  const headers: Record<string, string> = {};
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  const res = await fetch(`${API_BASE_URL}${path}`, { headers, credentials: "include" });

  if (res.status === 401 && !_retried) {
    const refreshed = await refreshAccessToken();
    if (refreshed) return downloadFile(path, true);
  }

  if (!res.ok) {
    const contentType = res.headers.get("content-type") || "";
    const data = contentType.includes("application/json")
      ? await res.json().catch(() => null)
      : null;
    throw new ApiError(res.status, data);
  }

  const blob = await res.blob();
  const disposition = res.headers.get("content-disposition") || "";
  const match = /filename="?([^"]+)"?/.exec(disposition);
  return { blob, filename: match?.[1] ?? "download" };
}
