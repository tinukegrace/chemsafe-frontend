import { downloadFile } from "@/lib/api-client";

export type ReportCategory = "inventory" | "hazard" | "expiry" | "low_stock";
export type ReportFormat = "csv" | "pdf" | "xlsx";

/** Fetches a report from the backend (live PostgreSQL data, server-rendered
 * CSV/PDF/XLSX) and saves it via a normal browser download. */
export async function downloadReport(
  category: ReportCategory,
  format: ReportFormat,
): Promise<void> {
  const { blob, filename } = await downloadFile(`/api/reports/${category}/?type=${format}`);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
