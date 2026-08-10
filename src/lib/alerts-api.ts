import { apiClient } from "@/lib/api-client";

export type AlertType = "expired" | "near_expiry" | "low_stock" | "hazard";

/** Matches apps.alerts.serializers.AlertSerializer exactly — read-only. */
export type Alert = {
  id: string;
  chemical: string;
  chemical_name: string;
  alert_type: AlertType;
  message: string;
  resolved: boolean;
  resolved_at: string | null;
  resolved_by: string | null;
  archived: boolean;
  created_at: string;
};

export async function listAlerts(params: { archived?: boolean } = {}): Promise<Alert[]> {
  const qs = new URLSearchParams();
  if (params.archived !== undefined) qs.set("archived", String(params.archived));
  const query = qs.toString();
  return apiClient.get<Alert[]>(`/api/alerts/${query ? `?${query}` : ""}`);
}

export async function resolveAlert(id: string): Promise<Alert> {
  return apiClient.post<Alert>(`/api/alerts/${id}/resolve/`);
}

export async function archiveAlert(id: string): Promise<Alert> {
  return apiClient.post<Alert>(`/api/alerts/${id}/archive/`);
}

/** Administrator-only — forces an immediate recompute of every alert
 * (expiry/low-stock/hazard + storage incompatibility) instead of waiting
 * for the next scheduled run of the `refresh_alerts` management command. */
export async function refreshAlerts(): Promise<{ detail: string }> {
  return apiClient.post<{ detail: string }>("/api/alerts/refresh/");
}
