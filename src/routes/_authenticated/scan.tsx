import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { BrowserMultiFormatReader, type IScannerControls } from "@zxing/browser";
import { BarcodeFormat, NotFoundException } from "@zxing/library";
import { Camera, CameraOff, Flashlight, PackagePlus, QrCode, RefreshCcw, ScanLine, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { lookupChemicalByBarcode } from "@/lib/chemicals-api";
import { apiErrorMessage } from "@/lib/api-client";
import { HAZARD_LABELS, STATUS_LABELS, hazardTone, statusTone, type Chemical } from "@/lib/chemicals";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/scan")({
  head: () => ({ meta: [{ title: "Barcode scan — ChemSafe" }, { name: "robots", content: "noindex" }] }),
  component: ScanPage,
});

const DRAFT_KEY = "chemsafe:register:draft";

type Decoded = { code: string; format: string };
type LookupState =
  | { kind: "idle" }
  | { kind: "searching"; decoded: Decoded }
  | { kind: "found"; decoded: Decoded; chemical: Chemical }
  | { kind: "not_found"; decoded: Decoded };

function ScanPage() {
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const readerRef = useRef(new BrowserMultiFormatReader());

  const [active, setActive] = useState(false);
  const [torch, setTorch] = useState(false);
  const [torchSupported, setTorchSupported] = useState(true);
  const [state, setState] = useState<LookupState>({ kind: "idle" });
  const lockedRef = useRef(false);

  const stop = () => {
    controlsRef.current?.stop();
    controlsRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    lockedRef.current = false;
    setActive(false); setTorch(false);
  };

  useEffect(() => () => stop(), []);

  const runLookup = async (decoded: Decoded) => {
    setState({ kind: "searching", decoded });
    try {
      const chemical = await lookupChemicalByBarcode(decoded.code);
      setState(chemical ? { kind: "found", decoded, chemical } : { kind: "not_found", decoded });
      if (chemical) toast.success("Chemical found");
      else toast.message("Not registered", { description: "No chemical is on file with this barcode yet." });
    } catch (err) {
      toast.error("Lookup failed", { description: apiErrorMessage(err) });
      lockedRef.current = false;
      setState({ kind: "idle" });
    }
  };

  const start = async () => {
    lockedRef.current = false;
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      streamRef.current = s;
      if (!videoRef.current) return;
      videoRef.current.srcObject = s;
      await videoRef.current.play();
      setActive(true);
      setState({ kind: "idle" });

      const controls = await readerRef.current.decodeFromVideoElement(videoRef.current, (result, error) => {
        if (result && !lockedRef.current) {
          lockedRef.current = true;
          const decoded: Decoded = {
            code: result.getText(),
            format: BarcodeFormat[result.getBarcodeFormat()]?.replace(/_/g, "-") ?? "Unknown",
          };
          runLookup(decoded);
        } else if (error && !(error instanceof NotFoundException)) {
          // NotFoundException fires on essentially every frame with no
          // barcode in view — expected, not a real error. Anything else is.
          console.warn("Barcode decode error:", error);
        }
      });
      controlsRef.current = controls;
      setTorchSupported(typeof controls.switchTorch === "function");
    } catch {
      toast.error("Camera unavailable", { description: "Grant camera access or use a device with a rear camera." });
    }
  };

  const toggleTorch = async () => {
    if (!controlsRef.current?.switchTorch) {
      toast.error("Torch not supported on this device/browser");
      return;
    }
    try {
      await controlsRef.current.switchTorch(!torch);
      setTorch((t) => !t);
    } catch {
      toast.error("Couldn't toggle torch", { description: "Your browser may not support it on this camera." });
    }
  };

  const scanAgain = () => { lockedRef.current = false; setState({ kind: "idle" }); };

  const registerManually = () => {
    if (state.kind !== "not_found") return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ barcode: state.decoded.code }));
    } catch {
      /* localStorage unavailable — Register opens blank */
    }
    navigate({ to: "/register" });
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-teal text-primary-foreground shadow-soft">
            <QrCode className="h-6 w-6" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-semibold text-primary">
              <Sparkles className="h-3 w-3" /> Barcode-assisted lookup
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">Barcode scanning</h1>
            <p className="text-sm text-muted-foreground">Point your camera at a container barcode to look it up in inventory.</p>
          </div>
        </div>
      </header>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        {/* Viewport */}
        <div className="relative overflow-hidden rounded-3xl border border-border bg-black shadow-elevated aspect-[4/3]">
          <video ref={videoRef} className={cn("h-full w-full object-cover", !active && "hidden")} muted playsInline />
          {!active && (
            <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-slate-900 to-slate-800 text-slate-100">
              <div className="text-center">
                <CameraOff className="mx-auto h-10 w-10 opacity-70" />
                <p className="mt-3 text-sm opacity-80">Camera is off</p>
                <Button onClick={start} className="mt-4"><Camera className="mr-2 h-4 w-4" />Start camera</Button>
              </div>
            </div>
          )}

          {active && (
            <>
              <div className="pointer-events-none absolute inset-0 grid place-items-center">
                <div className="relative h-56 w-80 rounded-xl border-2 border-white/70 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]">
                  <span className="absolute -left-1 -top-1 h-5 w-5 rounded-tl-lg border-l-4 border-t-4 border-primary" />
                  <span className="absolute -right-1 -top-1 h-5 w-5 rounded-tr-lg border-r-4 border-t-4 border-primary" />
                  <span className="absolute -bottom-1 -left-1 h-5 w-5 rounded-bl-lg border-b-4 border-l-4 border-primary" />
                  <span className="absolute -bottom-1 -right-1 h-5 w-5 rounded-br-lg border-b-4 border-r-4 border-primary" />
                  {state.kind === "searching" && (
                    <motion.div
                      className="absolute left-2 right-2 h-0.5 rounded-full bg-primary shadow-[0_0_16px_2px_hsl(var(--primary))]"
                      initial={{ top: 8 }} animate={{ top: [8, 208, 8] }}
                      transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
                    />
                  )}
                </div>
              </div>
              <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/60 px-2 py-1.5 backdrop-blur">
                {torchSupported && (
                  <Button size="sm" variant="ghost" className="text-white hover:bg-white/10" onClick={toggleTorch}>
                    <Flashlight className={cn("h-4 w-4", torch && "text-amber-300")} /> <span className="ml-1">Torch</span>
                  </Button>
                )}
                <div className="flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs text-white">
                  <ScanLine className="h-3.5 w-3.5" /> Scanning…
                </div>
                <Button size="sm" variant="ghost" className="text-white hover:bg-white/10" onClick={stop}>
                  <CameraOff className="h-4 w-4" /> <span className="ml-1">Stop</span>
                </Button>
              </div>
            </>
          )}
        </div>

        {/* Result panel */}
        <aside className="rounded-3xl border border-border bg-surface p-6 shadow-elevated">
          <h2 className="font-display text-lg font-semibold">Detected reagent</h2>
          <p className="text-xs text-muted-foreground">Matches only against chemicals already registered in ChemSafe.</p>

          {state.kind === "idle" && (
            <div className="mt-6 rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              Point the reticle at a barcode — decoding happens automatically.
            </div>
          )}
          {state.kind === "searching" && (
            <div className="mt-6 space-y-3">
              <div className="h-3 w-2/3 animate-pulse rounded bg-muted" />
              <div className="h-3 w-1/2 animate-pulse rounded bg-muted" />
              <div className="h-3 w-3/5 animate-pulse rounded bg-muted" />
            </div>
          )}
          {state.kind === "found" && (
            <div className="mt-6 space-y-4">
              <div className="rounded-2xl bg-primary-soft p-4">
                <div className="flex items-center gap-2 text-xs text-primary">
                  <Badge variant="secondary" className="bg-white text-primary">{state.decoded.format}</Badge>
                  <span className="font-mono">{state.decoded.code}</span>
                </div>
                <div className="mt-2 font-display text-xl font-bold">{state.chemical.name}</div>
                <div className="text-xs text-muted-foreground">CAS {state.chemical.cas_number || "—"}</div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Badge className={cn("rounded-full", hazardTone(state.chemical.hazard_class))}>
                    {HAZARD_LABELS[state.chemical.hazard_class]}
                  </Badge>
                  <Badge className={cn("rounded-full", statusTone(state.chemical.status))}>
                    {STATUS_LABELS[state.chemical.status]}
                  </Badge>
                </div>
              </div>
              <div className="flex gap-2">
                <Button asChild className="flex-1">
                  <Link to="/inventory/$id" params={{ id: state.chemical.id }}>View in inventory</Link>
                </Button>
                <Button variant="outline" onClick={scanAgain}><RefreshCcw className="h-4 w-4" /></Button>
              </div>
            </div>
          )}
          {state.kind === "not_found" && (
            <div className="mt-6 space-y-4">
              <div className="rounded-2xl border border-hazard/30 bg-hazard-soft p-4">
                <div className="flex items-center gap-2 text-xs text-hazard-foreground">
                  <Badge variant="secondary" className="bg-white text-hazard-foreground">{state.decoded.format}</Badge>
                  <span className="font-mono">{state.decoded.code}</span>
                </div>
                <p className="mt-2 text-sm font-semibold text-hazard-foreground">Not currently registered</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  No chemical in ChemSafe has this barcode on file yet. You can register it now with the barcode pre-filled.
                </p>
              </div>
              <div className="flex gap-2">
                <Button className="flex-1" onClick={registerManually}>
                  <PackagePlus className="mr-1.5 h-4 w-4" /> Register manually
                </Button>
                <Button variant="outline" onClick={scanAgain}><RefreshCcw className="h-4 w-4" /></Button>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
