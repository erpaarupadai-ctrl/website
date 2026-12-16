import React, { useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import {
  BarChart3,
  Bell,
  Camera,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  CreditCard,
  FileCheck2,
  FileSpreadsheet,
  Languages,
  LayoutDashboard,
  LogOut,
  MoreHorizontal,
  QrCode,
  Route as RouteIcon,
  Search,
  Scissors,
  Settings,
  ShieldAlert,
  Store,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { type AppRouteKey, useAuth } from "@/lib/auth";
import { useI18n, type TranslationKey } from "@/lib/i18n";
import { useErpStore } from "@/lib/store/erp-store";
import { formatDateTimeIST } from "@/lib/format";
import { cn } from "@/lib/utils";

interface NavItem {
  key: AppRouteKey;
  to: string;
  labelKey: TranslationKey;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { key: "dashboard", to: "/dashboard", labelKey: "nav.dashboard", icon: LayoutDashboard },
  { key: "purchase_orders", to: "/purchase-orders", labelKey: "nav.purchase_orders", icon: FileSpreadsheet },
  { key: "stitching", to: "/stitching", labelKey: "nav.stitching", icon: Scissors },
  { key: "receive", to: "/receive", labelKey: "nav.receive", icon: Camera },
  { key: "bills", to: "/bills", labelKey: "nav.bills", icon: FileCheck2 },
  { key: "fabric_tracker", to: "/fabric-tracker", labelKey: "nav.fabric_tracker", icon: RouteIcon },
  { key: "qc", to: "/qc", labelKey: "nav.qc", icon: ClipboardCheck },
  { key: "payments", to: "/payments", labelKey: "nav.payments", icon: CreditCard },
  { key: "vendors", to: "/vendors", labelKey: "nav.vendors", icon: Store },
  { key: "reports", to: "/reports", labelKey: "nav.reports", icon: BarChart3 },
  { key: "admin", to: "/admin", labelKey: "nav.admin", icon: Settings },
];

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#FF8A3D] to-[#E65100] text-white shadow-[0_8px_20px_-4px_rgba(230,81,0,0.65)]">
        <span className="text-lg font-bold tracking-tight">AE</span>
      </div>
      {!compact && (
        <div className="min-w-0">
          <div className="truncate text-base font-medium tracking-tight text-white">
            Aarupadai Export
          </div>
          <div className="truncate text-[11px] uppercase tracking-widest text-[#FF8A3D]">
            Karur • Textile ERP
          </div>
        </div>
      )}
    </div>
  );
}

export function AppShell({
  pageTitle,
  children,
}: {
  pageTitle?: string;
  children: React.ReactNode;
}) {
  const { user, roles, canAccessRoute, signOut } = useAuth();
  const { state, markNotificationRead, markAllNotificationsRead, offlineQueue } = useErpStore();
  const { lang, toggleLang, t } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();

  const [collapsed, setCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  const visibleNav = useMemo(
    () => NAV_ITEMS.filter((item) => canAccessRoute(item.key)),
    [canAccessRoute],
  );

  // Mobile/iPad 4 primary tabs
  const mobilePrimary = useMemo(() => {
    const preferredOrder: AppRouteKey[] =
      roles.includes("store") && !roles.includes("owner")
        ? ["receive", "purchase_orders", "bills", "fabric_tracker"]
        : roles.includes("qc") && !roles.includes("owner")
          ? ["qc", "bills", "fabric_tracker", "dashboard"]
          : ["dashboard", "receive", "purchase_orders", "payments"];
    const picked = preferredOrder
      .map((k) => visibleNav.find((n) => n.key === k))
      .filter((x): x is NavItem => Boolean(x));
    for (const item of visibleNav) {
      if (picked.length >= 4) break;
      if (!picked.some((p) => p.key === item.key)) picked.push(item);
    }
    return picked.slice(0, 4);
  }, [visibleNav, roles]);

  const relevantNotifications = useMemo(() => {
    return state.notifications.filter((n) => {
      if (n.user_id === user?.id) return true;
      if (n.user_id === "all_owners" && roles.includes("owner")) return true;
      if (n.user_id === "all_admins" && (roles.includes("admin") || roles.includes("owner")))
        return true;
      if (n.user_id === "all_qc" && (roles.includes("qc") || roles.includes("owner"))) return true;
      if (n.user_id === "all_accounts" && (roles.includes("accounts") || roles.includes("owner")))
        return true;
      return false;
    });
  }, [state.notifications, user?.id, roles]);

  const unreadCount = relevantNotifications.filter((n) => !n.read_at).length;

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{ label: string; sub: string; to: string }> = [];
    for (const po of state.purchaseOrders) {
      if (po.po_number.toLowerCase().includes(q)) {
        results.push({ label: po.po_number, sub: `PO • ${po.status}`, to: `/purchase-orders/${po.id}` });
      }
    }
    for (const b of state.bills) {
      if (
        (b.invoice_number ?? "").toLowerCase().includes(q) ||
        (b.verification_code ?? "").toLowerCase().includes(q) ||
        b.supplier_name_raw.toLowerCase().includes(q)
      ) {
        results.push({
          label: b.invoice_number ?? b.verification_code ?? b.id,
          sub: `Bill • ${b.supplier_name_raw}`,
          to: `/bills/${b.id}`,
        });
      }
    }
    for (const lot of state.fabricLots) {
      if (lot.lot_number.toLowerCase().includes(q)) {
        results.push({
          label: lot.lot_number,
          sub: `Lot • ${lot.current_stage}`,
          to: `/fabric-tracker?lot=${lot.id}`,
        });
      }
    }
    return results.slice(0, 7);
  }, [searchQuery, state.purchaseOrders, state.bills, state.fabricLots]);

  const resolvedTitle =
    pageTitle ??
    (() => {
      const matched = visibleNav.find((n) => location.pathname.startsWith(n.to));
      return matched ? t(matched.labelKey) : t("app.name");
    })();

  return (
    <div className="app-backdrop min-h-screen text-white flex">
      {/* Desktop Glass Sidebar */}
      <aside
        className={cn(
          "no-print hidden lg:flex flex-col sticky top-0 h-screen p-3 transition-all duration-200 z-30",
          collapsed ? "w-[88px]" : "w-[264px]",
        )}
      >
        <div className="glass flex h-full flex-col justify-between p-3 overflow-hidden">
          <div className="space-y-4">
            <div className="flex items-center justify-between px-1 pt-1">
              <Link to="/dashboard" className="min-w-0">
                <BrandMark compact={collapsed} />
              </Link>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0"
                onClick={() => setCollapsed((c) => !c)}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              >
                {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
              </Button>
            </div>

            <nav className="space-y-1 overflow-y-auto max-h-[calc(100vh-220px)] pr-0.5">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                const active =
                  location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
                return (
                  <Link
                    key={item.key}
                    to={item.to}
                    className={cn(
                      "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150",
                      active
                        ? item.key === "stitching"
                          ? "bg-[#4169E1] text-white shadow-[0_6px_20px_-4px_rgba(65,105,225,0.55)]"
                          : "bg-[#E65100] text-white shadow-[0_6px_20px_-4px_rgba(230,81,0,0.65)]"
                        : "text-white/75 hover:bg-white/[0.08] hover:text-white",
                      collapsed && "justify-center px-0",
                    )}
                    title={collapsed ? t(item.labelKey) : undefined}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!collapsed && <span className="truncate">{t(item.labelKey)}</span>}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="space-y-2 border-t border-white/10 pt-3">
            {!collapsed && (
              <Link
                to="/scan"
                className="flex items-center gap-2.5 rounded-xl border border-white/12 bg-white/[0.04] px-3 py-2 text-xs text-white/80 hover:bg-white/[0.09]"
              >
                <QrCode className="h-4 w-4 text-[#FF8A3D]" />
                <span>{t("nav.scan")}</span>
              </Link>
            )}
            <div
              className={cn(
                "flex items-center gap-2.5 rounded-xl bg-white/[0.05] p-2",
                collapsed && "justify-center",
              )}
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E65100]/25 border border-[#FF8A3D]/40 text-xs font-semibold text-[#FF8A3D]">
                {(user?.full_name ?? "AE")
                  .split(" ")
                  .map((p) => p[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()}
              </div>
              {!collapsed && (
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-medium text-white">{user?.full_name}</div>
                  <div className="truncate text-[11px] uppercase tracking-wider text-[#FF8A3D]">
                    {roles.join(", ") || "Pending"}
                  </div>
                </div>
              )}
              {!collapsed && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 shrink-0"
                  onClick={() => {
                    void signOut();
                    void navigate({ to: "/login" });
                  }}
                  aria-label={t("common.logout")}
                  title={t("common.logout")}
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-20 px-3 pt-3 sm:px-6">
          <div className="glass flex items-center justify-between gap-3 px-4 py-2.5">
            <div className="flex items-center gap-3 min-w-0">
              <div className="lg:hidden">
                <BrandMark compact />
              </div>
              <h2 className="truncate text-base sm:text-lg font-medium text-white">
                {resolvedTitle}
              </h2>
              {offlineQueue.length > 0 && (
                <Badge variant="warning" className="hidden sm:inline-flex">
                  {offlineQueue.length} offline queued
                </Badge>
              )}
            </div>

            {/* Global Search */}
            <div className="relative hidden md:block w-72 lg:w-96">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-white/50" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t("common.search")}
                className="h-9 pl-9 bg-white/[0.04]"
              />
              {searchResults.length > 0 && (
                <div className="glass-strong absolute left-0 right-0 mt-2 p-2 space-y-1 z-50">
                  {searchResults.map((res, idx) => (
                    <button
                      key={`${res.to}-${idx}`}
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        void navigate({ to: res.to });
                      }}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs hover:bg-white/[0.08] cursor-pointer"
                    >
                      <span className="font-medium text-white">{res.label}</span>
                      <span className="text-white/60">{res.sub}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={toggleLang}
                className="h-9 px-2.5 text-xs"
                title="Switch English / தமிழ்"
              >
                <Languages className="h-4 w-4 text-[#FF8A3D]" />
                <span>{lang === "en" ? "EN" : "தமிழ்"}</span>
              </Button>

              {/* Notification Bell */}
              <div className="relative">
                <Button
                  variant="outline"
                  size="icon"
                  className="h-9 w-9 relative"
                  onClick={() => setNotifOpen((o) => !o)}
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E65100] px-1 text-[10px] font-bold text-white">
                      {unreadCount}
                    </span>
                  )}
                </Button>

                {notifOpen && (
                  <div className="glass-strong fixed right-3 top-16 sm:absolute sm:right-0 sm:top-11 w-[calc(100vw-1.5rem)] sm:w-96 p-3 z-50">
                    <div className="flex items-center justify-between pb-2 border-b border-white/10">
                      <span className="text-sm font-medium">Notifications</span>
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-xs"
                          onClick={markAllNotificationsRead}
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          Mark read
                        </Button>
                        <Link
                          to="/notifications"
                          onClick={() => setNotifOpen(false)}
                          className="text-xs text-[#FF8A3D] hover:underline px-2"
                        >
                          View all
                        </Link>
                      </div>
                    </div>
                    <div className="mt-2 max-h-72 overflow-y-auto space-y-1.5">
                      {relevantNotifications.length === 0 ? (
                        <p className="py-6 text-center text-xs text-white/60">
                          All caught up — no alerts.
                        </p>
                      ) : (
                        relevantNotifications.slice(0, 6).map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              markNotificationRead(n.id);
                              setNotifOpen(false);
                              void navigate({ to: n.link });
                            }}
                            className={cn(
                              "w-full rounded-xl p-2.5 text-left transition-colors cursor-pointer",
                              n.read_at
                                ? "bg-white/[0.02] text-white/70 hover:bg-white/[0.06]"
                                : "bg-[#E65100]/15 border border-[#FF8A3D]/30 text-white hover:bg-[#E65100]/22",
                            )}
                          >
                            <div className="text-xs font-medium">{n.title}</div>
                            <div className="mt-0.5 text-[11px] text-white/65 line-clamp-2">
                              {n.body}
                            </div>
                            <div className="mt-1 text-[10px] text-white/45">
                              {formatDateTimeIST(n.created_at)}
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden h-9 w-9"
                onClick={() => {
                  void signOut();
                  void navigate({ to: "/login" });
                }}
                aria-label={t("common.logout")}
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </header>

        {/* Main Workspace */}
        <main className="animate-page-in flex-1 px-3 py-4 pb-24 sm:px-6 sm:py-6 lg:pb-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile / iPad Bottom Tab Bar */}
      <nav className="no-print fixed bottom-0 inset-x-0 z-30 lg:hidden px-2 pb-2">
        <div className="glass-strong grid grid-cols-5 items-center px-1 py-1.5">
          {mobilePrimary.map((item) => {
            const Icon = item.icon;
            const active =
              location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
            return (
              <Link
                key={item.key}
                to={item.to}
                className={cn(
                  "flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] font-medium transition-colors",
                  active ? (item.key === "stitching" ? "bg-[#4169E1] text-white" : "bg-[#E65100] text-white") : "text-white/70 hover:text-white",
                )}
              >
                <Icon className="h-5 w-5" />
                <span className="truncate max-w-full">{t(item.labelKey)}</span>
              </Link>
            );
          })}

          <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
            <SheetTrigger asChild>
              <button
                type="button"
                className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-[11px] font-medium text-white/75 hover:text-white cursor-pointer"
              >
                <MoreHorizontal className="h-5 w-5" />
                <span>{t("nav.more")}</span>
              </button>
            </SheetTrigger>
            <SheetContent side="bottom" className="max-h-[80vh]">
              <SheetHeader>
                <SheetTitle>{t("app.name")}</SheetTitle>
              </SheetHeader>
              <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2">
                {visibleNav.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.key}
                      to={item.to}
                      onClick={() => setMoreOpen(false)}
                      className="glass flex min-h-[52px] items-center gap-3 px-3 py-2 text-sm text-white hover:bg-white/[0.1]"
                    >
                      <Icon className="h-4 w-4 text-[#FF8A3D]" />
                      <span className="truncate">{t(item.labelKey)}</span>
                    </Link>
                  );
                })}
                <Link
                  to="/scan"
                  onClick={() => setMoreOpen(false)}
                  className="glass flex min-h-[52px] items-center gap-3 px-3 py-2 text-sm text-white"
                >
                  <QrCode className="h-4 w-4 text-[#FF8A3D]" />
                  <span>{t("nav.scan")}</span>
                </Link>
                <Link
                  to="/notifications"
                  onClick={() => setMoreOpen(false)}
                  className="glass flex min-h-[52px] items-center gap-3 px-3 py-2 text-sm text-white"
                >
                  <ShieldAlert className="h-4 w-4 text-[#FF8A3D]" />
                  <span>Notifications ({unreadCount})</span>
                </Link>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </nav>
    </div>
  );
}
