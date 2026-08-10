import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  FlaskConical,
  Loader2,
  Mail,
  ShieldCheck,
  UserCog,
  Users,
} from "lucide-react";
import { getCurrentUser, login, register, requestPasswordReset } from "@/lib/auth";
import { apiErrorMessage } from "@/lib/api-client";

type Mode = "signin" | "signup" | "forgot";

const searchSchema = z.object({
  mode: z.enum(["signin", "signup", "forgot"]).optional(),
});

export const Route = createFileRoute("/auth")({
  validateSearch: (s) => searchSchema.parse(s),
  head: () => ({
    meta: [
      { title: "Sign in — ChemSafe" },
      { name: "description", content: "Sign in to your ChemSafe workspace or create a new laboratory account." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

const signInSchema = z.object({
  email: z.string().trim().email("Enter a valid email"),
  password: z.string().min(6, "Password is required"),
  remember: z.boolean().optional(),
});

const signUpSchema = z.object({
  full_name: z.string().trim().min(2, "Enter your full name").max(80),
  email: z.string().trim().email("Enter a valid email"),
  department: z.string().trim().max(80).optional(),
  password: z.string().min(8, "At least 8 characters"),
  role: z.enum(["administrator", "lab_staff"]),
});

const forgotSchema = z.object({ email: z.string().trim().email("Enter a valid email") });

function Field({
  label,
  error,
  children,
  hint,
}: {
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-foreground">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-muted-foreground">{hint}</span>}
      {error && <span className="mt-1 block text-xs font-medium text-critical">{error}</span>}
    </label>
  );
}

function Input(props: React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  const { invalid, className = "", ...rest } = props;
  return (
    <input
      {...rest}
      className={
        "block w-full rounded-lg border bg-surface px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 shadow-soft focus:outline-none focus:ring-2 focus:ring-primary/40 transition " +
        (invalid ? "border-critical" : "border-input") +
        " " +
        className
      }
    />
  );
}

function PasswordInput(props: React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }) {
  const [show, setShow] = useState(false);
  const { invalid, className = "", ...rest } = props;
  return (
    <div className="relative">
      <input
        {...rest}
        type={show ? "text" : "password"}
        className={
          "block w-full rounded-lg border bg-surface px-3.5 py-2.5 pr-10 text-sm text-foreground placeholder:text-muted-foreground/70 shadow-soft focus:outline-none focus:ring-2 focus:ring-primary/40 transition " +
          (invalid ? "border-critical" : "border-input") +
          " " +
          className
        }
      />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        className="absolute inset-y-0 right-0 flex items-center pr-3 text-muted-foreground hover:text-foreground"
        aria-label={show ? "Hide password" : "Show password"}
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>(search.mode ?? "signin");

  // If already signed in, bounce to dashboard
  useEffect(() => {
    getCurrentUser().then((user) => {
      if (user) navigate({ to: "/dashboard", replace: true }).catch(() => {});
    });
  }, [navigate]);

  return (
    <div className="min-h-screen bg-background">
      {/* Split layout */}
      <div className="grid min-h-screen lg:grid-cols-2">
        {/* Left: brand panel */}
        <aside className="relative hidden overflow-hidden bg-gradient-to-br from-primary via-primary to-teal p-10 text-primary-foreground lg:flex lg:flex-col lg:justify-between">
          <div className="absolute inset-0 bg-grid-soft opacity-10" />
          <div className="relative">
            <Link to="/" className="inline-flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-foreground/15 backdrop-blur">
                <FlaskConical className="h-6 w-6" strokeWidth={2.5} />
              </div>
              <span className="font-display text-xl font-bold">ChemSafe</span>
            </Link>
          </div>
          <div className="relative space-y-6">
            <h1 className="font-display text-3xl font-bold leading-tight sm:text-4xl">
              Precision inventory. <br /> Uncompromising safety.
            </h1>
            <p className="max-w-md text-sm text-primary-foreground/90 sm:text-base">
              Join laboratory teams using ChemSafe to eliminate blind spots in chemical
              tracking, hazard monitoring and compliance reporting.
            </p>
            <ul className="space-y-2.5 text-sm">
              {[
                "Real-time expiry & stock alerts",
                "Automatic GHS hazard classification",
                "OCR + barcode label capture",
                "Full audit trail for inspections",
              ].map((t) => (
                <li key={t} className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-primary-foreground" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="relative text-xs text-primary-foreground/70">
            © {new Date().getFullYear()} ChemSafe. All rights reserved.
          </div>
        </aside>

        {/* Right: form */}
        <main className="flex flex-col px-4 py-8 sm:px-8 lg:px-12">
          <div className="flex items-center justify-between">
            <Link to="/" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
              <ArrowLeft className="h-4 w-4" /> Back to home
            </Link>
            <div className="lg:hidden">
              <Link to="/" className="inline-flex items-center gap-2">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                  <FlaskConical className="h-4 w-4" />
                </div>
                <span className="font-display text-base font-bold">ChemSafe</span>
              </Link>
            </div>
          </div>

          <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center py-10">
            <motion.div
              key={mode}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
            >
              {mode === "signin" && <SignIn onSwitch={setMode} />}
              {mode === "signup" && <SignUp onSwitch={setMode} />}
              {mode === "forgot" && <Forgot onSwitch={setMode} />}
            </motion.div>
          </div>
        </main>
      </div>
    </div>
  );
}

function SignIn({ onSwitch }: { onSwitch: (m: Mode) => void }) {
  const [values, setValues] = useState({ email: "", password: "", remember: true });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = signInSchema.safeParse(values);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      parsed.error.issues.forEach((i) => (errs[i.path[0] as string] = i.message));
      setErrors(errs);
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      await login(parsed.data.email, parsed.data.password);
      toast.success("Welcome back to ChemSafe");
      navigate({ to: "/dashboard", replace: true }).catch(() => {});
    } catch (err) {
      toast.error("Sign-in failed", { description: apiErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h2 className="font-display text-2xl font-bold text-foreground sm:text-3xl">Sign in</h2>
      <p className="mt-1.5 text-sm text-muted-foreground">
        Welcome back. Enter your credentials to access your workspace.
      </p>

      <form className="mt-6 space-y-4" onSubmit={onSubmit} noValidate>
        <Field label="Work email" error={errors.email}>
          <Input
            type="email"
            autoComplete="email"
            placeholder="you@lab.org"
            value={values.email}
            invalid={!!errors.email}
            onChange={(e) => setValues((v) => ({ ...v, email: e.target.value }))}
          />
        </Field>
        <Field label="Password" error={errors.password}>
          <PasswordInput
            autoComplete="current-password"
            placeholder="Enter your password"
            value={values.password}
            invalid={!!errors.password}
            onChange={(e) => setValues((v) => ({ ...v, password: e.target.value }))}
          />
        </Field>
        <div className="flex items-center justify-between text-sm">
          <label className="inline-flex items-center gap-2 text-muted-foreground">
            <input
              type="checkbox"
              checked={values.remember}
              onChange={(e) => setValues((v) => ({ ...v, remember: e.target.checked }))}
              className="h-4 w-4 rounded border-input text-primary focus:ring-primary"
            />
            Remember me
          </label>
          <button type="button" onClick={() => onSwitch("forgot")} className="font-medium text-primary hover:underline">
            Forgot password?
          </button>
        </div>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-soft transition hover:opacity-90 disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Sign in <ArrowRight className="h-4 w-4" /></>}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Don't have an account?{" "}
        <button onClick={() => onSwitch("signup")} className="font-semibold text-primary hover:underline">
          Create one
        </button>
      </p>
    </div>
  );
}

function SignUp({ onSwitch }: { onSwitch: (m: Mode) => void }) {
  const [values, setValues] = useState({
    full_name: "",
    email: "",
    department: "",
    password: "",
    role: "lab_staff" as "lab_staff" | "administrator",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = signUpSchema.safeParse(values);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      parsed.error.issues.forEach((i) => (errs[i.path[0] as string] = i.message));
      setErrors(errs);
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      await register({
        email: parsed.data.email,
        password: parsed.data.password,
        full_name: parsed.data.full_name,
        department: parsed.data.department,
        role: parsed.data.role,
      });
      toast.success("Welcome to ChemSafe");
      navigate({ to: "/dashboard", replace: true }).catch(() => {});
    } catch (err) {
      toast.error("Sign-up failed", { description: apiErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h2 className="font-display text-2xl font-bold text-foreground sm:text-3xl">Create your account</h2>
      <p className="mt-1.5 text-sm text-muted-foreground">
        Start managing your laboratory in under two minutes.
      </p>

      <form className="mt-6 space-y-4" onSubmit={onSubmit} noValidate>
        <Field label="Full name" error={errors.full_name}>
          <Input
            placeholder="Ada Lovelace"
            autoComplete="name"
            value={values.full_name}
            invalid={!!errors.full_name}
            onChange={(e) => setValues((v) => ({ ...v, full_name: e.target.value }))}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Work email" error={errors.email}>
            <Input
              type="email"
              autoComplete="email"
              placeholder="you@lab.org"
              value={values.email}
              invalid={!!errors.email}
              onChange={(e) => setValues((v) => ({ ...v, email: e.target.value }))}
            />
          </Field>
          <Field label="Department" error={errors.department} hint="Optional">
            <Input
              placeholder="Organic Chemistry"
              value={values.department}
              onChange={(e) => setValues((v) => ({ ...v, department: e.target.value }))}
            />
          </Field>
        </div>
        <Field label="Password" error={errors.password} hint="Minimum 8 characters.">
          <PasswordInput
            autoComplete="new-password"
            placeholder="Create a strong password"
            value={values.password}
            invalid={!!errors.password}
            onChange={(e) => setValues((v) => ({ ...v, password: e.target.value }))}
          />
        </Field>
        <div>
          <span className="mb-1.5 block text-sm font-medium text-foreground">Choose your role</span>
          <div className="grid gap-2 sm:grid-cols-2">
            {[
              { v: "lab_staff", label: "Laboratory staff", desc: "Register, scan and monitor reagents.", icon: Users },
              { v: "administrator", label: "Administrator", desc: "Manage users, roles and system-wide settings.", icon: UserCog },
            ].map((r) => {
              const active = values.role === r.v;
              return (
                <button
                  type="button"
                  key={r.v}
                  onClick={() => setValues((v) => ({ ...v, role: r.v as "lab_staff" | "administrator" }))}
                  className={
                    "flex items-start gap-3 rounded-xl border p-3 text-left transition " +
                    (active
                      ? "border-primary bg-primary-soft ring-2 ring-primary/20"
                      : "border-border bg-surface hover:border-primary/40")
                  }
                >
                  <div className={"mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg " + (active ? "bg-primary text-primary-foreground" : "bg-muted text-foreground")}>
                    <r.icon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-foreground">{r.label}</div>
                    <div className="mt-0.5 text-xs text-muted-foreground">{r.desc}</div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-soft transition hover:opacity-90 disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Create account <ArrowRight className="h-4 w-4" /></>}
        </button>
        <p className="text-center text-xs text-muted-foreground">
          By creating an account you agree to our{" "}
          <a href="#" className="underline hover:text-foreground">Terms</a> and{" "}
          <a href="#" className="underline hover:text-foreground">Privacy Policy</a>.
        </p>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <button onClick={() => onSwitch("signin")} className="font-semibold text-primary hover:underline">
          Sign in
        </button>
      </p>
    </div>
  );
}

function Forgot({ onSwitch }: { onSwitch: (m: Mode) => void }) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = forgotSchema.safeParse({ email });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    setError(undefined);
    setLoading(true);
    try {
      await requestPasswordReset(email);
      setSent(true);
      toast.success("Reset link sent");
    } catch (err) {
      toast.error("Couldn't send reset email", { description: apiErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
        <ShieldCheck className="h-3.5 w-3.5" /> Account recovery
      </div>
      <h2 className="font-display text-2xl font-bold text-foreground sm:text-3xl">Reset your password</h2>
      <p className="mt-1.5 text-sm text-muted-foreground">
        We'll email you a secure link to set a new password.
      </p>

      {sent ? (
        <div className="mt-6 rounded-xl border border-success-soft bg-success-soft p-4">
          <div className="flex items-center gap-2 text-success">
            <Mail className="h-4 w-4" />
            <span className="text-sm font-semibold">Check your inbox</span>
          </div>
          <p className="mt-1 text-xs text-foreground/80">
            If an account exists for <span className="font-medium">{email}</span>, you'll receive a reset link shortly.
          </p>
        </div>
      ) : (
        <form className="mt-6 space-y-4" onSubmit={onSubmit} noValidate>
          <Field label="Email address" error={error}>
            <Input
              type="email"
              autoComplete="email"
              placeholder="you@lab.org"
              value={email}
              invalid={!!error}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-soft transition hover:opacity-90 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Send reset link"}
          </button>
        </form>
      )}

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Remembered it?{" "}
        <button onClick={() => onSwitch("signin")} className="font-semibold text-primary hover:underline">
          Back to sign in
        </button>
      </p>
    </div>
  );
}
