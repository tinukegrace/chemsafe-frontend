import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import {
  Bell,
  KeyRound,
  Monitor,
  Moon,
  Palette,
  Save,
  Settings as SettingsIcon,
  ShieldCheck,
  Sparkles,
  Sun,
  User2,
} from "lucide-react";
import { toast } from "sonner";

import { changePassword as changePasswordApi, getMe, updateMe } from "@/lib/auth";
import { apiErrorMessage } from "@/lib/api-client";
import {
  type NotificationPreferences,
  getNotificationPreferences,
  updateNotificationPreferences,
} from "@/lib/notifications-api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Slider } from "@/components/ui/slider";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/settings")({
  head: () => ({
    meta: [{ title: "Settings — ChemSafe" }, { name: "robots", content: "noindex" }],
  }),
  component: SettingsPage,
});

const PREFS_KEY = "chemsafe:prefs";
type Prefs = { expiryLeadDays: number; density: "comfortable" | "compact" };
const DEFAULT: Prefs = { expiryLeadDays: 30, density: "comfortable" };

const DEFAULT_NOTIF_PREFS: NotificationPreferences = {
  notify_expiry: true,
  notify_low_stock: true,
  notify_hazard: true,
  email_enabled: false,
};

function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT);
  const [notifPrefs, setNotifPrefs] = useState<NotificationPreferences>(DEFAULT_NOTIF_PREFS);
  const [profile, setProfile] = useState({ full_name: "", department: "", phone: "", email: "" });
  const [saving, setSaving] = useState(false);
  const [pw, setPw] = useState({ next: "", confirm: "" });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) setPrefs({ ...DEFAULT, ...JSON.parse(raw) });
    } catch {
      // localStorage can throw in private/restricted browsing modes — fine to ignore, defaults stand.
    }
    (async () => {
      try {
        const me = await getMe();
        setProfile({
          full_name: me.full_name,
          department: me.department,
          phone: me.phone,
          email: me.email,
        });
      } catch {
        // Route guard already ensures a valid session — a failure here is
        // transient (network blip); the form just stays at its defaults.
      }
      try {
        setNotifPrefs(await getNotificationPreferences());
      } catch {
        // Falls back to DEFAULT_NOTIF_PREFS shown above — the backend
        // auto-creates a real row the first time it's successfully reached.
      }
    })();
  }, []);

  const savePrefs = (next: Partial<Prefs>) => {
    setPrefs((p) => {
      const n = { ...p, ...next };
      try {
        localStorage.setItem(PREFS_KEY, JSON.stringify(n));
      } catch {
        // Same as above — non-critical if it fails.
      }
      return n;
    });
  };

  const saveNotifPref = async (patch: Partial<NotificationPreferences>) => {
    const previous = notifPrefs;
    setNotifPrefs((p) => ({ ...p, ...patch })); // optimistic
    try {
      const updated = await updateNotificationPreferences(patch);
      setNotifPrefs(updated);
    } catch (err) {
      setNotifPrefs(previous); // revert on failure
      toast.error("Could not update notification preference", {
        description: apiErrorMessage(err),
      });
    }
  };

  const saveProfile = async () => {
    setSaving(true);
    try {
      await updateMe({
        full_name: profile.full_name,
        department: profile.department,
        phone: profile.phone,
      });
      toast.success("Profile updated");
    } catch (err) {
      toast.error("Could not save profile", { description: apiErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async () => {
    if (pw.next.length < 8) return toast.error("Password must be at least 8 characters");
    if (pw.next !== pw.confirm) return toast.error("Passwords do not match");
    try {
      await changePasswordApi(pw.next);
      toast.success("Password updated");
      setPw({ next: "", confirm: "" });
    } catch (err) {
      toast.error("Could not update password", { description: apiErrorMessage(err) });
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex items-start gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-teal text-primary-foreground shadow-soft">
          <SettingsIcon className="h-6 w-6" />
        </div>
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-semibold text-primary">
            <Sparkles className="h-3 w-3" /> Workspace preferences
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">Settings</h1>
          <p className="text-sm text-muted-foreground">
            Personalise appearance, notifications and security.
          </p>
        </div>
      </header>

      <Tabs defaultValue="profile" className="mt-8">
        <TabsList className="mb-4">
          <TabsTrigger value="profile">
            <User2 className="mr-2 h-4 w-4" />
            Profile
          </TabsTrigger>
          <TabsTrigger value="appearance">
            <Palette className="mr-2 h-4 w-4" />
            Appearance
          </TabsTrigger>
          <TabsTrigger value="notifications">
            <Bell className="mr-2 h-4 w-4" />
            Notifications
          </TabsTrigger>
          <TabsTrigger value="security">
            <ShieldCheck className="mr-2 h-4 w-4" />
            Security
          </TabsTrigger>
        </TabsList>

        <TabsContent value="profile">
          <Card>
            <CardHead title="Personal details" desc="Shown across the workspace." />
            <div className="grid gap-4 p-6 sm:grid-cols-2">
              <Field label="Full name">
                <Input
                  value={profile.full_name}
                  onChange={(e) => setProfile((p) => ({ ...p, full_name: e.target.value }))}
                />
              </Field>
              <Field label="Email">
                <Input value={profile.email} disabled />
              </Field>
              <Field label="Department">
                <Input
                  value={profile.department}
                  onChange={(e) => setProfile((p) => ({ ...p, department: e.target.value }))}
                />
              </Field>
              <Field label="Phone">
                <Input
                  value={profile.phone}
                  onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))}
                />
              </Field>
            </div>
            <div className="flex justify-end border-t border-border p-4">
              <Button onClick={saveProfile} disabled={saving}>
                <Save className="mr-2 h-4 w-4" />
                {saving ? "Saving…" : "Save changes"}
              </Button>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="appearance">
          <Card>
            <CardHead title="Theme" desc="Pick the interface that suits your bench lighting." />
            <div className="grid gap-3 p-6 sm:grid-cols-3">
              {(
                [
                  { v: "light", label: "Light", icon: Sun },
                  { v: "dark", label: "Dark", icon: Moon },
                  { v: "system", label: "System", icon: Monitor },
                ] as const
              ).map((opt) => {
                const Icon = opt.icon;
                const active = theme === opt.v;
                return (
                  <button
                    key={opt.v}
                    onClick={() => setTheme(opt.v)}
                    className={cn(
                      "flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition",
                      active
                        ? "border-primary bg-primary-soft"
                        : "border-border bg-surface hover:bg-muted/40",
                    )}
                  >
                    <Icon className="h-5 w-5 text-primary" />
                    <div className="font-semibold">{opt.label}</div>
                    <div className="text-xs text-muted-foreground">
                      {opt.v === "system" ? "Follow your device" : `Best in ${opt.v} environments`}
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>
          <Card className="mt-4">
            <CardHead title="Density" desc="Trade breathing room for information density." />
            <div className="grid gap-3 p-6 sm:grid-cols-2">
              {(["comfortable", "compact"] as const).map((d) => (
                <button
                  key={d}
                  onClick={() => savePrefs({ density: d })}
                  className={cn(
                    "rounded-xl border p-4 text-left transition",
                    prefs.density === d
                      ? "border-primary bg-primary-soft"
                      : "border-border bg-surface hover:bg-muted/40",
                  )}
                >
                  <div className="font-semibold capitalize">{d}</div>
                  <div className="text-xs text-muted-foreground">
                    {d === "compact" ? "More rows per screen" : "Roomier default spacing"}
                  </div>
                </button>
              ))}
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="notifications">
          <Card>
            <CardHead title="Alert preferences" desc="Choose which laboratory events reach you." />
            <div className="divide-y divide-border">
              <Toggle
                title="Expiry warnings"
                desc="Notify me when reagents expire or approach expiry."
                checked={notifPrefs.notify_expiry}
                onCheckedChange={(v) => saveNotifPref({ notify_expiry: v })}
              />
              <Toggle
                title="Low stock"
                desc="Alerts when quantity drops to minimum."
                checked={notifPrefs.notify_low_stock}
                onCheckedChange={(v) => saveNotifPref({ notify_low_stock: v })}
              />
              <Toggle
                title="Hazard events"
                desc="Hazard classifications and storage-incompatibility findings."
                checked={notifPrefs.notify_hazard}
                onCheckedChange={(v) => saveNotifPref({ notify_hazard: v })}
              />
              <Toggle
                title="Email notifications"
                desc="Also email me as soon as a new alert is detected."
                checked={notifPrefs.email_enabled}
                onCheckedChange={(v) => saveNotifPref({ email_enabled: v })}
              />
              <div className="grid gap-3 p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-semibold">Expiry lead time</div>
                    <div className="text-xs text-muted-foreground">
                      Warn me this many days before expiry
                    </div>
                  </div>
                  <span className="font-mono text-sm">{prefs.expiryLeadDays} days</span>
                </div>
                <Slider
                  value={[prefs.expiryLeadDays]}
                  min={7}
                  max={90}
                  step={1}
                  onValueChange={(v) => savePrefs({ expiryLeadDays: v[0] })}
                />
                <p className="text-xs text-muted-foreground/70">
                  Display preference only — the system-wide near-expiry window used for alerts is
                  fixed at 30 days.
                </p>
              </div>
            </div>
          </Card>
        </TabsContent>

        <TabsContent value="security">
          <Card>
            <CardHead title="Change password" desc="Use a strong, unique passphrase." />
            <div className="grid gap-4 p-6 sm:grid-cols-2">
              <Field label="New password">
                <Input
                  type="password"
                  value={pw.next}
                  onChange={(e) => setPw((p) => ({ ...p, next: e.target.value }))}
                />
              </Field>
              <Field label="Confirm">
                <Input
                  type="password"
                  value={pw.confirm}
                  onChange={(e) => setPw((p) => ({ ...p, confirm: e.target.value }))}
                />
              </Field>
            </div>
            <div className="flex justify-end border-t border-border p-4">
              <Button onClick={changePassword}>
                <KeyRound className="mr-2 h-4 w-4" />
                Update password
              </Button>
            </div>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Card({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <section
      className={cn(
        "overflow-hidden rounded-2xl border border-border bg-surface shadow-soft",
        className,
      )}
    >
      {children}
    </section>
  );
}
function CardHead({ title, desc }: { title: string; desc: string }) {
  return (
    <header className="border-b border-border px-6 py-4">
      <h2 className="font-display text-base font-semibold">{title}</h2>
      <p className="text-xs text-muted-foreground">{desc}</p>
    </header>
  );
}
function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label className="text-xs uppercase tracking-wide text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}
function Toggle({
  title,
  desc,
  checked,
  onCheckedChange,
}: {
  title: string;
  desc: string;
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 p-5">
      <div>
        <div className="font-semibold">{title}</div>
        <div className="text-xs text-muted-foreground">{desc}</div>
      </div>
      <Switch checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}
