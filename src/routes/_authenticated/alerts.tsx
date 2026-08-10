import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  AlertTriangle,
  Archive,
  CalendarClock,
  Check,
  PackageX,
  RefreshCw,
  Search,
  Siren,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";

import { type Alert, type AlertType, archiveAlert, listAlerts, refreshAlerts, resolveAlert } from "@/lib/alerts-api";
import { apiErrorMessage } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/alerts")({
  head: () => ({ meta: [{ title: "Alerts — ChemSafe" }, { name: "robots", content: "noindex" }] }),
  component: AlertsPage,
});

type Kind = "expiry" | "low_stock" | "hazard";
type Severity = "Critical" | "High" | "Medium";

function kindOf(a: Alert): Kind {
  if (a.alert_type === "expired" || a.alert_type === "near_expiry") return "expiry";
  return a.alert_type;
}

function severityOf(a: AlertType): Severity {
  switch (a) {
    case "expired":
      return "Critical";
    case "low_stock":
    case "hazard":
      return "High";
    default:
      return "Medium";
  }
}

function AlertsPage() {
  const { user } = Route.useRouteContext();
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ["alerts"],
    queryFn: () => listAlerts({ archived: false }),
  });

  const [tab, setTab] = useState<"all" | Kind>("all");
  const [query, setQuery] = useState("");

  const resolveMutation = useMutation({
    mutationFn: (id: string) => resolveAlert(id),
    onSuccess: () => {
      toast.success("Alert resolved");
      qc.invalidateQueries({ queryKey: ["alerts"] });
    },
    onError: (e) => toast.error("Couldn't resolve alert", { description: apiErrorMessage(e) }),
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => archiveAlert(id),
    onSuccess: () => {
      toast.success("Alert archived");
      qc.invalidateQueries({ queryKey: ["alerts"] });
    },
    onError: (e) => toast.error("Couldn't archive alert", { description: apiErrorMessage(e) }),
  });

  const refreshMutation = useMutation({
    mutationFn: refreshAlerts,
    onSuccess: (res) => {
      toast.success("Alerts recomputed", { description: res.detail });
      qc.invalidateQueries({ queryKey: ["alerts"] });
    },
    onError: (e) => toast.error("Couldn't recompute alerts", { description: apiErrorMessage(e) }),
  });

  const alerts = data ?? [];
  const visible = alerts.filter((a) => {
    if (tab !== "all" && kindOf(a) !== tab) return false;
    if (query && !`${a.chemical_name} ${a.message}`.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  });

  const counts = {
    all: alerts.length,
    expiry: alerts.filter((a) => kindOf(a) === "expiry").length,
    low_stock: alerts.filter((a) => kindOf(a) === "low_stock").length,
    hazard: alerts.filter((a) => kindOf(a) === "hazard").length,
  };

  const iconFor = (a: Alert) => (kindOf(a) === "expiry" ? CalendarClock : kindOf(a) === "low_stock" ? PackageX : AlertTriangle);
  const toneFor = (a: Alert) => {
    const s = severityOf(a.alert_type);
    return s === "Critical"
      ? "text-critical bg-critical-soft border-critical/30"
      : s === "High"
        ? "text-hazard-foreground bg-hazard-soft border-hazard/30"
        : "text-primary bg-primary-soft border-primary/20";
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-hazard to-critical text-white shadow-soft">
            <Siren className="h-6 w-6" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-hazard-soft px-2.5 py-0.5 text-[11px] font-semibold text-hazard-foreground">
              <Sparkles className="h-3 w-3" /> Live inbox
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">Alert centre</h1>
            <p className="text-sm text-muted-foreground">Unified inbox of expiry, low-stock and hazard alerts.</p>
          </div>
        </div>
        {user.role === "administrator" && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => refreshMutation.mutate()}
            disabled={refreshMutation.isPending}
          >
            <RefreshCw className={cn("mr-1.5 h-3.5 w-3.5", refreshMutation.isPending && "animate-spin")} />
            Recompute alerts
          </Button>
        )}
      </header>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
          <TabsList>
            <TabsTrigger value="all">All <Badge variant="secondary" className="ml-2">{counts.all}</Badge></TabsTrigger>
            <TabsTrigger value="expiry">Expiry <Badge variant="secondary" className="ml-2">{counts.expiry}</Badge></TabsTrigger>
            <TabsTrigger value="low_stock">Low stock <Badge variant="secondary" className="ml-2">{counts.low_stock}</Badge></TabsTrigger>
            <TabsTrigger value="hazard">Hazard <Badge variant="secondary" className="ml-2">{counts.hazard}</Badge></TabsTrigger>
          </TabsList>
        </Tabs>
        <div className="relative ml-auto min-w-[240px] flex-1 sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search alerts…" className="pl-9" />
        </div>
      </div>

      <div className="mt-4 space-y-2">
        {isLoading ? (
          <>{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-16 w-full rounded-2xl" />)}</>
        ) : visible.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-success-soft text-success"><Check className="h-6 w-6" /></div>
            <p className="font-semibold">You're all clear</p>
            <p className="text-sm text-muted-foreground">No {tab === "all" ? "" : tab.replace("_", " ")} alerts right now.</p>
          </div>
        ) : (
          visible.map((a) => {
            const Icon = iconFor(a);
            return (
              <div key={a.id} className={cn(
                "flex flex-wrap items-center gap-4 rounded-2xl border bg-surface px-4 py-3 shadow-soft transition",
                a.resolved && "opacity-60",
              )}>
                <div className={cn("flex h-10 w-10 items-center justify-center rounded-xl border", toneFor(a))}>
                  <Icon className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-semibold">{a.chemical_name}</span>
                    <Badge variant="outline" className={cn("rounded-full text-[10px]", toneFor(a))}>{severityOf(a.alert_type)}</Badge>
                    {a.resolved && <Badge variant="secondary" className="rounded-full text-[10px]">Resolved</Badge>}
                  </div>
                  <div className="truncate text-xs text-muted-foreground">{a.message}</div>
                </div>
                <div className="flex items-center gap-2">
                  <Button asChild variant="ghost" size="sm">
                    <Link to="/inventory/$id" params={{ id: a.chemical }}>View</Link>
                  </Button>
                  {!a.resolved && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => resolveMutation.mutate(a.id)}
                      disabled={resolveMutation.isPending}
                    >
                      <Check className="mr-1 h-3.5 w-3.5" /> Resolve
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => archiveMutation.mutate(a.id)}
                    disabled={archiveMutation.isPending}
                    aria-label="Archive"
                  >
                    <Archive className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
