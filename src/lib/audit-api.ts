import { apiClient } from "@/lib/api-client";

export type AuditAction = "created" | "updated" | "archived" | "restored" | "deleted";

/** Matches apps.audit.serializers.ChemicalAuditLogSerializer. Visibility is
 * enforced server-side: lab_staff see only their own actions, administrators
 * see every entry — the frontend doesn't need to (and can't) do any extra
 * filtering to enforce that. */
export type AuditLogEntry = {
  id: string;
  chemical: string | null;
  chemical_name: string;
  actor: string | null;
  actor_name: string;
  actor_email: string;
  action: AuditAction;
  /** For "updated": { field: { before, after } } for each changed field.
   * For "created"/"deleted": { created: {...} } or { deleted: {...} }, a
   * full snapshot of the chemical at that moment. See
   * apps.inventory.views.ChemicalViewSet.perform_create/update/destroy. */
  diff: Record<string, unknown>;
  created_at: string;
};

export async function listAuditLog(
  params: { chemical?: string } = {},
): Promise<AuditLogEntry[]> {
  const qs = new URLSearchParams();

  if (params.chemical) {
    qs.set("chemical", params.chemical);
  }

  const query = qs.toString();

  const response = await apiClient.get<
    | AuditLogEntry[]
    | {
        count: number;
        next: string | null;
        previous: string | null;
        results: AuditLogEntry[];
      }
  >(`/api/audit-log/${query ? `?${query}` : ""}`);

  return Array.isArray(response) ? response : response.results;
}
