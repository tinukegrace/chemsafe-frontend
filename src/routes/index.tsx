import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import {
  ArrowRight,
  BarChart3,
  Beaker,
  Bell,
  Boxes,
  CheckCircle2,
  ChevronDown,
  FileScan,
  FlaskConical,
  Github,
  Linkedin,
  Menu,
  QrCode,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Twitter,
  X,
  Zap,
} from "lucide-react";
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  component: Landing,
});

const NAV = [
  { label: "Home", href: "#top" },
  { label: "Features", href: "#features" },
  { label: "How It Works", href: "#how" },
  { label: "About", href: "#about" },
  { label: "FAQ", href: "#faq" },
  { label: "Contact", href: "#contact" },
];

function Logo({ className = "" }: { className?: string }) {
  return (
    <div className={"flex items-center gap-2 " + className}>
      <div className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-teal text-primary-foreground shadow-soft">
        <FlaskConical className="h-5 w-5" strokeWidth={2.5} />
      </div>
      <span className="font-display text-lg font-bold tracking-tight text-foreground">
        Chem<span className="text-primary">Safe</span>
      </span>
    </div>
  );
}

function Nav() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return (
    <header
      className={
        "fixed inset-x-0 top-0 z-50 transition-all " +
        (scrolled
          ? "border-b border-border/60 glass-panel"
          : "bg-transparent")
      }
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="focus:outline-none">
          <Logo />
        </Link>
        <nav className="hidden items-center gap-1 md:flex">
          {NAV.map((n) => (
            <a
              key={n.label}
              href={n.href}
              className="rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              {n.label}
            </a>
          ))}
        </nav>
        <div className="hidden items-center gap-2 md:flex">
          <Link
            to="/auth"
            className="rounded-lg px-3.5 py-2 text-sm font-medium text-foreground hover:bg-accent"
          >
            Log in
          </Link>
          <Link
            to="/auth"
            search={{ mode: "signup" }}
            className="group inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-soft transition-all hover:shadow-elevated"
          >
            Get started
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>
        <button
          onClick={() => setOpen((v) => !v)}
          className="rounded-lg p-2 text-foreground hover:bg-accent md:hidden"
          aria-label="Toggle menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>
      {open && (
        <div className="border-t border-border bg-background md:hidden">
          <div className="space-y-1 px-4 py-3">
            {NAV.map((n) => (
              <a
                key={n.label}
                href={n.href}
                onClick={() => setOpen(false)}
                className="block rounded-md px-3 py-2 text-sm font-medium text-foreground hover:bg-accent"
              >
                {n.label}
              </a>
            ))}
            <div className="mt-3 flex gap-2">
              <Link
                to="/auth"
                className="flex-1 rounded-lg border border-border px-3 py-2 text-center text-sm font-medium"
              >
                Log in
              </Link>
              <Link
                to="/auth"
                search={{ mode: "signup" }}
                className="flex-1 rounded-lg bg-primary px-3 py-2 text-center text-sm font-semibold text-primary-foreground"
              >
                Get started
              </Link>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

function HeroIllustration() {
  return (
    <div className="relative mx-auto w-full max-w-lg">
      {/* Dashboard mock card */}
      <motion.div
        initial={{ opacity: 0, y: 20, rotate: -1 }}
        animate={{ opacity: 1, y: 0, rotate: -1 }}
        transition={{ duration: 0.6, delay: 0.2 }}
        className="glass-panel relative rounded-2xl p-5 shadow-elevated"
      >
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <div className="h-2.5 w-2.5 rounded-full bg-critical" />
            <div className="h-2.5 w-2.5 rounded-full bg-hazard" />
            <div className="h-2.5 w-2.5 rounded-full bg-success" />
          </div>
          <span className="text-xs font-medium text-muted-foreground">ChemSafe Dashboard</span>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3">
          {[
            { label: "Chemicals", val: "1,248", tint: "bg-primary-soft text-primary" },
            { label: "Alerts", val: "12", tint: "bg-hazard-soft text-hazard" },
            { label: "Expiring", val: "7", tint: "bg-critical-soft text-critical" },
          ].map((k) => (
            <div key={k.label} className={"rounded-lg p-3 " + k.tint}>
              <div className="text-lg font-bold">{k.val}</div>
              <div className="text-[10px] font-medium uppercase tracking-wider opacity-80">{k.label}</div>
            </div>
          ))}
        </div>
        <div className="mt-4 space-y-2">
          {[
            { name: "Acetone (CAS 67-64-1)", pct: 78, tone: "bg-primary" },
            { name: "Sulfuric Acid", pct: 42, tone: "bg-teal" },
            { name: "Methanol", pct: 91, tone: "bg-success" },
          ].map((r) => (
            <div key={r.name} className="rounded-lg border border-border bg-surface p-3">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-xs font-medium text-foreground">{r.name}</span>
                <span className="text-[10px] font-semibold text-muted-foreground">{r.pct}%</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                <div className={"h-full " + r.tone} style={{ width: r.pct + "%" }} />
              </div>
            </div>
          ))}
        </div>
      </motion.div>

      {/* Floating OCR card */}
      <motion.div
        initial={{ opacity: 0, x: 40, y: 20 }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{ duration: 0.7, delay: 0.5 }}
        className="absolute -right-6 -top-10 hidden w-56 rounded-2xl border border-border bg-card p-4 shadow-elevated sm:block"
      >
        <div className="flex items-center gap-2 text-xs font-semibold text-primary">
          <FileScan className="h-4 w-4" /> OCR Scan Complete
        </div>
        <div className="mt-2 space-y-1 text-xs">
          <div className="flex justify-between"><span className="text-muted-foreground">Name</span><span className="font-medium">Ethanol</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">CAS</span><span className="font-medium">64-17-5</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Class</span><span className="font-medium text-hazard">Flammable</span></div>
        </div>
      </motion.div>

      {/* Floating hazard chip */}
      <motion.div
        initial={{ opacity: 0, x: -30, y: 30 }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{ duration: 0.7, delay: 0.7 }}
        className="absolute -bottom-6 -left-6 hidden items-center gap-2 rounded-full border border-hazard-soft bg-hazard-soft px-3.5 py-2 shadow-soft sm:flex"
      >
        <ShieldAlert className="h-4 w-4 text-hazard" />
        <span className="text-xs font-semibold text-hazard-foreground">GHS02 detected</span>
      </motion.div>
    </div>
  );
}

function Hero() {
  return (
    <section id="top" className="relative overflow-hidden bg-hero-radial pt-28 pb-16 lg:pt-36 lg:pb-24">
      <div className="absolute inset-0 bg-grid-soft opacity-40 [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_70%)]" />
      <div className="relative mx-auto grid max-w-7xl items-center gap-14 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary-soft px-3 py-1.5 text-xs font-semibold text-primary">
            <Sparkles className="h-3.5 w-3.5" /> AI-powered lab safety
          </div>
          <h1 className="mt-5 font-display text-4xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
            Modern chemical inventory,{" "}
            <span className="bg-gradient-to-r from-primary to-teal bg-clip-text text-transparent">
              zero blind spots.
            </span>
          </h1>
          <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            ChemSafe helps research and industrial laboratories track every reagent,
            monitor expiry and stock, and detect hazards automatically — combining OCR label
            reading, barcode scanning and real-time alerting in one enterprise-grade platform.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              to="/auth"
              search={{ mode: "signup" }}
              className="group inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-elevated transition-all hover:shadow-glow"
            >
              Start free trial
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
            <a
              href="#how"
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-5 py-3 text-sm font-semibold text-foreground transition-colors hover:bg-accent"
            >
              See how it works
            </a>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-success" /> GHS-compliant</span>
            <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-success" /> Role-based access</span>
            <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-success" /> Full audit trail</span>
          </div>
        </motion.div>
        <HeroIllustration />
      </div>
    </section>
  );
}

function StatsStrip() {
  const stats = [
    { v: "68%", l: "average time saved on inventory audits" },
    { v: "0", l: "unnoticed expired reagents with ChemSafe active" },
    { v: "10x", l: "faster GHS classification vs manual review" },
    { v: "24/7", l: "hazard monitoring & alerting" },
  ];
  return (
    <section className="border-y border-border bg-surface-muted">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-10 sm:px-6 lg:grid-cols-4 lg:px-8">
        {stats.map((s) => (
          <div key={s.l} className="text-center sm:text-left">
            <div className="font-display text-3xl font-bold text-foreground sm:text-4xl">{s.v}</div>
            <div className="mt-1 text-xs text-muted-foreground sm:text-sm">{s.l}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Problem() {
  return (
    <section id="about" className="py-20 sm:py-24">
      <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
        <div className="inline-flex items-center gap-2 rounded-full bg-critical-soft px-3 py-1 text-xs font-semibold text-critical">
          The problem
        </div>
        <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Manual chemical inventory is slow, error-prone, and unsafe.
        </h2>
        <p className="mt-4 text-base leading-relaxed text-muted-foreground sm:text-lg">
          Labs still rely on spreadsheets, sticky notes and paper logs to track hundreds of reagents.
          Expired chemicals go unnoticed. Hazards get missed. Compliance audits become a scramble.
          Staff spend hours on paperwork that should be automated.
        </p>
        <div className="mx-auto mt-10 grid max-w-3xl gap-4 sm:grid-cols-3">
          {[
            { t: "Missed expiries", d: "Reagents past shelf life used in experiments." },
            { t: "Silent hazards", d: "Incompatible chemicals stored side by side." },
            { t: "Audit chaos", d: "Weeks of preparation for a single inspection." },
          ].map((p) => (
            <div key={p.t} className="rounded-xl border border-border bg-surface p-5 text-left shadow-soft">
              <div className="font-display text-lg font-semibold text-foreground">{p.t}</div>
              <div className="mt-1 text-sm text-muted-foreground">{p.d}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const FEATURES = [
  { icon: Boxes, title: "Chemical inventory", desc: "Search, filter and manage every reagent with quantity, location, expiry and supplier data." },
  { icon: FileScan, title: "OCR label capture", desc: "Snap a photo of a chemical label — the system extracts name, CAS number, hazard class and more." },
  { icon: QrCode, title: "Barcode scanning", desc: "Register and audit chemicals in seconds with your webcam or mobile camera." },
  { icon: ShieldAlert, title: "Hazard monitoring", desc: "Automatic GHS classification, incompatibility warnings and severity-scored alerts." },
  { icon: Bell, title: "Real-time alerts", desc: "Get notified about low stock, near-expiry reagents, hazard incidents and audit events." },
  { icon: BarChart3, title: "Reports & compliance", desc: "One-click inventory, hazard, expiry and low-stock reports — export as PDF or CSV." },
];

function Features() {
  return (
    <section id="features" className="bg-surface-muted py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-teal-soft px-3 py-1 text-xs font-semibold text-teal">
            Platform
          </div>
          <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Everything a modern laboratory needs.
          </h2>
          <p className="mt-4 text-base text-muted-foreground">
            Purpose-built for research, pharmaceutical and industrial labs. Deploy in minutes; audit-ready from day one.
          </p>
        </div>
        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.4, delay: i * 0.05 }}
              className="group relative overflow-hidden rounded-2xl border border-border bg-surface p-6 shadow-soft transition-all hover:-translate-y-0.5 hover:shadow-elevated"
            >
              <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-primary-soft text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <f.icon className="h-5 w-5" />
              </div>
              <h3 className="font-display text-lg font-semibold text-foreground">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  const steps = [
    {
      icon: Beaker,
      title: "Capture",
      desc: "Register chemicals manually, scan a barcode, or snap a photo of the label for instant OCR extraction.",
    },
    {
      icon: Zap,
      title: "Analyze",
      desc: "Automatic GHS classification, hazard detection, compatibility checks and expiry tracking run in the background.",
    },
    {
      icon: ShieldCheck,
      title: "Act",
      desc: "Get real-time alerts, generate compliance reports, and keep your lab audit-ready — all from one dashboard.",
    },
  ];
  return (
    <section id="how" className="py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
            How it works
          </div>
          <h2 className="mt-4 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Three simple steps. Zero training required.
          </h2>
        </div>
        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {steps.map((s, i) => (
            <div key={s.title} className="relative rounded-2xl border border-border bg-surface p-6 shadow-soft">
              <div className="absolute -top-4 left-6 flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-primary to-teal text-sm font-bold text-primary-foreground shadow-soft">
                {i + 1}
              </div>
              <div className="mt-3 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-teal-soft text-teal">
                <s.icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-display text-lg font-semibold">{s.title}</h3>
              <p className="mt-1.5 text-sm text-muted-foreground">{s.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Testimonials() {
  const items = [
    {
      quote: "ChemSafe eliminated a three-hour weekly audit down to a five-minute review. Our inspectors were impressed.",
      name: "Dr. Amara Chen",
      role: "Lab Manager, Polymer Research Institute",
    },
    {
      quote: "OCR label capture alone saved us from restocking an expired batch of reagents. It paid for itself in a month.",
      name: "Prof. Idris Bello",
      role: "Head of Chemistry, Federal University",
    },
    {
      quote: "Finally a hazard tracker built for real labs. Clean interface, sensible defaults, no learning curve.",
      name: "Sofia Martinez",
      role: "QA Lead, PharmaCore Labs",
    },
  ];
  return (
    <section className="bg-surface-muted py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">
            Trusted by lab teams that value precision.
          </h2>
        </div>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {items.map((t) => (
            <figure key={t.name} className="rounded-2xl border border-border bg-surface p-6 shadow-soft">
              <blockquote className="text-sm leading-relaxed text-foreground">"{t.quote}"</blockquote>
              <figcaption className="mt-4 border-t border-border pt-4">
                <div className="text-sm font-semibold text-foreground">{t.name}</div>
                <div className="text-xs text-muted-foreground">{t.role}</div>
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

function FAQ() {
  const items = [
    {
      q: "How does ChemSafe classify hazards?",
      a: "ChemSafe reads chemical names, CAS numbers and pictogram data from labels, then maps them to the GHS (Globally Harmonized System) classes. You can review and adjust the classification for any reagent.",
    },
    {
      q: "Can I import my existing inventory?",
      a: "Yes. Bulk-import via CSV, or add reagents one at a time using the manual form, OCR label capture or barcode scanning.",
    },
    {
      q: "Does it work on mobile?",
      a: "Absolutely. The interface is fully responsive — register chemicals, scan barcodes and check alerts from a phone or tablet in the lab.",
    },
    {
      q: "How is user access controlled?",
      a: "Two built-in roles: Administrator and Laboratory Staff. Administrators manage users, permissions and system settings. Staff manage inventory and alerts within their assigned lab.",
    },
    {
      q: "Is my data secure?",
      a: "All data is stored in an isolated managed database with row-level security, encrypted at rest and in transit. Every write is captured in an immutable audit log.",
    },
  ];
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section id="faq" className="py-20 sm:py-24">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-teal-soft px-3 py-1 text-xs font-semibold text-teal">
            FAQ
          </div>
          <h2 className="mt-4 font-display text-3xl font-bold tracking-tight sm:text-4xl">Frequently asked questions</h2>
        </div>
        <div className="mt-10 space-y-3">
          {items.map((it, i) => (
            <div key={it.q} className="overflow-hidden rounded-xl border border-border bg-surface">
              <button
                onClick={() => setOpen(open === i ? null : i)}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
              >
                <span className="font-medium text-foreground">{it.q}</span>
                <ChevronDown
                  className={
                    "h-5 w-5 text-muted-foreground transition-transform " +
                    (open === i ? "rotate-180" : "")
                  }
                />
              </button>
              {open === i && (
                <div className="border-t border-border px-5 py-4 text-sm leading-relaxed text-muted-foreground">
                  {it.a}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function CTA() {
  return (
    <section id="contact" className="py-20 sm:py-24">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl border border-border bg-gradient-to-br from-primary to-teal p-10 text-center shadow-elevated sm:p-14">
          <div className="absolute inset-0 bg-grid-soft opacity-20" />
          <div className="relative">
            <h2 className="font-display text-3xl font-bold tracking-tight text-primary-foreground sm:text-4xl">
              Ready to modernize your laboratory?
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-sm text-primary-foreground/90 sm:text-base">
              Join research and industrial labs using ChemSafe to eliminate blind spots in chemical
              management. Free during pilot — no credit card required.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link
                to="/auth"
                search={{ mode: "signup" }}
                className="inline-flex items-center gap-2 rounded-lg bg-surface px-6 py-3 text-sm font-semibold text-primary shadow-soft hover:opacity-90"
              >
                Create your account <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="mailto:hello@chemsafe.app"
                className="inline-flex items-center gap-2 rounded-lg border border-primary-foreground/30 px-6 py-3 text-sm font-semibold text-primary-foreground hover:bg-primary-foreground/10"
              >
                Talk to sales
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <Logo />
            <p className="mt-3 max-w-sm text-sm text-muted-foreground">
              ChemSafe is a modern chemical inventory and hazard monitoring platform for
              research, pharmaceutical and industrial laboratories.
            </p>
          </div>
          <div>
            <div className="text-sm font-semibold text-foreground">Product</div>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li><a href="#features" className="hover:text-foreground">Features</a></li>
              <li><a href="#how" className="hover:text-foreground">How it works</a></li>
              <li><a href="#faq" className="hover:text-foreground">FAQ</a></li>
              <li><Link to="/auth" className="hover:text-foreground">Sign in</Link></li>
            </ul>
          </div>
          <div>
            <div className="text-sm font-semibold text-foreground">Legal</div>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              <li><a href="#" className="hover:text-foreground">Privacy policy</a></li>
              <li><a href="#" className="hover:text-foreground">Terms of service</a></li>
              <li><a href="mailto:hello@chemsafe.app" className="hover:text-foreground">Contact</a></li>
            </ul>
          </div>
        </div>
        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-border pt-6 sm:flex-row sm:items-center">
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} ChemSafe. Built for safer laboratories.
          </p>
          <div className="flex gap-3 text-muted-foreground">
            <a href="#" aria-label="Twitter" className="hover:text-foreground"><Twitter className="h-4 w-4" /></a>
            <a href="#" aria-label="LinkedIn" className="hover:text-foreground"><Linkedin className="h-4 w-4" /></a>
            <a href="#" aria-label="GitHub" className="hover:text-foreground"><Github className="h-4 w-4" /></a>
          </div>
        </div>
      </div>
    </footer>
  );
}

function Landing() {
  return (
    <div className="min-h-screen bg-background">
      <Nav />
      <main>
        <Hero />
        <StatsStrip />
        <Problem />
        <Features />
        <HowItWorks />
        <Testimonials />
        <FAQ />
        <CTA />
      </main>
      <Footer />
    </div>
  );
}
