export type HazardClass =
  | "none"
  | "flammable"
  | "corrosive"
  | "toxic"
  | "oxidizer"
  | "reactive"
  | "health"
  | "environmental";

export type ChemicalStatus = "active" | "expired" | "near_expiry" | "low_stock" | "archived";

/** Shape as used throughout the UI — quantity/min_stock normalized to numbers
 * (see `lib/chemicals-api.ts`, which converts them from the wire format). */
export type Chemical = {
  id: string;
  name: string;
  cas_number: string;
  quantity: number;
  unit: string;
  location: string;
  expiry_date: string | null;
  hazard_class: HazardClass;
  ghs_category: string[];
  min_stock: number;
  supplier: { name?: string; catalog?: string; lot?: string } & Record<string, unknown>;
  notes: string;
  status: ChemicalStatus;
  barcode: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export const HAZARD_LABELS: Record<HazardClass, string> = {
  none: "Non-hazardous",
  flammable: "Flammable",
  corrosive: "Corrosive",
  toxic: "Toxic",
  oxidizer: "Oxidizer",
  reactive: "Reactive",
  health: "Health hazard",
  environmental: "Environmental",
};

export const STATUS_LABELS: Record<ChemicalStatus, string> = {
  active: "Active",
  expired: "Expired",
  near_expiry: "Near expiry",
  low_stock: "Low stock",
  archived: "Archived",
};

export function statusTone(status: ChemicalStatus) {
  switch (status) {
    case "expired":
      return "bg-critical-soft text-critical border-critical/30";
    case "near_expiry":
      return "bg-hazard-soft text-hazard-foreground border-hazard/30";
    case "low_stock":
      return "bg-hazard-soft text-hazard-foreground border-hazard/30";
    case "archived":
      return "bg-muted text-muted-foreground border-border";
    default:
      return "bg-success-soft text-success border-success/30";
  }
}

export function hazardTone(h: HazardClass) {
  switch (h) {
    case "flammable":
    case "oxidizer":
      return "bg-hazard-soft text-hazard-foreground border-hazard/30";
    case "toxic":
    case "reactive":
      return "bg-critical-soft text-critical border-critical/30";
    case "corrosive":
    case "health":
      return "bg-primary-soft text-primary border-primary/20";
    case "environmental":
      return "bg-teal-soft text-teal border-teal/30";
    default:
      return "bg-muted text-muted-foreground border-border";
  }
}

export function formatQty(q: number, unit: string) {
  return `${new Intl.NumberFormat().format(q)} ${unit}`;
}

export function daysUntil(date: string | null): number | null {
  if (!date) return null;
  const d = new Date(date + "T00:00:00");
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.round((d.getTime() - now.getTime()) / 86_400_000);
}
