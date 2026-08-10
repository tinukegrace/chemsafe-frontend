import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  ClipboardList,
  PlusCircle,
  Pencil,
  Trash2,
  Search,
  Sparkles,
  ChevronDown,
} from "lucide-react";

import { type AuditAction, type AuditLogEntry, listAuditLog } from "@/lib/audit-api";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/audit")({
  head: () => ({
    meta: [{ title: "Audit log — ChemSafe" }, { name: "robots", content: "noindex" }],
  }),
  component: AuditPage,
});

const ACTION_META: Record<AuditAction, { label: string; icon: typeof PlusCircle; tone: string }> = {
  created: {
    label: "Registered",
    icon: PlusCircle,
    tone: "text-success bg-success-soft border-success/30",
  },
  updated: {
    label: "Updated",
    icon: Pencil,
    tone: "text-primary bg-primary-soft border-primary/20",
  },
  deleted: {
    label: "Deleted",
    icon: Trash2,
    tone: "text-critical bg-critical-soft border-critical/30",
  },
  archived: {
    label: "Archived",
    icon: ClipboardList,
    tone: "text-muted-foreground bg-muted border-border",
  },
  restored: {
    label: "Restored",
    icon: ClipboardList,
    tone: "text-primary bg-primary-soft border-primary/20",
  },
};

function timeAgo(iso: string) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

/** Renders the diff payload as written by
 * apps.inventory.views.ChemicalViewSet.perform_create/update/destroy:
 * "updated" -> { field: { before, after } } per changed field;
 * "created"/"deleted" -> { created: {...} } / { deleted: {...} } snapshot. */
function DiffDetail({ entry }: { entry: AuditLogEntry }) {
  if (entry.action === "created" || entry.action === "deleted") {
    const snapshot = (entry.diff.created ?? entry.diff.deleted ?? {}) as Record<string, unknown>;
    const keys = ["name", "cas_number", "hazard_class", "quantity", "unit", "location", "status"];
    return (
      <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-3">
        {keys
          .filter((k) => snapshot[k] !== undefined && snapshot[k] !== "")
          .map((k) => (
            <div key={k}>
              <dt className="text-muted-foreground">{k.replace(/_/g, " ")}</dt>
              <dd className="font-medium text-foreground">{String(snapshot[k])}</dd>
            </div>
          ))}
      </dl>
    );
  }

  const fields = Object.entries(entry.diff).filter(([k]) => k !== "created" && k !== "deleted");
  if (fields.length === 0) {
    return <p className="text-xs text-muted-foreground">No field-level changes recorded.</p>;
  }
  return (
    <div className="space-y-1.5 text-xs">
      {fields.map(([field, change]) => {
        const c = change as { before?: unknown; after?: unknown };
        return (
          <div key={field} className="flex flex-wrap items-center gap-1.5">
            <span className="font-medium text-foreground">{field.replace(/_/g, " ")}:</span>
            <span className="rounded bg-critical-soft px-1.5 py-0.5 text-critical line-through">
              {c.before === null || c.before === undefined || c.before === ""
                ? "—"
                : String(c.before)}
            </span>
            <span className="text-muted-foreground">→</span>
            <span className="rounded bg-success-soft px-1.5 py-0.5 text-success">
              {c.after === null || c.after === undefined || c.after === "" ? "—" : String(c.after)}
            </span>
          </div>
        );
      })}
    </div>
  );
}

function AuditPage() {
  const { user } = Route.useRouteContext();
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["audit-log"],
    queryFn: () => listAuditLog(),
  });

  const entries = (data ?? []).filter(
    (e) =>
      !query ||
      `${e.chemical_name} ${e.actor_name} ${e.actor_email} ${e.action}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-teal text-primary-foreground shadow-soft">
            <ClipboardList className="h-6 w-6" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-semibold text-primary">
              <Sparkles className="h-3 w-3" /> Compliance
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">Audit log</h1>
            <p className="text-sm text-muted-foreground">
              {user.role === "administrator"
                ? "Every inventory change across the workspace."
                : "Your own inventory changes. Administrators can see every user's activity."}
            </p>
          </div>
        </div>
        <div className="relative min-w-[240px] flex-1 sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search audit log…"
            className="pl-9"
          />
        </div>
      </header>

      <div className="mt-6 space-y-2">
        {isLoading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-2xl" />
          ))
        ) : entries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-surface p-10 text-center">
            <p className="font-semibold">No activity recorded yet</p>
            <p className="text-sm text-muted-foreground">
              Chemical registrations, edits and deletions will show up here.
            </p>
          </div>
        ) : (
          entries.map((entry) => {
            const meta = ACTION_META[entry.action];
            const Icon = meta.icon;
            const isOpen = expanded === entry.id;
            return (
              <div
                key={entry.id}
                className="rounded-2xl border border-border bg-surface shadow-soft"
              >
                <button
                  onClick={() => setExpanded(isOpen ? null : entry.id)}
                  className="flex w-full flex-wrap items-center gap-3 px-4 py-3 text-left"
                >
                  <div
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border",
                      meta.tone,
                    )}
                  >
                    <Icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        variant="outline"
                        className={cn("rounded-full text-[10px]", meta.tone)}
                      >
                        {meta.label}
                      </Badge>
                      {entry.chemical ? (
                        <Link
                          to="/inventory/$id"
                          params={{ id: entry.chemical }}
                          onClick={(e) => e.stopPropagation()}
                          className="truncate font-semibold hover:underline"
                        >
                          {entry.chemical_name}
                        </Link>
                      ) : (
                        <span className="truncate font-semibold text-muted-foreground">
                          {entry.chemical_name} (removed)
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-xs text-muted-foreground">
                      {entry.actor_name || entry.actor_email || "Unknown user"} ·{" "}
                      {timeAgo(entry.created_at)}
                    </div>
                  </div>
                  <ChevronDown
                    className={cn(
                      "h-4 w-4 shrink-0 text-muted-foreground transition-transform",
                      isOpen && "rotate-180",
                    )}
                  />
                </button>
                {isOpen && (
                  <div className="border-t border-border/60 px-4 py-3">
                    <DiffDetail entry={entry} />
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
