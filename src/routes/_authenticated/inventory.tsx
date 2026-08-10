import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  ArrowUpDown,
  Boxes,
  Download,
  Filter,
  PlusCircle,
  Search,
  SlidersHorizontal,
} from "lucide-react";

import { listChemicals } from "@/lib/chemicals-api";
import {
  type Chemical,
  type ChemicalStatus,
  type HazardClass,
  HAZARD_LABELS,
  STATUS_LABELS,
  daysUntil,
  formatQty,
  hazardTone,
  statusTone,
} from "@/lib/chemicals";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/inventory")({
  head: () => ({
    meta: [
      { title: "Inventory — ChemSafe" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: InventoryPage,
});

const PAGE_SIZE = 10;

function InventoryPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["chemicals"],
    queryFn: () => listChemicals({ ordering: "name" }),
  });

  const [q, setQ] = useState("");
  const [hazard, setHazard] = useState<"all" | HazardClass>("all");
  const [status, setStatus] = useState<"all" | ChemicalStatus>("all");
  const [sort, setSort] = useState<"name" | "expiry" | "quantity" | "updated">("name");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    let list = data ?? [];
    const needle = q.trim().toLowerCase();
    if (needle) {
      list = list.filter(
        (c) =>
          c.name.toLowerCase().includes(needle) ||
          (c.cas_number ?? "").toLowerCase().includes(needle) ||
          (c.location ?? "").toLowerCase().includes(needle),
      );
    }
    if (hazard !== "all") list = list.filter((c) => c.hazard_class === hazard);
    if (status !== "all") list = list.filter((c) => c.status === status);
    const sorted = [...list].sort((a, b) => {
      if (sort === "name") return a.name.localeCompare(b.name);
      if (sort === "expiry")
        return (a.expiry_date ?? "9999").localeCompare(b.expiry_date ?? "9999");
      if (sort === "quantity") return Number(a.quantity) - Number(b.quantity);
      return b.updated_at.localeCompare(a.updated_at);
    });
    return sorted;
  }, [data, q, hazard, status, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const exportCsv = () => {
    const header = ["Name", "CAS", "Quantity", "Unit", "Location", "Hazard", "Status", "Expiry"];
    const rows = filtered.map((c) => [
      c.name,
      c.cas_number ?? "",
      String(c.quantity),
      c.unit,
      c.location ?? "",
      HAZARD_LABELS[c.hazard_class],
      STATUS_LABELS[c.status],
      c.expiry_date ?? "",
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `chemsafe-inventory-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
            <Boxes className="h-3.5 w-3.5" /> Chemical inventory
          </div>
          <h1 className="mt-2 font-display text-2xl font-bold sm:text-3xl">All chemicals</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Search, filter and manage every reagent across your laboratories.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={exportCsv}>
            <Download className="mr-1.5 h-4 w-4" /> Export CSV
          </Button>
          <Button asChild size="sm" className="bg-primary hover:bg-primary/90">
            <Link to="/register">
              <PlusCircle className="mr-1.5 h-4 w-4" /> Register chemical
            </Link>
          </Button>
        </div>
      </div>

      <div className="rounded-2xl border border-border bg-surface p-4 shadow-soft">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Search by name, CAS or location…"
              className="h-9 pl-9 text-sm"
            />
          </div>
          <div className="flex items-center gap-2">
            <Filter className="h-3.5 w-3.5 text-muted-foreground" />
            <Select value={hazard} onValueChange={(v) => { setHazard(v as HazardClass | "all"); setPage(1); }}>
              <SelectTrigger className="h-9 w-[160px] text-sm">
                <SelectValue placeholder="Hazard" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All hazards</SelectItem>
                {(Object.keys(HAZARD_LABELS) as HazardClass[]).map((h) => (
                  <SelectItem key={h} value={h}>
                    {HAZARD_LABELS[h]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={status} onValueChange={(v) => { setStatus(v as ChemicalStatus | "all"); setPage(1); }}>
              <SelectTrigger className="h-9 w-[150px] text-sm">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                {(Object.keys(STATUS_LABELS) as ChemicalStatus[]).map((s) => (
                  <SelectItem key={s} value={s}>
                    {STATUS_LABELS[s]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="flex items-center gap-1.5">
              <SlidersHorizontal className="h-3.5 w-3.5 text-muted-foreground" />
              <Select value={sort} onValueChange={(v) => setSort(v as typeof sort)}>
                <SelectTrigger className="h-9 w-[150px] text-sm">
                  <SelectValue placeholder="Sort" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="name">Name (A-Z)</SelectItem>
                  <SelectItem value="expiry">Expiry (soonest)</SelectItem>
                  <SelectItem value="quantity">Quantity (low-high)</SelectItem>
                  <SelectItem value="updated">Recently updated</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {(q || hazard !== "all" || status !== "all") && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
            <span>{filtered.length} of {data?.length ?? 0} match filters</span>
            <button
              onClick={() => {
                setQ("");
                setHazard("all");
                setStatus("all");
                setPage(1);
              }}
              className="ml-auto rounded-md border border-border px-2 py-0.5 hover:bg-accent"
            >
              Clear
            </button>
          </div>
        )}
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left font-medium">
                  <button
                    className="inline-flex items-center gap-1 hover:text-foreground"
                    onClick={() => setSort("name")}
                  >
                    Name <ArrowUpDown className="h-3 w-3" />
                  </button>
                </th>
                <th className="hidden px-4 py-3 text-left font-medium sm:table-cell">CAS</th>
                <th className="hidden px-4 py-3 text-left font-medium lg:table-cell">Location</th>
                <th className="px-4 py-3 text-left font-medium">Quantity</th>
                <th className="hidden px-4 py-3 text-left font-medium md:table-cell">Hazard</th>
                <th className="px-4 py-3 text-left font-medium">Status</th>
                <th className="hidden px-4 py-3 text-left font-medium xl:table-cell">Expires</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading &&
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={7} className="px-4 py-3">
                      <Skeleton className="h-8 w-full" />
                    </td>
                  </tr>
                ))}
              {!isLoading && paged.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-muted-foreground">
                    No chemicals match your filters.
                  </td>
                </tr>
              )}
              {!isLoading &&
                paged.map((c) => {
                  const days = daysUntil(c.expiry_date);
                  return (
                    <tr key={c.id} className="hover:bg-accent/40">
                      <td className="px-4 py-3">
                        <Link
                          to="/inventory/$id"
                          params={{ id: c.id }}
                          className="font-medium text-foreground hover:text-primary"
                        >
                          {c.name}
                        </Link>
                      </td>
                      <td className="hidden px-4 py-3 font-mono text-xs text-muted-foreground sm:table-cell">
                        {c.cas_number ?? "—"}
                      </td>
                      <td className="hidden px-4 py-3 text-xs text-muted-foreground lg:table-cell">
                        {c.location ?? "—"}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <span className="font-medium">{formatQty(Number(c.quantity), c.unit)}</span>
                        {c.min_stock > 0 && (
                          <span className="ml-1 text-xs text-muted-foreground">
                            / min {formatQty(Number(c.min_stock), c.unit)}
                          </span>
                        )}
                      </td>
                      <td className="hidden px-4 py-3 md:table-cell">
                        <Badge variant="outline" className={hazardTone(c.hazard_class)}>
                          {HAZARD_LABELS[c.hazard_class]}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className={statusTone(c.status)}>
                          {STATUS_LABELS[c.status]}
                        </Badge>
                      </td>
                      <td className="hidden px-4 py-3 text-xs xl:table-cell">
                        {c.expiry_date ? (
                          <div>
                            <div className="text-foreground">
                              {new Date(c.expiry_date).toLocaleDateString()}
                            </div>
                            <div
                              className={
                                days !== null && days < 0
                                  ? "text-critical"
                                  : days !== null && days <= 30
                                    ? "text-hazard-foreground"
                                    : "text-muted-foreground"
                              }
                            >
                              {days !== null && days < 0
                                ? `${-days}d ago`
                                : `${days}d remaining`}
                            </div>
                          </div>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-border bg-muted/20 px-4 py-3 text-xs text-muted-foreground">
          <div>
            Page {currentPage} of {totalPages} • {filtered.length} chemicals
          </div>
          <div className="flex gap-1.5">
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage === 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
