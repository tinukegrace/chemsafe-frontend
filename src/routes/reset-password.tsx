import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { ArrowRight, FlaskConical, Loader2, ShieldCheck } from "lucide-react";

import { confirmPasswordReset } from "@/lib/auth";
import { apiErrorMessage } from "@/lib/api-client";

const searchSchema = z.object({
  uid: z.string().optional(),
  token: z.string().optional(),
});

export const Route = createFileRoute("/reset-password")({
  validateSearch: (s) => searchSchema.parse(s),
  head: () => ({
    meta: [
      { title: "Reset password — ChemSafe" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ResetPasswordPage,
});

const schema = z
  .object({
    password: z.string().min(8, "At least 8 characters"),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { path: ["confirm"], message: "Passwords do not match" });

function ResetPasswordPage() {
  const { uid, token } = Route.useSearch();
  const navigate = useNavigate();
  const [values, setValues] = useState({ password: "", confirm: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  const linkValid = Boolean(uid && token);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = schema.safeParse(values);
    if (!parsed.success) {
      const errs: Record<string, string> = {};
      parsed.error.issues.forEach((i) => (errs[i.path[0] as string] = i.message));
      setErrors(errs);
      return;
    }
    setErrors({});
    setLoading(true);
    try {
      await confirmPasswordReset({ uid: uid!, token: token!, password: parsed.data.password });
      toast.success("Password updated — sign in with your new password");
      navigate({ to: "/auth", search: { mode: "signin" }, replace: true }).catch(() => {});
    } catch (err) {
      toast.error("Couldn't update password", { description: apiErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-hero-radial px-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-8 shadow-elevated">
        <Link to="/" className="inline-flex items-center gap-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-teal text-primary-foreground">
            <FlaskConical className="h-5 w-5" />
          </div>
          <span className="font-display text-lg font-bold">ChemSafe</span>
        </Link>
        <div className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
          <ShieldCheck className="h-3.5 w-3.5" /> Set new password
        </div>
        <h1 className="mt-3 font-display text-2xl font-bold">Choose a new password</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Your new password must be at least 8 characters long.
        </p>

        {!linkValid ? (
          <div className="mt-8 rounded-lg border border-critical/30 bg-critical-soft p-4 text-sm text-critical">
            This reset link is invalid or incomplete. Request a new one from the sign-in page.
          </div>
        ) : (
          <form className="mt-6 space-y-4" onSubmit={onSubmit} noValidate>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">New password</span>
              <input
                type="password"
                autoComplete="new-password"
                value={values.password}
                onChange={(e) => setValues((v) => ({ ...v, password: e.target.value }))}
                className={
                  "block w-full rounded-lg border bg-surface px-3.5 py-2.5 text-sm shadow-soft focus:outline-none focus:ring-2 focus:ring-primary/40 " +
                  (errors.password ? "border-critical" : "border-input")
                }
              />
              {errors.password && <span className="mt-1 block text-xs text-critical">{errors.password}</span>}
            </label>
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">Confirm password</span>
              <input
                type="password"
                autoComplete="new-password"
                value={values.confirm}
                onChange={(e) => setValues((v) => ({ ...v, confirm: e.target.value }))}
                className={
                  "block w-full rounded-lg border bg-surface px-3.5 py-2.5 text-sm shadow-soft focus:outline-none focus:ring-2 focus:ring-primary/40 " +
                  (errors.confirm ? "border-critical" : "border-input")
                }
              />
              {errors.confirm && <span className="mt-1 block text-xs text-critical">{errors.confirm}</span>}
            </label>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground shadow-soft transition hover:opacity-90 disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Update password <ArrowRight className="h-4 w-4" /></>}
            </button>
          </form>
        )}

        <p className="mt-6 text-center text-sm text-muted-foreground">
          Remembered it?{" "}
          <Link to="/auth" search={{ mode: "signin" }} className="font-semibold text-primary hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
