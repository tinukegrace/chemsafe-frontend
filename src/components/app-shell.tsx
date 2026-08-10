import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Bell,
  Boxes,
  CalendarClock,
  Check,
  ClipboardList,
  FileScan,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  PackageX,
  QrCode,
  Search,
  Settings,
  ShieldAlert,
  Siren,
  FileText,
  UserCog,
  Users,
  Moon,
  Sun,
  PlusCircle,
} from "lucide-react";
import { type ReactNode } from "react";
import { toast } from "sonner";

import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { logout } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
import {
  type Notification,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/notifications-api";
import { cn } from "@/lib/utils";

type NavItem = { title: string; url: string; icon: typeof Boxes; adminOnly?: boolean };

const primary: NavItem[] = [
  { title: "Dashboard", url: "/dashboard", icon: LayoutDashboard },
  { title: "Inventory", url: "/inventory", icon: Boxes },
  { title: "Register chemical", url: "/register", icon: PlusCircle },
];

const capture: NavItem[] = [
  { title: "OCR upload", url: "/ocr", icon: FileScan },
  { title: "Barcode scan", url: "/scan", icon: QrCode },
];

const monitoring: NavItem[] = [
  { title: "Hazards", url: "/hazards", icon: ShieldAlert },
  { title: "Alerts", url: "/alerts", icon: Siren },
  { title: "Reports", url: "/reports", icon: FileText },
  { title: "Audit log", url: "/audit", icon: ClipboardList },
];

const admin: NavItem[] = [
  { title: "Users", url: "/users", icon: Users, adminOnly: true },
  { title: "Settings", url: "/settings", icon: Settings },
];

export function AppShell({
  children,
  user,
  fullName,
  role,
}: {
  children: ReactNode;
  user: { id: string; email?: string | null };
  fullName: string;
  role: "administrator" | "lab_staff";
}) {
  return (
    <SidebarProvider defaultOpen>
      <div className="flex min-h-screen w-full bg-background">
        <AppSidebar role={role} />
        <div className="flex flex-1 flex-col">
          <TopBar user={user} fullName={fullName} role={role} />
          <main className="flex-1 overflow-x-hidden">{children}</main>
        </div>
      </div>
    </SidebarProvider>
  );
}

function AppSidebar({ role }: { role: "administrator" | "lab_staff" }) {
  const currentPath = useRouterState({ select: (s) => s.location.pathname });
  const { state } = useSidebar();
  const collapsed = state === "collapsed";

  const isActive = (url: string) =>
    currentPath === url || (url !== "/dashboard" && currentPath.startsWith(url));

  const renderGroup = (label: string, items: NavItem[]) => {
    const filtered = items.filter((i) => !i.adminOnly || role === "administrator");
    if (!filtered.length) return null;
    return (
      <SidebarGroup>
        {!collapsed && <SidebarGroupLabel>{label}</SidebarGroupLabel>}
        <SidebarGroupContent>
          <SidebarMenu>
            {filtered.map((item) => (
              <SidebarMenuItem key={item.url}>
                <SidebarMenuButton asChild isActive={isActive(item.url)} tooltip={item.title}>
                  <Link to={item.url} className="flex items-center gap-2">
                    <item.icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.title}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    );
  };

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border">
      <SidebarHeader>
        <Link to="/dashboard" className="flex items-center gap-2 px-2 py-1.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-teal text-primary-foreground shadow-soft">
            <FlaskConical className="h-4 w-4" />
          </div>
          {!collapsed && (
            <div className="flex flex-col leading-tight">
              <span className="font-display text-sm font-bold">ChemSafe</span>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                Lab platform
              </span>
            </div>
          )}
        </Link>
      </SidebarHeader>

      <SidebarContent>
        {renderGroup("Workspace", primary)}
        {renderGroup("Capture", capture)}
        {renderGroup("Monitoring", monitoring)}
        {renderGroup("Administration", admin)}
      </SidebarContent>

      <SidebarFooter>
        {!collapsed && (
          <div className="rounded-lg border border-sidebar-border bg-sidebar-accent/40 p-3 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-foreground">
              <ShieldAlert className="h-3.5 w-3.5 text-primary" />
              Safety first
            </div>
            <p className="mt-1 text-muted-foreground">
              Always consult the SDS before handling any reagent.
            </p>
          </div>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}

function iconForKind(kind: Notification["kind"]) {
  if (kind === "expired" || kind === "near_expiry") return CalendarClock;
  if (kind === "low_stock") return PackageX;
  return AlertTriangle; // hazard, incompatibility
}

function timeAgo(iso: string) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

function NotificationBell() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { data } = useQuery({
    queryKey: ["notifications"],
    queryFn: listNotifications,
    // Polling keeps the bell reasonably fresh without websockets or a
    // background job runner — acceptable cadence for a lab inventory app,
    // and avoids introducing Celery/Redis/etc. just for this.
    refetchInterval: 30_000,
  });

  const notifications = data ?? [];
  const unread = notifications.filter((n) => !n.read).length;

  const handleOpenNotification = async (n: Notification) => {
    if (!n.read) {
      try {
        await markNotificationRead(n.id);
        qc.invalidateQueries({ queryKey: ["notifications"] });
      } catch {
        /* non-critical — still navigate even if marking read failed */
      }
    }
    if (n.chemical_id) {
      navigate({ to: "/inventory/$id", params: { id: n.chemical_id } }).catch(() => {});
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllNotificationsRead();
      qc.invalidateQueries({ queryKey: ["notifications"] });
    } catch (err) {
      toast.error("Could not mark all as read");
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative h-9 w-9 text-muted-foreground">
          <Bell className="h-4 w-4" />
          {unread > 0 && (
            <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-critical px-1 text-[10px] font-semibold text-white">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b border-border px-3 py-2.5">
          <span className="text-sm font-semibold">Notifications</span>
          {unread > 0 && (
            <button
              onClick={handleMarkAllRead}
              className="flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              <Check className="h-3 w-3" /> Mark all read
            </button>
          )}
        </div>
        <div className="max-h-80 overflow-y-auto">
          {notifications.length === 0 ? (
            <div className="px-3 py-8 text-center text-xs text-muted-foreground">
              You're all caught up.
            </div>
          ) : (
            notifications.map((n) => {
              const Icon = iconForKind(n.kind);
              return (
                <button
                  key={n.id}
                  onClick={() => handleOpenNotification(n)}
                  className={cn(
                    "flex w-full items-start gap-2.5 border-b border-border/60 px-3 py-2.5 text-left text-xs last:border-b-0 hover:bg-accent",
                    !n.read && "bg-primary-soft/40",
                  )}
                >
                  <div
                    className={cn(
                      "mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full",
                      !n.read ? "bg-primary-soft text-primary" : "bg-muted text-muted-foreground",
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div
                      className={cn(
                        "truncate font-medium text-foreground",
                        !n.read && "font-semibold",
                      )}
                    >
                      {n.title}
                    </div>
                    <div className="mt-0.5 line-clamp-2 text-muted-foreground">{n.message}</div>
                    <div className="mt-1 text-[10px] uppercase tracking-wide text-muted-foreground/70">
                      {timeAgo(n.created_at)}
                    </div>
                  </div>
                  {!n.read && (
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  )}
                </button>
              );
            })
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function TopBar({
  user,
  fullName,
  role,
}: {
  user: { id: string; email?: string | null };
  fullName: string;
  role: "administrator" | "lab_staff";
}) {
  const navigate = useNavigate();
  const { theme, setTheme } = useTheme();
  const initials = (fullName || user.email || "?")
    .split(" ")
    .map((s) => s[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const signOut = async () => {
    await logout();
    toast.success("Signed out");
    navigate({ to: "/auth", replace: true }).catch(() => {});
  };

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-surface/80 px-3 backdrop-blur-md sm:px-4">
      <SidebarTrigger className="text-muted-foreground" />
      <div className="relative hidden max-w-md flex-1 md:block">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search chemicals, CAS numbers, alerts…"
          className="h-9 border-border bg-background pl-9 text-sm"
        />
      </div>
      <div className="ml-auto flex items-center gap-1.5">
        <Button
          variant="ghost"
          size="icon"
          className="h-9 w-9 text-muted-foreground"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          aria-label="Toggle theme"
        >
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>
        <NotificationBell />
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="ml-1 flex items-center gap-2 rounded-lg border border-border bg-background px-1.5 py-1 pr-2.5 text-left hover:bg-accent">
              <Avatar className="h-7 w-7">
                <AvatarFallback className="bg-primary text-xs font-semibold text-primary-foreground">
                  {initials || "U"}
                </AvatarFallback>
              </Avatar>
              <div className="hidden text-xs leading-tight sm:block">
                <div className="font-semibold text-foreground">{fullName || "Account"}</div>
                <div className="text-[10px] uppercase tracking-wider text-muted-foreground">
                  {role === "administrator" ? "Administrator" : "Lab staff"}
                </div>
              </div>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel className="flex flex-col gap-0.5">
              <span className="text-sm font-semibold">{fullName || "Account"}</span>
              <span className="truncate text-xs text-muted-foreground">{user.email}</span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link to="/settings" className="flex items-center gap-2">
                <UserCog className="h-4 w-4" /> Profile & settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={signOut} className="text-critical focus:text-critical">
              <LogOut className="mr-2 h-4 w-4" /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}

export function RoleBadge({ role }: { role: "administrator" | "lab_staff" }) {
  return (
    <Badge
      variant="outline"
      className={
        role === "administrator"
          ? "border-primary/30 bg-primary-soft text-primary"
          : "border-teal/30 bg-teal-soft text-teal"
      }
    >
      {role === "administrator" ? "Administrator" : "Lab staff"}
    </Badge>
  );
}
