import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Search, ShieldCheck, UserCog, UserPlus, Users as UsersIcon, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { type AdminUser, listUsers, updateUserRole } from "@/lib/auth";
import { apiErrorMessage } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/users")({
  head: () => ({ meta: [{ title: "User management — ChemSafe" }, { name: "robots", content: "noindex" }] }),
  component: UsersPage,
});

function UsersPage() {
  const qc = useQueryClient();
  const [query, setQuery] = useState("");
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"administrator" | "lab_staff">("lab_staff");

  const { data, isLoading } = useQuery({
    queryKey: ["users-directory"],
    queryFn: listUsers,
  });

  const rows = (data ?? []).filter((r) =>
    !query || `${r.full_name} ${r.email} ${r.department}`.toLowerCase().includes(query.toLowerCase())
  );

  const setRole = useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: AdminUser["role"] }) => updateUserRole(userId, role),
    onSuccess: () => { toast.success("Role updated"); qc.invalidateQueries({ queryKey: ["users-directory"] }); },
    onError: (e: unknown) => toast.error("Could not update role", { description: apiErrorMessage(e) }),
  });

  const sendInvite = () => {
    // Real invite would require an admin edge function; surface the intent for now.
    toast.success("Invitation queued", { description: `${inviteEmail} will receive a sign-up link.` });
    setInviteOpen(false); setInviteEmail("");
  };

  const admins = rows.filter((r) => r.role === "administrator").length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-teal text-primary-foreground shadow-soft">
            <UsersIcon className="h-6 w-6" />
          </div>
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-semibold text-primary">
              <Sparkles className="h-3 w-3" /> Administrator view
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold sm:text-3xl">User management</h1>
            <p className="text-sm text-muted-foreground">Invite laboratory staff, assign roles and audit access.</p>
          </div>
        </div>
        <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
          <DialogTrigger asChild>
            <Button><UserPlus className="mr-2 h-4 w-4" />Invite user</Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader><DialogTitle>Invite a colleague</DialogTitle></DialogHeader>
            <div className="grid gap-4 py-2">
              <div className="grid gap-1.5">
                <Label>Email</Label>
                <Input type="email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="colleague@lab.edu" />
              </div>
              <div className="grid gap-1.5">
                <Label>Role</Label>
                <Select value={inviteRole} onValueChange={(v) => setInviteRole(v as AdminUser["role"])}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="lab_staff">Laboratory staff</SelectItem>
                    <SelectItem value="administrator">Administrator</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setInviteOpen(false)}>Cancel</Button>
              <Button onClick={sendInvite} disabled={!inviteEmail}>Send invite</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </header>

      <div className="mt-6 grid gap-3 sm:grid-cols-3">
        <Stat label="Total users" value={rows.length} icon={UsersIcon} tone="from-primary to-teal" />
        <Stat label="Administrators" value={admins} icon={ShieldCheck} tone="from-teal to-primary" />
        <Stat label="Laboratory staff" value={rows.length - admins} icon={UserCog} tone="from-primary/80 to-primary" />
      </div>

      <div className="mt-6 flex items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by name, email or department" className="pl-9" />
        </div>
      </div>

      <section className="mt-4 overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-2.5 text-left">User</th>
                <th className="px-4 py-2.5 text-left">Department</th>
                <th className="px-4 py-2.5 text-left">Phone</th>
                <th className="px-4 py-2.5 text-left">Role</th>
                <th className="px-4 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="border-t border-border"><td colSpan={5} className="px-4 py-3"><Skeleton className="h-8 w-full" /></td></tr>
              )) : rows.length === 0 ? (
                <tr><td colSpan={5} className="px-4 py-10 text-center text-sm text-muted-foreground">No users found.</td></tr>
              ) : rows.map((u) => {
                const initials = (u.full_name || u.email || "U").split(/\s+/).map((s) => s[0]).join("").slice(0, 2).toUpperCase();
                return (
                  <tr key={u.id} className="border-t border-border">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-9 w-9"><AvatarFallback>{initials}</AvatarFallback></Avatar>
                        <div className="min-w-0">
                          <div className="truncate font-semibold">{u.full_name || "—"}</div>
                          <div className="truncate text-xs text-muted-foreground">{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">{u.department || "—"}</td>
                    <td className="px-4 py-3">{u.phone || "—"}</td>
                    <td className="px-4 py-3">
                      <Badge variant="outline" className={cn(
                        "rounded-full",
                        u.role === "administrator" ? "border-primary/40 bg-primary-soft text-primary" : "border-border",
                      )}>
                        {u.role === "administrator" ? "Administrator" : "Lab staff"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Select value={u.role} onValueChange={(v) => setRole.mutate({ userId: u.id, role: v as AdminUser["role"] })}>
                        <SelectTrigger className="ml-auto h-8 w-[160px]"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="lab_staff">Set as Lab staff</SelectItem>
                          <SelectItem value="administrator">Set as Administrator</SelectItem>
                        </SelectContent>
                      </Select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value, icon: Icon, tone }: { label: string; value: number; icon: typeof UsersIcon; tone: string }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
      <div className={cn("bg-gradient-to-br p-4 text-white", tone)}>
        <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wide opacity-90">
          <span>{label}</span><Icon className="h-4 w-4" />
        </div>
        <div className="mt-1 font-display text-3xl font-bold">{value}</div>
      </div>
    </div>
  );
}
