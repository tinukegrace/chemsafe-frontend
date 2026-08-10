import { apiClient, ApiError } from "@/lib/api-client";
import type { Chemical } from "@/lib/chemicals";

/** Raw wire shape from DRF — DecimalField serializes as a string by default
 * (no COERCE_DECIMAL_TO_STRING override on the backend), everything else
 * matches `Chemical` as-is. */
type ChemicalDTO = Omit<Chemical, "quantity" | "min_stock"> & {
  quantity: string;
  min_stock: string;
};

function asStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value as string[];
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      /* fall through */
    }
  }
  return [];
}

function asObject(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (parsed && typeof parsed === "object") return parsed;
    } catch {
      /* fall through */
    }
  }
  return {};
}

function normalize(dto: ChemicalDTO): Chemical {
  return {
    ...dto,
    quantity: Number(dto.quantity),
    min_stock: Number(dto.min_stock),
    ghs_category: asStringArray(dto.ghs_category),
    supplier: asObject(dto.supplier),
  };
}

export type ChemicalListParams = {
  search?: string;
  hazard_class?: HazardClassFilter;
  status?: string;
  ordering?: string;
};
type HazardClassFilter = Chemical["hazard_class"];

export async function listChemicals(params: ChemicalListParams = {}): Promise<Chemical[]> {
  const qs = new URLSearchParams();
  if (params.search) qs.set("search", params.search);
  if (params.hazard_class) qs.set("hazard_class", params.hazard_class);
  if (params.status) qs.set("status", params.status);
  if (params.ordering) qs.set("ordering", params.ordering);
  const query = qs.toString();
  const data = await apiClient.get<ChemicalDTO[]>(`/api/chemicals/${query ? `?${query}` : ""}`);
  return data.map(normalize);
}

export async function getChemical(id: string): Promise<Chemical> {
  const dto = await apiClient.get<ChemicalDTO>(`/api/chemicals/${id}/`);
  return normalize(dto);
}

export type ChemicalWritePayload = {
  name: string;
  cas_number?: string;
  quantity: number;
  unit: string;
  location?: string;
  expiry_date?: string | null;
  hazard_class: Chemical["hazard_class"];
  ghs_category?: string[];
  min_stock?: number;
  supplier?: Record<string, unknown>;
  notes?: string;
  barcode?: string;
};

export async function createChemical(payload: ChemicalWritePayload): Promise<Chemical> {
  const dto = await apiClient.post<ChemicalDTO>("/api/chemicals/", payload);
  return normalize(dto);
}

export async function updateChemical(id: string, payload: Partial<ChemicalWritePayload>): Promise<Chemical> {
  const dto = await apiClient.patch<ChemicalDTO>(`/api/chemicals/${id}/`, payload);
  return normalize(dto);
}

export async function deleteChemical(id: string): Promise<void> {
  await apiClient.delete(`/api/chemicals/${id}/`);
}

/** Barcode-assisted inventory identification (Phase 5). Looks up a
 * client-decoded barcode against this system's own registered chemicals
 * only — no external product/CAS lookup service. Returns null (not a
 * thrown error) when nothing is registered under that code, since "not
 * found" is an expected, normal outcome here, not a failure. */
export async function lookupChemicalByBarcode(code: string): Promise<Chemical | null> {
  try {
    const dto = await apiClient.get<ChemicalDTO>(`/api/chemicals/lookup-barcode/?code=${encodeURIComponent(code)}`);
    return normalize(dto);
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}
