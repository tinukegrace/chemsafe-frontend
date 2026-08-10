import { apiClient } from "@/lib/api-client";

export type LabelScanResult = {
  id: string;
  image: string;
  raw_text: string;
  name: string;
  cas_number: string;
  cas_checksum_valid: boolean | null;
  expiry_date: string | null;
  manufacturer: string;
  ghs_codes: string[];
  hazard_keywords: string[];
  /** 0-1 per field, per thesis 3.5.4 (theta = 0.80 acceptance threshold). */
  confidence: { name: number; cas_number: number; expiry_date: number };
};

/** Uploads a chemical label photo for OCR extraction. Purely assistive —
 * this never writes to the inventory; the caller shows every field for
 * human review/edit before a separate createChemical() call saves anything. */
export async function scanLabel(file: File): Promise<LabelScanResult> {
  const form = new FormData();
  form.append("image", file);
  return apiClient.post<LabelScanResult>("/api/vision/ocr-scan/", form, { isFormData: true });
}

/** Links a previously-uploaded scan to the chemical the user actually
 * saved, once they've confirmed the (possibly edited) fields — closes the
 * audit trail without letting OCR write to inventory on its own. */
export async function linkScanToChemical(scanId: string, chemicalId: string): Promise<void> {
  await apiClient.patch(`/api/vision/scans/${scanId}/link/`, { chemical_id: chemicalId });
}
