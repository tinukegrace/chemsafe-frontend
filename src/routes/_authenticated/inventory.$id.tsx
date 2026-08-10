import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  ArrowLeft,
  Building2,
  Calendar,
  ClipboardList,
  FlaskConical,
  Info,
  Loader2,
  MapPin,
  Pencil,
  PlusCircle,
  ShieldAlert,
  StickyNote,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";

import {
  deleteChemical,
  getChemical,
  updateChemical,
  type ChemicalWritePayload,
} from "@/lib/chemicals-api";
import { ApiError, apiErrorMessage } from "@/lib/api-client";
import { listAuditLog, type AuditLogEntry } from "@/lib/audit-api";
import {
  HAZARD_LABELS,
  STATUS_LABELS,
  daysUntil,
  formatQty,
  hazardTone,
  statusTone,
  type Chemical,
  type HazardClass,
} from "@/lib/chemicals";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/inventory/$id")({
  head: ({ loaderData }: { loaderData?: { name: string } }) => ({
    meta: [
      { title: loaderData?.name ? `${loaderData.name} — ChemSafe` : "Chemical — ChemSafe" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ params }) => {
    try {
      const chemical = await getChemical(params.id);
      return { name: chemical.name };
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) throw notFound();
      throw err;
    }
  },
  component: ChemicalDetail,
  notFoundComponent: () => (
    <div className="mx-auto max-w-3xl px-6 py-16 text-center">
      <h1 className="font-display text-2xl font-bold">Chemical not found</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        This chemical may have been removed or archived.
      </p>
      <Button asChild className="mt-6">
        <Link to="/inventory">Back to inventory</Link>
      </Button>
    </div>
  ),
});

const GHS_OPTIONS = ["H200", "H225", "H302", "H314", "H315", "H317", "H319", "H335", "H400"];
const UNIT_OPTIONS = ["g", "kg", "mg", "mL", "L", "units"];

function ChemicalDetail() {
  const { id } = Route.useParams();
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const { data, isLoading } = useQuery({
    queryKey: ["chemical", id],
    queryFn: async () => {
      try {
        return await getChemical(id);
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) return null;
        throw err;
      }
    },
  });

  const { data: auditEntries } = useQuery({
    queryKey: ["audit-log", { chemical: id }],
    queryFn: () => listAuditLog({ chemical: id }),
    enabled: Boolean(data),
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteChemical(id),
    onSuccess: () => {
      toast.success("Chemical deleted");
      qc.invalidateQueries({ queryKey: ["chemicals"] });
      navigate({ to: "/inventory" });
    },
    onError: (err) =>
      toast.error("Could not delete chemical", { description: apiErrorMessage(err) }),
  });

  if (isLoading || !data) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 p-6">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const c = data;
  const days = daysUntil(c.expiry_date);
  const supplier = (c.supplier ?? {}) as { name?: string; contact?: string };
  const canEdit = user.role === "administrator" || user.id === c.created_by;
  const canDelete = user.role === "administrator";

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/inventory"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to inventory
        </Link>
        {(canEdit || canDelete) && (
          <div className="flex gap-2">
            {canEdit && (
              <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
                <Pencil className="mr-1.5 h-3.5 w-3.5" /> Edit
              </Button>
            )}
            {canDelete && (
              <Button
                variant="outline"
                size="sm"
                className="text-critical hover:text-critical"
                onClick={() => setDeleteOpen(true)}
              >
                <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Delete
              </Button>
            )}
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-border bg-surface p-6 shadow-soft">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-teal text-primary-foreground shadow-soft">
              <FlaskConical className="h-7 w-7" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl font-bold">{c.name}</h1>
                <Badge variant="outline" className={statusTone(c.status)}>
                  {STATUS_LABELS[c.status]}
                </Badge>
                <Badge variant="outline" className={hazardTone(c.hazard_class)}>
                  {HAZARD_LABELS[c.hazard_class]}
                </Badge>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                CAS <span className="font-mono">{c.cas_number || "—"}</span>
                {c.location ? ` • ${c.location}` : ""}
              </p>
            </div>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat
            icon={FlaskConical}
            label="Quantity on hand"
            value={formatQty(Number(c.quantity), c.unit)}
          />
          <Stat
            icon={ShieldAlert}
            label="Min stock"
            value={c.min_stock > 0 ? formatQty(Number(c.min_stock), c.unit) : "Not set"}
          />
          <Stat
            icon={Calendar}
            label="Expires"
            value={c.expiry_date ? new Date(c.expiry_date).toLocaleDateString() : "—"}
            hint={
              days === null ? undefined : days < 0 ? `${-days} days ago` : `${days} days remaining`
            }
            hintTone={
              days !== null && days < 0
                ? "critical"
                : days !== null && days <= 30
                  ? "hazard"
                  : "muted"
            }
          />
          <Stat icon={MapPin} label="Location" value={c.location ?? "Unassigned"} />
        </div>
      </div>

      <Tabs defaultValue="overview" className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="hazards">Hazards & GHS</TabsTrigger>
          <TabsTrigger value="supplier">Supplier</TabsTrigger>
          <TabsTrigger value="notes">Notes</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Panel title="Identification" icon={Info}>
              <Field label="Name" value={c.name} />
              <Field label="CAS number" value={c.cas_number || "—"} mono />
              <Field label="Hazard class" value={HAZARD_LABELS[c.hazard_class]} />
              <Field label="Status" value={STATUS_LABELS[c.status]} />
            </Panel>
            <Panel title="Storage & stock" icon={MapPin}>
              <Field label="Location" value={c.location ?? "—"} />
              <Field label="Quantity" value={formatQty(Number(c.quantity), c.unit)} />
              <Field
                label="Minimum stock"
                value={c.min_stock > 0 ? formatQty(Number(c.min_stock), c.unit) : "Not set"}
              />
              <Field label="Last updated" value={new Date(c.updated_at).toLocaleString()} />
            </Panel>
          </div>
        </TabsContent>

        <TabsContent value="hazards">
          <Panel title="GHS classification" icon={ShieldAlert}>
            {c.ghs_category.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No GHS hazard statements assigned to this reagent.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {c.ghs_category.map((code) => (
                  <Badge
                    key={code}
                    variant="outline"
                    className="border-hazard/40 bg-hazard-soft font-mono text-hazard-foreground"
                  >
                    {code}
                  </Badge>
                ))}
              </div>
            )}
            <div className="mt-4 rounded-lg border border-dashed border-border bg-muted/30 p-3 text-xs text-muted-foreground">
              Always consult the manufacturer's Safety Data Sheet (SDS) before handling this
              reagent. Use appropriate PPE (gloves, goggles, lab coat) and work under a fume hood
              when required.
            </div>
          </Panel>
        </TabsContent>

        <TabsContent value="supplier">
          <Panel title="Supplier" icon={Building2}>
            <Field label="Supplier" value={supplier.name || "—"} />
            <Field label="Contact" value={supplier.contact || "—"} />
          </Panel>
        </TabsContent>

        <TabsContent value="notes">
          <Panel title="Notes" icon={StickyNote}>
            {c.notes ? (
              <p className="whitespace-pre-wrap text-sm text-foreground">{c.notes}</p>
            ) : (
              <p className="text-sm text-muted-foreground">No notes recorded.</p>
            )}
          </Panel>
        </TabsContent>
      </Tabs>

      <div className="rounded-2xl border border-border bg-surface p-4 shadow-soft">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-foreground">
            <ClipboardList className="h-4 w-4" /> Audit log
          </div>
          <Link to="/audit" className="text-xs font-medium text-primary hover:underline">
            View full log
          </Link>
        </div>
        {!auditEntries ? (
          <div className="mt-3 space-y-2">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        ) : auditEntries.length === 0 ? (
          <p className="mt-2 text-xs text-muted-foreground">
            No recorded activity for this chemical yet.
          </p>
        ) : (
          <ul className="mt-3 space-y-1.5 text-xs">
            {auditEntries.slice(0, 5).map((entry: AuditLogEntry) => (
              <li key={entry.id} className="flex items-center gap-2 text-muted-foreground">
                <span className="font-medium capitalize text-foreground">{entry.action}</span>
                <span>by {entry.actor_name || entry.actor_email || "Unknown user"}</span>
                <span>· {new Date(entry.created_at).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {editOpen && (
        <EditChemicalDialog
          chemical={c}
          onClose={() => setEditOpen(false)}
          onSaved={() => {
            setEditOpen(false);
            qc.invalidateQueries({ queryKey: ["chemical", id] });
            qc.invalidateQueries({ queryKey: ["chemicals"] });
            qc.invalidateQueries({ queryKey: ["audit-log"] });
          }}
        />
      )}

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {c.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently removes the chemical from inventory. The deletion itself is recorded
              in the audit log, but this action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-critical text-white hover:bg-critical/90"
              disabled={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate()}
            >
              {deleteMutation.isPending ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : null}
              Delete permanently
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function EditChemicalDialog({
  chemical,
  onClose,
  onSaved,
}: {
  chemical: Chemical;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [values, setValues] = useState({
    name: chemical.name,
    cas_number: chemical.cas_number,
    barcode: chemical.barcode,
    quantity: chemical.quantity,
    unit: chemical.unit,
    min_stock: chemical.min_stock,
    location: chemical.location,
    expiry_date: chemical.expiry_date ?? "",
    hazard_class: chemical.hazard_class,
    ghs_category: chemical.ghs_category,
    notes: chemical.notes,
    supplier_name: (chemical.supplier?.name as string) ?? "",
  });

  const set = <K extends keyof typeof values>(key: K, value: (typeof values)[K]) =>
    setValues((v) => ({ ...v, [key]: value }));

  const mutation = useMutation({
    mutationFn: () => {
      const payload: Partial<ChemicalWritePayload> = {
        name: values.name,
        cas_number: values.cas_number,
        barcode: values.barcode,
        quantity: values.quantity,
        unit: values.unit,
        min_stock: values.min_stock,
        location: values.location,
        expiry_date: values.expiry_date || null,
        hazard_class: values.hazard_class,
        ghs_category: values.ghs_category,
        notes: values.notes,
        supplier: { ...chemical.supplier, name: values.supplier_name || undefined },
      };
      return updateChemical(chemical.id, payload);
    },
    onSuccess: () => {
      toast.success("Chemical updated");
      onSaved();
    },
    onError: (err) => toast.error("Could not save changes", { description: apiErrorMessage(err) }),
  });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit {chemical.name}</DialogTitle>
        </DialogHeader>

        <div className="grid gap-4 py-2 sm:grid-cols-2">
          <EditField label="Name">
            <Input value={values.name} onChange={(e) => set("name", e.target.value)} />
          </EditField>
          <EditField label="CAS number">
            <Input
              value={values.cas_number}
              onChange={(e) => set("cas_number", e.target.value)}
              className="font-mono"
            />
          </EditField>
          <EditField label="Barcode">
            <Input value={values.barcode} onChange={(e) => set("barcode", e.target.value)} />
          </EditField>
          <EditField label="Location">
            <Input value={values.location} onChange={(e) => set("location", e.target.value)} />
          </EditField>
          <EditField label="Quantity">
            <Input
              type="number"
              step="0.001"
              value={values.quantity}
              onChange={(e) => set("quantity", Number(e.target.value))}
            />
          </EditField>
          <EditField label="Unit">
            <Select value={values.unit} onValueChange={(v) => set("unit", v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {UNIT_OPTIONS.map((u) => (
                  <SelectItem key={u} value={u}>
                    {u}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </EditField>
          <EditField label="Minimum stock">
            <Input
              type="number"
              step="0.001"
              value={values.min_stock}
              onChange={(e) => set("min_stock", Number(e.target.value))}
            />
          </EditField>
          <EditField label="Expiry date">
            <Input
              type="date"
              value={values.expiry_date}
              onChange={(e) => set("expiry_date", e.target.value)}
            />
          </EditField>
          <EditField label="Hazard class">
            <Select
              value={values.hazard_class}
              onValueChange={(v) => set("hazard_class", v as HazardClass)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(HAZARD_LABELS) as HazardClass[]).map((h) => (
                  <SelectItem key={h} value={h}>
                    {HAZARD_LABELS[h]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </EditField>
          <EditField label="Supplier">
            <Input
              value={values.supplier_name}
              onChange={(e) => set("supplier_name", e.target.value)}
            />
          </EditField>

          <div className="sm:col-span-2">
            <Label className="mb-1.5 block text-xs uppercase tracking-wide text-muted-foreground">
              GHS hazard statements
            </Label>
            <div className="flex flex-wrap gap-2">
              {GHS_OPTIONS.map((code) => {
                const active = values.ghs_category.includes(code);
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={() =>
                      set(
                        "ghs_category",
                        active
                          ? values.ghs_category.filter((c) => c !== code)
                          : [...values.ghs_category, code],
                      )
                    }
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-xs font-semibold transition",
                      active
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-surface hover:bg-muted",
                    )}
                  >
                    {code}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="sm:col-span-2">
            <Label className="mb-1.5 block text-xs uppercase tracking-wide text-muted-foreground">
              Notes
            </Label>
            <Textarea
              value={values.notes}
              onChange={(e) => set("notes", e.target.value)}
              rows={3}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </Button>
          <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
            {mutation.isPending ? <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> : null}
            Save changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function EditField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label className="text-xs uppercase tracking-wide text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  hint,
  hintTone = "muted",
}: {
  icon: typeof FlaskConical;
  label: string;
  value: string;
  hint?: string;
  hintTone?: "muted" | "hazard" | "critical";
}) {
  return (
    <div className="rounded-xl border border-border bg-background p-4">
      <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-muted-foreground">
        <Icon className="h-3.5 w-3.5" /> {label}
      </div>
      <div className="mt-1.5 font-display text-lg font-semibold">{value}</div>
      {hint && (
        <div
          className={`mt-0.5 text-xs ${
            hintTone === "critical"
              ? "text-critical"
              : hintTone === "hazard"
                ? "text-hazard-foreground"
                : "text-muted-foreground"
          }`}
        >
          {hint}
        </div>
      )}
    </div>
  );
}

function Panel({
  title,
  icon: Icon,
  children,
}: {
  title: string;
  icon: typeof Info;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-5 shadow-soft">
      <div className="mb-3 flex items-center gap-2 font-display text-sm font-semibold">
        <Icon className="h-4 w-4 text-primary" /> {title}
      </div>
      <div className="space-y-2.5">{children}</div>
    </div>
  );
}

function Field({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="grid grid-cols-[140px_1fr] gap-3 border-b border-border/60 py-1.5 last:border-b-0">
      <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className={`text-sm text-foreground ${mono ? "font-mono" : ""}`}>{value}</div>
    </div>
  );
}
