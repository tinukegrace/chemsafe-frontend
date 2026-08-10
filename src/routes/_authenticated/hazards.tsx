import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { AlertTriangle, ShieldAlert, ShieldCheck, Sparkles, Flame, Skull, Beaker, Leaf } from "lucide-react";

import { listChemicals } from "@/lib/chemicals-api";
import { type Chemical, HAZARD_LABELS, hazardTone, statusTone, STATUS_LABELS } from "@/lib/chemicals";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/hazards")({
  head: () => ({ meta: [{ title: "Hazards — ChemSafe" }, { name: "robots", content: "noindex" }] }),
  component: HazardsPage,
});

type Severity = "Critical" | "High" | "Medium" | "Low";

function severityFor(c: Chemical): Severity {
  if (["toxic", "reactive"].includes(c.hazard_class)) return "Critical";
  if (["flammable", "oxidizer"].includes(c.hazard_class)) return "High";
  if (["corrosive", "health"].includes(c.hazard_class)) return "Medium";
  return "Low";
}

const SEV_META: Record<Severity, { tone: string; icon: typeof Flame; desc: string }> = {
  Critical: { tone: "from-critical to-critical/70", icon: Skull, desc: "Toxic & reactive substances requiring strictest controls" },
  High: { tone: "from-hazard to-hazard/70", icon: Flame, desc: "Flammable / oxidiser risks — verify storage separation" },
  Medium: { tone: "from-primary to-primary/70", icon: Beaker, desc: "Corrosive & health hazards — PPE required" },
  Low: { tone: "from-success to-success/70", icon: Leaf, desc: "Low or non-hazardous reagents" },
};

function HazardsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["chemicals"],
    queryFn: () => listChemicals({ ordering: "name" }),
  });

  const grouped = useMemo(() => {
    const map: Record<Severity, Chemical[]> = { Critical: [], High: [], Medium: [], Low: [] };
    (data ?? []).forEach((c) => map[severityFor(c)].push(c));
    return map;
  }, [data]);

  const total = data?.length ?? 0;
  const critical = grouped.Critical.length + grouped.High.length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-critical to-hazard text-white shadow-soft">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-critical-soft px-2.5 py-0.5 text-[11px] font-semibold text-critical">
              <Sparkles className="h-3 w-3" /> Live monitoring
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">Hazard monitoring</h1>
            <p className="text-sm text-muted-foreground">Active hazards grouped by severity across the workspace.</p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-2xl border border-border bg-surface px-4 py-3 shadow-soft">
          <ShieldCheck className="h-5 w-5 text-success" />
          <div className="text-sm">
            <div className="font-semibold">{total - critical} / {total}</div>
            <div className="text-xs text-muted-foreground">Reagents within safe class</div>
          </div>
        </div>
      </header>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {(Object.keys(SEV_META) as Severity[]).map((sev) => {
          const meta = SEV_META[sev];
          const Icon = meta.icon;
          return (
            <div key={sev} className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
              <div className={cn("bg-gradient-to-br p-4 text-white", meta.tone)}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide opacity-90">{sev}</span>
                  <Icon className="h-5 w-5 opacity-90" />
                </div>
                <div className="mt-1 font-display text-3xl font-bold">{isLoading ? "—" : grouped[sev].length}</div>
              </div>
              <div className="p-4 text-xs text-muted-foreground">{meta.desc}</div>
            </div>
          );
        })}
      </div>

      <div className="mt-8 space-y-6">
        {isLoading ? (
          <Skeleton className="h-64 w-full rounded-2xl" />
        ) : (
          (Object.keys(SEV_META) as Severity[]).map((sev) => (
            grouped[sev].length > 0 && (
              <section key={sev} className="rounded-2xl border border-border bg-surface shadow-soft">
                <div className="flex items-center justify-between border-b border-border px-5 py-3">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className={cn(
                      "h-4 w-4",
                      sev === "Critical" ? "text-critical" : sev === "High" ? "text-hazard" : sev === "Medium" ? "text-primary" : "text-success",
                    )} />
                    <h2 className="font-display text-sm font-semibold uppercase tracking-wide">{sev} severity</h2>
                  </div>
                  <span className="text-xs text-muted-foreground">{grouped[sev].length} reagent{grouped[sev].length === 1 ? "" : "s"}</span>
                </div>
                <div className="divide-y divide-border">
                  {grouped[sev].map((c) => (
                    <Link key={c.id} to="/inventory/$id" params={{ id: c.id }}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 hover:bg-muted/40">
                      <div className="min-w-0">
                        <div className="font-semibold">{c.name}</div>
                        <div className="text-xs text-muted-foreground">
                          {c.cas_number ? `CAS ${c.cas_number} · ` : ""}{c.location || "Unassigned location"}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline" className={cn("rounded-full text-[11px]", hazardTone(c.hazard_class))}>
                          {HAZARD_LABELS[c.hazard_class]}
                        </Badge>
                        <Badge variant="outline" className={cn("rounded-full text-[11px]", statusTone(c.status))}>
                          {STATUS_LABELS[c.status]}
                        </Badge>
                        {c.ghs_category.slice(0, 3).map((g) => (
                          <Badge key={g} variant="secondary" className="rounded-full font-mono text-[10px]">{g}</Badge>
                        ))}
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )
          ))
        )}
      </div>
    </div>
  );
}
