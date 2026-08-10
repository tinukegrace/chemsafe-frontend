import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowUpRight,
  Boxes,
  FileScan,
  FlaskConical,
  PackageX,
  QrCode,
  ShieldAlert,
  Siren,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { listChemicals } from "@/lib/chemicals-api";
import {
  type Chemical,
  HAZARD_LABELS,
  STATUS_LABELS,
  daysUntil,
  hazardTone,
  statusTone,
} from "@/lib/chemicals";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [{ title: "Dashboard — ChemSafe" }, { name: "robots", content: "noindex" }],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard", "chemicals"],
    queryFn: () => listChemicals({ ordering: "-updated_at" }),
  });

  const chemicals = data ?? [];
  const total = chemicals.length;
  const active = chemicals.filter((c) => c.status === "active").length;
  const expired = chemicals.filter((c) => c.status === "expired").length;
  const nearExpiry = chemicals.filter((c) => c.status === "near_expiry").length;
  const lowStock = chemicals.filter((c) => c.status === "low_stock").length;
  const alerts = expired + nearExpiry + lowStock;
  const healthScore = total === 0 ? 100 : Math.round((active / total) * 100);

  const byHazard = Object.entries(
    chemicals.reduce<Record<string, number>>((acc, c) => {
      acc[c.hazard_class] = (acc[c.hazard_class] ?? 0) + 1;
      return acc;
    }, {}),
  ).map(([k, value]) => ({
    name: HAZARD_LABELS[k as keyof typeof HAZARD_LABELS] ?? k,
    key: k,
    value,
  }));

  const hazardColorFor = (k: string) => {
    switch (k) {
      case "flammable":
      case "oxidizer":
        return "var(--color-hazard)";
      case "toxic":
      case "reactive":
        return "var(--color-critical)";
      case "corrosive":
      case "health":
        return "var(--color-primary)";
      case "environmental":
        return "var(--color-teal)";
      default:
        return "var(--color-muted-foreground)";
    }
  };

  const statusBars = (["active", "near_expiry", "low_stock", "expired", "archived"] as const).map(
    (s) => ({
      name: STATUS_LABELS[s],
      key: s,
      count: chemicals.filter((c) => c.status === s).length,
    }),
  );

  const trend = buildTrend(chemicals);

  const recent = chemicals.slice(0, 6);
  const attention = chemicals
    .filter((c) => c.status !== "active" && c.status !== "archived")
    .slice(0, 5);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
            <Activity className="h-3.5 w-3.5" /> Live overview
          </div>
          <h1 className="mt-2 font-display text-2xl font-bold sm:text-3xl">Laboratory dashboard</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Real-time chemical inventory, hazard status and alert health across your labs.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to="/scan">
              <QrCode className="mr-1.5 h-4 w-4" /> Scan
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/ocr">
              <FileScan className="mr-1.5 h-4 w-4" /> OCR upload
            </Link>
          </Button>
          <Button asChild size="sm" className="bg-primary hover:bg-primary/90">
            <Link to="/register">
              <FlaskConical className="mr-1.5 h-4 w-4" /> Register chemical
            </Link>
          </Button>
        </div>
      </div>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total chemicals"
          value={total}
          icon={Boxes}
          tint="primary"
          delta={`${active} active`}
          loading={isLoading}
        />
        <StatCard
          label="Active alerts"
          value={alerts}
          icon={Siren}
          tint="hazard"
          delta={`${expired} expired • ${nearExpiry} near expiry`}
          loading={isLoading}
        />
        <StatCard
          label="Low stock items"
          value={lowStock}
          icon={PackageX}
          tint="critical"
          delta={lowStock ? "Reorder recommended" : "Stock healthy"}
          loading={isLoading}
        />
        <StatCard
          label="Inventory health"
          value={`${healthScore}%`}
          icon={healthScore >= 80 ? TrendingUp : TrendingDown}
          tint={healthScore >= 80 ? "success" : "hazard"}
          delta={healthScore >= 80 ? "Excellent" : "Needs attention"}
          loading={isLoading}
        />
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <Panel
          title="Inventory by hazard class"
          description="Distribution of reagents across GHS hazard families."
          className="lg:col-span-1"
        >
          {isLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={byHazard}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={90}
                    paddingAngle={2}
                    stroke="var(--color-surface)"
                    strokeWidth={2}
                  >
                    {byHazard.map((entry) => (
                      <Cell key={entry.key} fill={hazardColorFor(entry.key)} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      background: "var(--color-surface)",
                      border: "1px solid var(--color-border)",
                      borderRadius: 12,
                      fontSize: 12,
                    }}
                  />
                  <Legend
                    wrapperStyle={{ fontSize: 11 }}
                    iconType="circle"
                    layout="horizontal"
                    verticalAlign="bottom"
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>

        <Panel
          title="Status distribution"
          description="Current lifecycle state of every reagent."
          className="lg:col-span-2"
        >
          {isLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusBars} barSize={38}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip
                    cursor={{ fill: "var(--color-muted)" }}
                    contentStyle={{
                      background: "var(--color-surface)",
                      border: "1px solid var(--color-border)",
                      borderRadius: 12,
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                    {statusBars.map((s) => (
                      <Cell
                        key={s.key}
                        fill={
                          s.key === "expired"
                            ? "var(--color-critical)"
                            : s.key === "near_expiry" || s.key === "low_stock"
                              ? "var(--color-hazard)"
                              : s.key === "archived"
                                ? "var(--color-muted-foreground)"
                                : "var(--color-primary)"
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
      </section>

      <section className="grid gap-4 lg:grid-cols-5">
        <Panel
          title="Registrations trend"
          description="Chemicals added over the last 6 months."
          className="lg:col-span-3"
        >
          {isLoading ? (
            <Skeleton className="h-56 w-full" />
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={trend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "var(--color-muted-foreground)" }} tickLine={false} axisLine={false} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      background: "var(--color-surface)",
                      border: "1px solid var(--color-border)",
                      borderRadius: 12,
                      fontSize: 12,
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="count"
                    stroke="var(--color-primary)"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: "var(--color-primary)", strokeWidth: 0 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>

        <Panel
          title="Needs attention"
          description="Chemicals with active alerts."
          className="lg:col-span-2"
        >
          {isLoading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : attention.length === 0 ? (
            <EmptyLine icon={ShieldAlert} label="No active alerts. All reagents are healthy." />
          ) : (
            <ul className="space-y-2">
              {attention.map((c) => (
                <li key={c.id}>
                  <Link
                    to="/inventory/$id"
                    params={{ id: c.id }}
                    className="group flex items-center gap-3 rounded-lg border border-border bg-background px-3 py-2.5 transition-all hover:border-primary/30 hover:bg-accent"
                  >
                    <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${statusTone(c.status)}`}>
                      <ShieldAlert className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-foreground">{c.name}</div>
                      <div className="truncate text-xs text-muted-foreground">
                        {STATUS_LABELS[c.status]} • {c.location ?? "Unassigned"}
                      </div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </section>

      <Panel
        title="Recent activity"
        description="Latest updates across the inventory."
        action={
          <Button asChild variant="ghost" size="sm">
            <Link to="/inventory">
              View all <ArrowUpRight className="ml-1 h-3.5 w-3.5" />
            </Link>
          </Button>
        }
      >
        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : recent.length === 0 ? (
          <EmptyLine icon={Boxes} label="No chemicals registered yet." />
        ) : (
          <div className="overflow-hidden rounded-lg border border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/40 text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 text-left font-medium">Chemical</th>
                  <th className="hidden px-4 py-2.5 text-left font-medium md:table-cell">Hazard</th>
                  <th className="hidden px-4 py-2.5 text-left font-medium md:table-cell">Location</th>
                  <th className="px-4 py-2.5 text-left font-medium">Status</th>
                  <th className="hidden px-4 py-2.5 text-left font-medium sm:table-cell">Expires</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {recent.map((c) => {
                  const days = daysUntil(c.expiry_date);
                  return (
                    <tr key={c.id} className="hover:bg-accent/40">
                      <td className="px-4 py-2.5">
                        <Link
                          to="/inventory/$id"
                          params={{ id: c.id }}
                          className="font-medium text-foreground hover:text-primary"
                        >
                          {c.name}
                        </Link>
                        <div className="text-xs text-muted-foreground">CAS {c.cas_number || "—"}</div>
                      </td>
                      <td className="hidden px-4 py-2.5 md:table-cell">
                        <Badge variant="outline" className={hazardTone(c.hazard_class)}>
                          {HAZARD_LABELS[c.hazard_class]}
                        </Badge>
                      </td>
                      <td className="hidden px-4 py-2.5 text-muted-foreground md:table-cell">
                        {c.location ?? "—"}
                      </td>
                      <td className="px-4 py-2.5">
                        <Badge variant="outline" className={statusTone(c.status)}>
                          {STATUS_LABELS[c.status]}
                        </Badge>
                      </td>
                      <td className="hidden px-4 py-2.5 text-xs text-muted-foreground sm:table-cell">
                        {c.expiry_date
                          ? `${new Date(c.expiry_date).toLocaleDateString()} (${
                              days !== null && days < 0 ? `${-days}d ago` : `${days}d`
                            })`
                          : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  tint,
  delta,
  loading,
}: {
  label: string;
  value: number | string;
  icon: typeof Boxes;
  tint: "primary" | "hazard" | "critical" | "success" | "teal";
  delta?: string;
  loading?: boolean;
}) {
  const tintMap: Record<typeof tint, string> = {
    primary: "bg-primary-soft text-primary",
    hazard: "bg-hazard-soft text-hazard-foreground",
    critical: "bg-critical-soft text-critical",
    success: "bg-success-soft text-success",
    teal: "bg-teal-soft text-teal",
  };
  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl border border-border bg-surface p-5 shadow-soft"
    >
      <div className="flex items-start justify-between">
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${tintMap[tint]}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
      <div className="mt-4">
        {loading ? (
          <Skeleton className="h-9 w-20" />
        ) : (
          <div className="font-display text-3xl font-bold text-foreground">{value}</div>
        )}
        <div className="mt-1 text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
        {delta && <div className="mt-2 text-xs text-muted-foreground">{delta}</div>}
      </div>
    </motion.div>
  );
}

function Panel({
  title,
  description,
  action,
  className = "",
  children,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`rounded-2xl border border-border bg-surface p-5 shadow-soft ${className}`}>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-semibold">{title}</h2>
          {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}

function EmptyLine({ icon: Icon, label }: { icon: typeof ShieldAlert; label: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-dashed border-border bg-background/60 px-3 py-6 text-sm text-muted-foreground">
      <Icon className="h-4 w-4" /> {label}
    </div>
  );
}

function buildTrend(chemicals: Chemical[]) {
  const months: { label: string; count: number; key: string }[] = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    months.push({
      label: d.toLocaleString(undefined, { month: "short" }),
      count: 0,
      key,
    });
  }
  chemicals.forEach((c) => {
    const d = new Date(c.created_at);
    const key = `${d.getFullYear()}-${d.getMonth()}`;
    const bucket = months.find((m) => m.key === key);
    if (bucket) bucket.count += 1;
  });
  return months;
}
