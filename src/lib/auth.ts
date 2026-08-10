import { apiClient, ApiError, getAccessToken, refreshAccessToken, setAccessToken } from "@/lib/api-client";

export type Role = "administrator" | "lab_staff";

/** Matches apps.accounts.serializers.UserSerializer — a user's own profile. */
export type CurrentUser = {
  id: string;
  email: string;
  full_name: string;
  department: string;
  phone: string;
  role: Role;
};

/** Matches apps.accounts.serializers.AdminUserSerializer — the admin directory row. */
export type AdminUser = CurrentUser & {
  is_active: boolean;
  date_joined: string;
};

type TokenResponse = { access: string; user: CurrentUser };

export async function login(email: string, password: string): Promise<CurrentUser> {
  const data = await apiClient.post<TokenResponse>("/api/auth/login/", { email, password });
  setAccessToken(data.access);
  return data.user;
}

export async function register(payload: {
  email: string;
  password: string;
  full_name: string;
  department?: string;
  role: Role;
}): Promise<CurrentUser> {
  const data = await apiClient.post<TokenResponse>("/api/auth/register/", payload);
  setAccessToken(data.access);
  return data.user;
}

export async function logout(): Promise<void> {
  try {
    await apiClient.post("/api/auth/logout/");
  } finally {
    setAccessToken(null);
  }
}

export async function getMe(): Promise<CurrentUser> {
  return apiClient.get<CurrentUser>("/api/auth/me/");
}

export async function updateMe(patch: Partial<Pick<CurrentUser, "full_name" | "department" | "phone">>) {
  return apiClient.patch<CurrentUser>("/api/auth/me/", patch);
}

export async function changePassword(newPassword: string): Promise<void> {
  await apiClient.post("/api/auth/change-password/", { new_password: newPassword });
}

export async function requestPasswordReset(email: string): Promise<void> {
  await apiClient.post("/api/auth/password-reset/", { email });
}

export async function confirmPasswordReset(payload: {
  uid: string;
  token: string;
  password: string;
}): Promise<void> {
  await apiClient.post("/api/auth/password-reset/confirm/", payload);
}

export async function listUsers(): Promise<AdminUser[]> {
  return apiClient.get<AdminUser[]>("/api/auth/users/");
}

export async function updateUserRole(userId: string, role: Role): Promise<AdminUser> {
  return apiClient.patch<AdminUser>(`/api/auth/users/${userId}/role/`, { role });
}

/**
 * Resolves the current session for route guards (called from `beforeLoad`,
 * outside the React tree). If we don't yet hold an access token in memory
 * (e.g. a fresh page load) it first tries the httpOnly refresh cookie.
 * Returns null if there is no valid session at all.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  if (!getAccessToken()) {
    const refreshed = await refreshAccessToken();
    if (!refreshed) return null;
  }
  try {
    return await getMe();
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) return null;
    throw err;
  }
}
