import { apiClient } from "@/lib/api-client";

export type NotificationKind =
  | "expired"
  | "near_expiry"
  | "low_stock"
  | "hazard"
  | "incompatibility";

/** Matches apps.notifications.serializers.NotificationSerializer. */
export type Notification = {
  id: string;
  kind: NotificationKind;
  title: string;
  message: string;
  read: boolean;
  read_at: string | null;
  created_at: string;
  chemical_id: string | null;
};

export type NotificationPreferences = {
  notify_expiry: boolean;
  notify_low_stock: boolean;
  notify_hazard: boolean;
  email_enabled: boolean;
};

export async function listNotifications(): Promise<Notification[]> {
  return apiClient.get<Notification[]>("/api/notifications/");
}

export async function getUnreadCount(): Promise<number> {
  const res = await apiClient.get<{ count: number }>("/api/notifications/unread-count/");
  return res.count;
}

export async function markNotificationRead(id: string): Promise<Notification> {
  return apiClient.post<Notification>(`/api/notifications/${id}/read/`);
}

export async function markAllNotificationsRead(): Promise<{ updated: number }> {
  return apiClient.post<{ updated: number }>("/api/notifications/mark-all-read/");
}

export async function getNotificationPreferences(): Promise<NotificationPreferences> {
  return apiClient.get<NotificationPreferences>("/api/notifications/preferences/");
}

export async function updateNotificationPreferences(
  patch: Partial<NotificationPreferences>,
): Promise<NotificationPreferences> {
  return apiClient.patch<NotificationPreferences>("/api/notifications/preferences/", patch);
}
