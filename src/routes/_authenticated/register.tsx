import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { z } from "zod";
import {
  ArrowLeft,
  ArrowRight,
  Beaker,
  Building2,
  Check,
  FlaskConical,
  MapPin,
  PlusCircle,
  Save,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";

import { createChemical } from "@/lib/chemicals-api";
import { linkScanToChemical } from "@/lib/vision-api";
import { apiErrorMessage } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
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
import { Badge } from "@/components/ui/badge";
import { HAZARD_LABELS, type HazardClass } from "@/lib/chemicals";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/register")({
  head: () => ({ meta: [{ title: "Register chemical — ChemSafe" }, { name: "robots", content: "noindex" }] }),
  component: RegisterPage,
});

const STORAGE_KEY = "chemsafe:register:draft";
const PENDING_SCAN_KEY = "chemsafe:ocr:pending-scan-id";

const schema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120),
  cas_number: z.string().trim().max(20).optional().or(z.literal("")),
  barcode: z.string().trim().max(100).optional().or(z.literal("")),
  notes: z.string().trim().max(1000).optional().or(z.literal("")),
  location: z.string().trim().max(120).optional().or(z.literal("")),
  quantity: z.coerce.number().min(0, "Quantity must be ≥ 0"),
  unit: z.string().trim().min(1).max(12),
  min_stock: z.coerce.number().min(0),
  expiry_date: z.string().optional().or(z.literal("")),
  hazard_class: z.enum([
    "none", "flammable", "corrosive", "toxic", "oxidizer", "reactive", "health", "environmental",
  ]),
  ghs_category: z.array(z.string()).default([]),
  supplier_name: z.string().trim().max(120).optional().or(z.literal("")),
  supplier_catalog: z.string().trim().max(60).optional().or(z.literal("")),
  supplier_lot: z.string().trim().max(60).optional().or(z.literal("")),
});

type FormValues = z.infer<typeof schema>;

const initial: FormValues = {
  name: "", cas_number: "", barcode: "", notes: "", location: "",
  quantity: 0, unit: "g", min_stock: 0, expiry_date: "",
  hazard_class: "none", ghs_category: [],
  supplier_name: "", supplier_catalog: "", supplier_lot: "",
};

const GHS_OPTIONS = ["H200", "H225", "H302", "H314", "H315", "H317", "H319", "H335", "H400"];

const steps = [
  { key: "identity", title: "Identity", desc: "Name, CAS number and notes", icon: FlaskConical },
  { key: "storage", title: "Storage", desc: "Location, quantity & expiry", icon: MapPin },
  { key: "hazards", title: "Hazards", desc: "Hazard class & GHS statements", icon: ShieldAlert },
  { key: "supplier", title: "Supplier", desc: "Purchase & lot details", icon: Building2 },
  { key: "review", title: "Review", desc: "Confirm and save", icon: Check },
] as const;

function RegisterPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<FormValues>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setValues({ ...initial, ...JSON.parse(raw) });
    } catch {}
  }, []);

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(values)); } catch {}
  }, [values]);

  const set = <K extends keyof FormValues>(k: K, v: FormValues[K]) => {
    setValues((s) => ({ ...s, [k]: v }));
    setErrors((e) => ({ ...e, [k]: "" }));
  };

  const validateStep = () => {
    const stepFields: Record<number, (keyof FormValues)[]> = {
      0: ["name", "cas_number", "barcode", "notes"],
      1: ["location", "quantity", "unit", "min_stock", "expiry_date"],
      2: ["hazard_class", "ghs_category"],
      3: ["supplier_name", "supplier_catalog", "supplier_lot"],
      4: [],
    };
    const result = schema.safeParse(values);
    if (!result.success) {
      const fieldSet = new Set(stepFields[step]);
      const errs: Record<string, string> = {};
      let hasStepError = false;
      for (const issue of result.error.issues) {
        const path = issue.path[0] as string;
        errs[path] = issue.message;
        if (fieldSet.has(path as keyof FormValues)) hasStepError = true;
      }
      if (hasStepError) { setErrors(errs); return false; }
    }
    return true;
  };

  const mutation = useMutation({
    mutationFn: async () => {
      const parsed = schema.parse(values);
      return createChemical({
        name: parsed.name,
        cas_number: parsed.cas_number || "",
        barcode: parsed.barcode || "",
        notes: parsed.notes || "",
        location: parsed.location || "",
        quantity: parsed.quantity,
        unit: parsed.unit,
        min_stock: parsed.min_stock,
        expiry_date: parsed.expiry_date || null,
        hazard_class: parsed.hazard_class,
        ghs_category: parsed.ghs_category,
        supplier: {
          name: parsed.supplier_name || undefined,
          catalog: parsed.supplier_catalog || undefined,
          lot: parsed.supplier_lot || undefined,
        },
      });
    },
    onSuccess: async (chemical) => {
      toast.success("Chemical registered", { description: `${values.name} added to inventory.` });
      try { localStorage.removeItem(STORAGE_KEY); } catch {}
      const pendingScanId = (() => {
        try { return localStorage.getItem(PENDING_SCAN_KEY); } catch { return null; }
      })();
      if (pendingScanId) {
        try {
          await linkScanToChemical(pendingScanId, chemical.id);
        } catch {
          // Non-critical — the chemical is already saved either way, this
          // only affects the OCR audit trail linkage.
        } finally {
          try { localStorage.removeItem(PENDING_SCAN_KEY); } catch {}
        }
      }
      qc.invalidateQueries({ queryKey: ["chemicals"] });
      navigate({ to: "/inventory" });
    },
    onError: (e: unknown) => toast.error("Could not save chemical", { description: apiErrorMessage(e) }),
  });

  const next = () => { if (!validateStep()) return; setStep((s) => Math.min(steps.length - 1, s + 1)); };
  const prev = () => setStep((s) => Math.max(0, s - 1));

  const Icon = steps[step].icon;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-teal text-primary-foreground shadow-soft">
            <PlusCircle className="h-6 w-6" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-semibold text-primary">
              <Sparkles className="h-3 w-3" /> Guided wizard
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">Register a new chemical</h1>
            <p className="text-sm text-muted-foreground">Autosaved locally as you go — safe to close and resume.</p>
          </div>
        </div>
      </div>

      {/* Stepper */}
      <div className="mt-8 grid gap-3 sm:grid-cols-5">
        {steps.map((s, i) => {
          const done = i < step; const active = i === step;
          const Sicon = s.icon;
          return (
            <button
              key={s.key}
              onClick={() => i < step && setStep(i)}
              className={cn(
                "group flex items-start gap-3 rounded-xl border p-3 text-left transition",
                active ? "border-primary bg-primary-soft" : done ? "border-success/40 bg-success-soft" : "border-border bg-surface",
              )}
            >
              <div className={cn(
                "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-white",
                active ? "bg-primary" : done ? "bg-success" : "bg-muted text-muted-foreground",
              )}>
                {done ? <Check className="h-4 w-4" /> : <Sicon className="h-4 w-4" />}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Step {i + 1}</div>
                <div className="truncate text-sm font-semibold">{s.title}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Panel */}
      <div className="mt-6 rounded-3xl border border-border bg-surface p-6 shadow-elevated sm:p-8">
        <div className="mb-6 flex items-center gap-2">
          <Icon className="h-5 w-5 text-primary" />
          <div>
            <h2 className="font-display text-lg font-semibold">{steps[step].title}</h2>
            <p className="text-xs text-muted-foreground">{steps[step].desc}</p>
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="grid gap-5"
          >
            {step === 0 && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Chemical name *" error={errors.name}>
                  <Input value={values.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Sulfuric acid" />
                </Field>
                <Field label="CAS number" error={errors.cas_number}>
                  <Input value={values.cas_number} onChange={(e) => set("cas_number", e.target.value)} placeholder="7664-93-9" />
                </Field>
                <Field label="Barcode" error={errors.barcode}>
                  <Input value={values.barcode} onChange={(e) => set("barcode", e.target.value)} placeholder="Scanned or printed container barcode" />
                </Field>
                <Field label="Notes" className="sm:col-span-2" error={errors.notes}>
                  <Textarea rows={4} value={values.notes} onChange={(e) => set("notes", e.target.value)} placeholder="Optional handling notes, container type…" />
                </Field>
              </div>
            )}

            {step === 1 && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Storage location" error={errors.location}>
                  <Input value={values.location} onChange={(e) => set("location", e.target.value)} placeholder="Cabinet A · Shelf 2" />
                </Field>
                <Field label="Expiry date" error={errors.expiry_date}>
                  <Input type="date" value={values.expiry_date} onChange={(e) => set("expiry_date", e.target.value)} />
                </Field>
                <Field label="Quantity on hand" error={errors.quantity}>
                  <Input type="number" min="0" step="0.01" value={values.quantity} onChange={(e) => set("quantity", Number(e.target.value))} />
                </Field>
                <Field label="Unit" error={errors.unit}>
                  <Select value={values.unit} onValueChange={(v) => set("unit", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {["g", "kg", "mg", "mL", "L", "units"].map((u) => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Minimum stock alert" error={errors.min_stock}>
                  <Input type="number" min="0" step="0.01" value={values.min_stock} onChange={(e) => set("min_stock", Number(e.target.value))} />
                </Field>
              </div>
            )}

            {step === 2 && (
              <div className="grid gap-4">
                <Field label="Primary hazard class" error={errors.hazard_class}>
                  <Select value={values.hazard_class} onValueChange={(v) => set("hazard_class", v as HazardClass)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {(Object.keys(HAZARD_LABELS) as HazardClass[]).map((h) => (
                        <SelectItem key={h} value={h}>{HAZARD_LABELS[h]}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="GHS hazard statements">
                  <div className="flex flex-wrap gap-2">
                    {GHS_OPTIONS.map((code) => {
                      const active = values.ghs_category.includes(code);
                      return (
                        <button
                          key={code}
                          type="button"
                          onClick={() => set("ghs_category", active ? values.ghs_category.filter((c) => c !== code) : [...values.ghs_category, code])}
                          className={cn(
                            "rounded-full border px-3 py-1.5 text-xs font-semibold transition",
                            active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface hover:bg-muted",
                          )}
                        >{code}</button>
                      );
                    })}
                  </div>
                </Field>
              </div>
            )}

            {step === 3 && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Supplier name" error={errors.supplier_name}>
                  <Input value={values.supplier_name} onChange={(e) => set("supplier_name", e.target.value)} placeholder="Sigma-Aldrich" />
                </Field>
                <Field label="Catalog / part #" error={errors.supplier_catalog}>
                  <Input value={values.supplier_catalog} onChange={(e) => set("supplier_catalog", e.target.value)} placeholder="A123456" />
                </Field>
                <Field label="Lot number" error={errors.supplier_lot}>
                  <Input value={values.supplier_lot} onChange={(e) => set("supplier_lot", e.target.value)} placeholder="LOT-2025-08" />
                </Field>
              </div>
            )}

            {step === 4 && (
              <div className="grid gap-3">
                <ReviewRow label="Name" value={values.name || "—"} />
                <ReviewRow label="CAS" value={values.cas_number || "—"} />
                <ReviewRow label="Barcode" value={values.barcode || "—"} />
                <ReviewRow label="Location" value={values.location || "—"} />
                <ReviewRow label="Quantity" value={`${values.quantity} ${values.unit}`} />
                <ReviewRow label="Minimum stock" value={`${values.min_stock} ${values.unit}`} />
                <ReviewRow label="Expiry" value={values.expiry_date || "—"} />
                <ReviewRow label="Hazard class" value={HAZARD_LABELS[values.hazard_class]} />
                <ReviewRow label="GHS" value={values.ghs_category.length ? values.ghs_category.join(", ") : "—"} />
                <ReviewRow label="Supplier" value={values.supplier_name || "—"} />
                <ReviewRow label="Catalog / Lot" value={`${values.supplier_catalog || "—"} · ${values.supplier_lot || "—"}`} />
              </div>
            )}
          </motion.div>
        </AnimatePresence>

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
          <Button variant="ghost" onClick={prev} disabled={step === 0}>
            <ArrowLeft className="mr-2 h-4 w-4" /> Back
          </Button>
          {step < steps.length - 1 ? (
            <Button onClick={next}>Continue <ArrowRight className="ml-2 h-4 w-4" /></Button>
          ) : (
            <Button onClick={() => mutation.mutate()} disabled={mutation.isPending}>
              <Save className="mr-2 h-4 w-4" />
              {mutation.isPending ? "Saving…" : "Save chemical"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({ label, error, children, className }: { label: string; error?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</Label>
      {children}
      {error && <p className="text-xs text-critical">{error}</p>}
    </div>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-xl border border-border bg-background px-4 py-3">
      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</span>
      <span className="text-sm font-medium text-right">{value}</span>
    </div>
  );
}
