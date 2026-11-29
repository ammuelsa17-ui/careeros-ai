"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Briefcase,
  ChevronLeft,
  ChevronRight,
  Compass,
  Cpu,
  Home,
  LayoutDashboard,
  LogOut,
  Map,
  Menu,
  MessageSquare,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/status-badge";
import { cn } from "@/lib/utils";
import { logoutAction } from "@/services/db/auth-actions";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  upcoming?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    label: "Overview",
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Career Discovery",
    href: "/dashboard/discovery",
    icon: Compass,
  },
  {
    label: "Skill Assessment",
    href: "/dashboard/assessment",
    icon: Sparkles,
  },
  {
    label: "Skill Gap Analysis",
    href: "/dashboard/gaps",
    icon: BarChart3,
  },
  {
    label: "Career Roadmap",
    href: "/dashboard/roadmap",
    icon: Map,
  },
  {
    label: "Projects",
    href: "/dashboard/project-recommendations",
    icon: Briefcase,
  },
  {
    label: "Progress",
    href: "/dashboard/progress",
    icon: TrendingUp,
  },
  {
    label: "Digital Twin",
    href: "/dashboard/digital-twin",
    icon: Cpu,
  },
  {
    label: "Interview Prep",
    href: "/dashboard/interview",
    icon: MessageSquare,
  },
];

export interface DashboardShellProps {
  title: string;
  subtitle?: string;
  userEmail?: string;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

export function DashboardShell({
  title,
  subtitle,
  userEmail,
  headerAction,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const renderNavLinks = (isCollapsed: boolean) => (
    <nav
      aria-label="Dashboard navigation"
      className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto px-3 py-4"
    >
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = !item.upcoming && pathname === item.href;

        if (item.upcoming) {
          return (
            <div
              key={item.label}
              aria-disabled="true"
              aria-label={`${item.label} (Upcoming)`}
              title={`${item.label} (Upcoming)`}
              className={cn(
                "flex items-center justify-between rounded-lg px-3 py-2.5 text-sm text-warm-sand/55 select-none",
                isCollapsed && "justify-center px-2"
              )}
            >
              <span className="flex items-center gap-3">
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                {!isCollapsed ? (
                  <span>{item.label}</span>
                ) : (
                  <span className="sr-only">{item.label}</span>
                )}
              </span>
              {!isCollapsed && (
                <span className="rounded-full border border-amber-accent/40 bg-amber-accent/15 px-2 py-0.5 text-[10px] font-medium text-amber-accent">
                  Upcoming
                </span>
              )}
            </div>
          );
        }

        return (
          <Link
            key={item.label}
            href={item.href}
            onClick={() => setMobileOpen(false)}
            aria-label={isCollapsed ? item.label : undefined}
            title={isCollapsed ? item.label : undefined}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
              isActive
                ? "bg-emerald-brand text-warm-sand"
                : "text-warm-sand/80 hover:bg-sidebar-accent hover:text-warm-sand",
              isCollapsed && "justify-center px-2"
            )}
          >
            <Icon className="size-4 shrink-0" aria-hidden="true" />
            {!isCollapsed ? (
              <span>{item.label}</span>
            ) : (
              <span className="sr-only">{item.label}</span>
            )}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside
        aria-label="Sidebar"
        className={cn(
          "hidden md:sticky md:top-0 md:flex md:h-screen md:shrink-0 md:flex-col md:overflow-hidden md:border-r md:border-sidebar-border md:bg-sidebar md:text-sidebar-foreground md:transition-[width] md:duration-200",
          collapsed ? "md:w-[72px]" : "md:w-64"
        )}
      >
        <div
          className={cn(
            "flex h-16 shrink-0 items-center border-b border-sidebar-border px-4",
            collapsed ? "justify-center" : "justify-between"
          )}
        >
          <Link
            href="/"
            aria-label={collapsed ? "CareerOS AI Home" : undefined}
            title={collapsed ? "CareerOS AI" : undefined}
            className="flex items-center gap-2.5 font-bold tracking-tight text-warm-sand"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-brand text-warm-sand">
              <Compass className="size-4" aria-hidden="true" />
            </span>
            {!collapsed ? (
              <span className="text-base">CareerOS AI</span>
            ) : (
              <span className="sr-only">CareerOS AI</span>
            )}
          </Link>
        </div>

        {renderNavLinks(collapsed)}

        <div className="shrink-0 border-t border-sidebar-border p-3">
          <div className="flex flex-col gap-2">
            {!collapsed && userEmail && (
              <p
                title={userEmail}
                className="truncate px-3 py-1 text-[11px] text-warm-sand/65"
              >
                {userEmail}
              </p>
            )}

            <Link
              href="/"
              aria-label={collapsed ? "Back to Landing" : undefined}
              title={collapsed ? "Back to Landing" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-warm-sand/75 transition-colors hover:bg-sidebar-accent hover:text-warm-sand",
                collapsed && "justify-center px-2"
              )}
            >
              <Home className="size-4 shrink-0" aria-hidden="true" />
              {!collapsed ? (
                <span>Back to Landing</span>
              ) : (
                <span className="sr-only">Back to Landing</span>
              )}
            </Link>

            <form action={logoutAction}>
              <Button
                type="submit"
                variant="ghost"
                size="sm"
                aria-label={collapsed ? "Sign out" : undefined}
                title={collapsed ? "Sign out" : undefined}
                className={cn(
                  "w-full text-warm-sand/80 hover:bg-sidebar-accent hover:text-warm-sand",
                  collapsed ? "justify-center px-0" : "justify-start gap-3 px-3"
                )}
              >
                <LogOut className="size-4 shrink-0" aria-hidden="true" />
                {!collapsed ? (
                  <span className="text-xs">Sign out</span>
                ) : (
                  <span className="sr-only">Sign out</span>
                )}
              </Button>
            </form>

            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setCollapsed((prev) => !prev)}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className={cn(
                "w-full text-warm-sand/80 hover:bg-sidebar-accent hover:text-warm-sand",
                collapsed ? "justify-center px-0" : "justify-between px-3"
              )}
            >
              {!collapsed && <span className="text-xs">Collapse</span>}
              {collapsed ? (
                <ChevronRight className="size-4" aria-hidden="true" />
              ) : (
                <ChevronLeft className="size-4" aria-hidden="true" />
              )}
            </Button>
          </div>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
        >
          <div
            className="fixed inset-0 bg-teal-deep/45"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col overflow-hidden bg-sidebar text-sidebar-foreground shadow-lg">
            <div className="flex h-16 items-center justify-between border-b border-sidebar-border px-4">
              <Link
                href="/"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-2.5 text-base font-bold tracking-tight text-warm-sand"
              >
                <span className="flex size-8 items-center justify-center rounded-lg bg-emerald-brand text-warm-sand">
                  <Compass className="size-4" aria-hidden="true" />
                </span>
                <span>CareerOS AI</span>
              </Link>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                onClick={() => setMobileOpen(false)}
                aria-label="Close navigation menu"
                className="text-warm-sand hover:bg-sidebar-accent"
              >
                <X className="size-4" aria-hidden="true" />
              </Button>
            </div>

            {renderNavLinks(false)}

            <div className="border-t border-sidebar-border p-3 flex flex-col gap-2">
              {userEmail && (
                <p
                  title={userEmail}
                  className="truncate px-3 py-1 text-[11px] text-warm-sand/65"
                >
                  {userEmail}
                </p>
              )}
              <Link
                href="/"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-xs font-medium text-warm-sand/80 hover:bg-sidebar-accent hover:text-warm-sand"
              >
                <Home className="size-4 shrink-0" aria-hidden="true" />
                <span>Back to Landing</span>
              </Link>
              <form action={logoutAction}>
                <Button
                  type="submit"
                  variant="ghost"
                  size="sm"
                  className="w-full justify-start gap-3 px-3 text-warm-sand/80 hover:bg-sidebar-accent hover:text-warm-sand"
                >
                  <LogOut className="size-4 shrink-0" aria-hidden="true" />
                  <span className="text-xs">Sign out</span>
                </Button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Contextual Header */}
        <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-xs">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                onClick={() => setMobileOpen(true)}
                aria-label="Open navigation menu"
                className="md:hidden border-border bg-card text-teal-deep"
              >
                <Menu className="size-4" aria-hidden="true" />
              </Button>
              <div className="min-w-0">
                <div className="flex items-center gap-2.5">
                  <h1 className="truncate text-lg font-bold tracking-tight text-teal-deep sm:text-xl">
                    {title}
                  </h1>
                  <StatusBadge variant="ready" className="hidden sm:inline-flex">
                    Active Session
                  </StatusBadge>
                </div>
                {subtitle && (
                  <p className="truncate text-xs text-muted-foreground sm:text-sm">
                    {subtitle}
                  </p>
                )}
              </div>
            </div>

            {headerAction && <div className="shrink-0">{headerAction}</div>}
          </div>
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
