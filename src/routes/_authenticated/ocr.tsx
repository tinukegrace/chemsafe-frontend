import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { AlertTriangle, CheckCircle2, FileScan, Loader2, Sparkles, UploadCloud, X } from "lucide-react";
import { toast } from "sonner";

import { scanLabel, type LabelScanResult } from "@/lib/vision-api";
import { apiErrorMessage } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/ocr")({
  head: () => ({ meta: [{ title: "OCR upload — ChemSafe" }, { name: "robots", content: "noindex" }] }),
  component: OcrPage,
});

const DRAFT_KEY = "chemsafe:register:draft";
const PENDING_SCAN_KEY = "chemsafe:ocr:pending-scan-id";
const CONFIDENCE_THRESHOLD = 0.8;
const MAX_BYTES = 8 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];

type FieldValues = {
  name: string;
  cas_number: string;
  expiry_date: string;
  manufacturer: string;
  notes: string;
};

function OcrPage() {
  const navigate = useNavigate();
  const [preview, setPreview] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>("");
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [scan, setScan] = useState<LabelScanResult | null>(null);
  const [values, setValues] = useState<FieldValues>({ name: "", cas_number: "", expiry_date: "", manufacturer: "", notes: "" });
  const [ghsCodes, setGhsCodes] = useState<string[]>([]);
  const progressTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => () => { if (progressTimer.current) clearInterval(progressTimer.current); }, []);

  const reset = () => {
    if (progressTimer.current) clearInterval(progressTimer.current);
    setBusy(false); setProgress(0); setPreview(null); setScan(null);
  };

  const handleFile = async (file: File) => {
    if (!ACCEPTED_TYPES.includes(file.type)) {
      toast.error("Unsupported file type", { description: "Please upload a JPEG, PNG, or WEBP image." });
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("Image is too large", { description: "Maximum size is 8MB." });
      return;
    }

    const url = URL.createObjectURL(file);
    setPreview(url); setFileName(file.name); setScan(null);
    setBusy(true); setProgress(6);

    // The pipeline runs server-side in one request — this ramp gives
    // honest-feeling feedback for the upload+processing wait without
    // claiming to track literal per-field progress we don't have visibility into.
    progressTimer.current = setInterval(() => {
      setProgress((p) => (p < 88 ? p + Math.random() * 8 : p));
    }, 250);

    try {
      const result = await scanLabel(file);
      if (progressTimer.current) clearInterval(progressTimer.current);
      setProgress(100);
      setScan(result);
      setValues({
        name: result.name,
        cas_number: result.cas_number,
        expiry_date: result.expiry_date ?? "",
        manufacturer: result.manufacturer,
        notes: result.hazard_keywords.length ? `OCR detected hazard signal: ${result.hazard_keywords.join(", ")}` : "",
      });
      setGhsCodes(result.ghs_codes);
      if (!result.raw_text.trim()) {
        toast.warning("Little or no text detected", { description: "Try a clearer, well-lit photo of the label." });
      } else {
        toast.success("Label extracted — review the fields below");
      }
    } catch (err) {
      if (progressTimer.current) clearInterval(progressTimer.current);
      toast.error("OCR failed", { description: apiErrorMessage(err) });
      setProgress(0);
    } finally {
      setBusy(false);
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const f = e.dataTransfer.files?.[0];
    if (f) handleFile(f);
  };

  const saveAsChemical = () => {
    if (!scan) return;
    const draft = {
      name: values.name,
      cas_number: values.cas_number,
      expiry_date: values.expiry_date,
      ghs_category: ghsCodes,
      supplier_name: values.manufacturer,
      notes: values.notes,
    };
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
      localStorage.setItem(PENDING_SCAN_KEY, scan.id);
    } catch {
      /* localStorage unavailable — Register will just open with a blank form */
    }
    navigate({ to: "/register" });
  };

  const confBadge = (field: keyof LabelScanResult["confidence"]) => {
    if (!scan) return null;
    const c = scan.confidence[field];
    const ok = c >= CONFIDENCE_THRESHOLD;
    return (
      <span className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold",
        ok ? "bg-success-soft text-success" : "bg-hazard-soft text-hazard-foreground",
      )}>
        {ok ? <CheckCircle2 className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
        {Math.round(c * 100)}% confidence
      </span>
    );
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-teal text-primary-foreground shadow-soft">
            <FileScan className="h-6 w-6" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-semibold text-primary">
              <Sparkles className="h-3 w-3" /> OCR label recognition
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">OCR label upload</h1>
            <p className="text-sm text-muted-foreground">Drop a label. We structure the fields — you review and save.</p>
          </div>
        </div>
      </header>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        {/* Uploader / preview */}
        <div className="rounded-3xl border border-border bg-surface p-6 shadow-elevated">
          {!preview ? (
            <label
              onDragOver={(e) => e.preventDefault()} onDrop={onDrop}
              className="flex min-h-[280px] cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed border-border bg-background p-8 text-center transition hover:border-primary hover:bg-primary-soft/40"
            >
              <UploadCloud className="h-10 w-10 text-primary" />
              <div>
                <p className="font-semibold">Drop a label image here</p>
                <p className="text-xs text-muted-foreground">or click to browse (JPG, PNG, WEBP — max 8MB)</p>
              </div>
              <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => e.target.files?.[0] && handleFile(e.target.files[0])} />
            </label>
          ) : (
            <div className="space-y-4">
              <div className="relative overflow-hidden rounded-2xl border border-border bg-black">
                <img src={preview} alt={fileName} className="max-h-96 w-full object-contain" />
                <button onClick={reset} className="absolute right-2 top-2 rounded-full bg-black/60 p-1.5 text-white hover:bg-black/80">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex items-center gap-3">
                <Badge variant="secondary" className="rounded-full">{fileName}</Badge>
                {busy && <Loader2 className="h-4 w-4 animate-spin text-primary" />}
              </div>
              {(busy || progress > 0) && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">{busy ? "Preprocessing & running OCR…" : "Done"}</span>
                    <span className="font-mono">{Math.round(progress)}%</span>
                  </div>
                  <Progress value={progress} />
                </div>
              )}
              {scan && scan.raw_text && (
                <details className="rounded-xl border border-border bg-background p-3 text-xs">
                  <summary className="cursor-pointer font-medium text-muted-foreground">Raw OCR text</summary>
                  <pre className="mt-2 whitespace-pre-wrap text-muted-foreground">{scan.raw_text}</pre>
                </details>
              )}
            </div>
          )}
        </div>

        {/* Result form */}
        <div className="rounded-3xl border border-border bg-surface p-6 shadow-elevated">
          <h2 className="font-display text-lg font-semibold">Extracted fields</h2>
          <p className="text-xs text-muted-foreground">Review, edit, then save to inventory. Nothing is saved automatically.</p>

          <AnimatePresence mode="wait">
            {!scan ? (
              <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-6 grid gap-3">
                {["Name", "CAS", "Expiry", "Manufacturer"].map((l) => (
                  <div key={l} className="grid gap-1.5">
                    <Label className="text-xs uppercase tracking-wide text-muted-foreground">{l}</Label>
                    <div className="h-9 animate-pulse rounded-md bg-muted/60" />
                  </div>
                ))}
              </motion.div>
            ) : (
              <motion.div key="filled" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-6 grid gap-4">
                <div className="grid gap-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs uppercase tracking-wide text-muted-foreground">Chemical name</Label>
                    {confBadge("name")}
                  </div>
                  <Input value={values.name} onChange={(e) => setValues((v) => ({ ...v, name: e.target.value }))} />
                </div>

                <div className="grid gap-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs uppercase tracking-wide text-muted-foreground">CAS number</Label>
                    {confBadge("cas_number")}
                  </div>
                  <Input value={values.cas_number} onChange={(e) => setValues((v) => ({ ...v, cas_number: e.target.value }))} />
                  {scan.cas_number && scan.cas_checksum_valid === false && (
                    <p className="flex items-center gap-1 text-[11px] text-hazard-foreground">
                      <AlertTriangle className="h-3 w-3" /> Check digit didn't validate — likely a misread digit, please verify.
                    </p>
                  )}
                </div>

                <div className="grid gap-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs uppercase tracking-wide text-muted-foreground">Expiry date</Label>
                    {confBadge("expiry_date")}
                  </div>
                  <Input type="date" value={values.expiry_date} onChange={(e) => setValues((v) => ({ ...v, expiry_date: e.target.value }))} />
                </div>

                <div className="grid gap-1.5">
                  <Label className="text-xs uppercase tracking-wide text-muted-foreground">GHS hazard codes</Label>
                  <div className="flex flex-wrap gap-2">
                    {ghsCodes.length === 0 && <span className="text-xs text-muted-foreground">None detected</span>}
                    {ghsCodes.map((g) => (
                      <Badge key={g} className="gap-1 rounded-full bg-primary-soft text-primary hover:bg-primary-soft">
                        {g}
                        <button onClick={() => setGhsCodes((codes) => codes.filter((c) => c !== g))} aria-label={`Remove ${g}`}>
                          <X className="h-3 w-3" />
                        </button>
                      </Badge>
                    ))}
                  </div>
                </div>

                <div className="grid gap-1.5">
                  <Label className="text-xs uppercase tracking-wide text-muted-foreground">Manufacturer</Label>
                  <Input value={values.manufacturer} onChange={(e) => setValues((v) => ({ ...v, manufacturer: e.target.value }))} placeholder="Not detected — enter manually if known" />
                </div>

                <div className="grid gap-1.5">
                  <Label className="text-xs uppercase tracking-wide text-muted-foreground">Notes</Label>
                  <Textarea rows={3} value={values.notes} onChange={(e) => setValues((v) => ({ ...v, notes: e.target.value }))} placeholder="Add handling instructions…" />
                </div>

                <div className="flex justify-end gap-2 border-t border-border pt-4">
                  <Button variant="outline" onClick={reset}>Clear</Button>
                  <Button onClick={saveAsChemical} disabled={!values.name.trim()}>Save as chemical</Button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
