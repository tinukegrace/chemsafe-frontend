import { createFileRoute, Link } from "@tanstack/react-router";
import type { LucideIcon } from "lucide-react";
import {
  FileScan,
  FileText,
  PlusCircle,
  QrCode,
  Settings,
  ShieldAlert,
  Siren,
  Sparkles,
  Users,
} from "lucide-react";

import { Button } from "@/components/ui/button";

export function ComingSoon({
  title,
  description,
  icon: Icon,
  eta,
  bullets,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  eta: string;
  bullets: string[];
}) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-border bg-surface p-8 shadow-elevated sm:p-10">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-teal text-primary-foreground shadow-soft">
              <Icon className="h-7 w-7" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                <Sparkles className="h-3 w-3" /> {eta}
              </div>
              <h1 className="mt-2 font-display text-2xl font-bold sm:text-3xl">{title}</h1>
              <p className="mt-1 max-w-lg text-sm text-muted-foreground">{description}</p>
            </div>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link to="/dashboard">Back to dashboard</Link>
          </Button>
        </div>

        <div className="mt-6 grid gap-2 sm:grid-cols-2">
          {bullets.map((b) => (
            <div
              key={b}
              className="flex items-start gap-2 rounded-xl border border-border bg-background px-3 py-2.5 text-sm"
            >
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
              <span className="text-foreground">{b}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Route definitions live in individual files; this module only exports the shared component.
export const RouteBundle = { QrCode, FileScan, PlusCircle, ShieldAlert, Siren, FileText, Users, Settings };
export const _routeFile = createFileRoute;
