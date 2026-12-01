import { useEffect, useRef, useState } from "react";
import { Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { Activity, Archive, ChevronsLeft, ChevronsRight, Cpu, HardDrive, Info, Layers3, LayoutDashboard, LayoutTemplate, ListChecks, LogOut, Menu, Moon, Network as NetworkIcon, ScrollText, Server, Settings2, ShieldCheck, Sun, Users, X, type LucideIcon } from "lucide-react";
import { ApiError, api, unauthorizedEvent } from "@/api/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ErrorState, LoadingState } from "@/components/feedback/states";
import { useSessionQuery } from "@/features/auth/use-session";
import { useOverviewQuery } from "@/features/overview/use-overview-query";
import { GlobalSearch } from "@/features/search/global-search";
import { useTheme } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { LanguageSwitcher } from "@/i18n/language-switcher";

import { i18nT } from "@/i18n";
const navigation: Array<{ href: string; label: string; icon: LucideIcon; match: (path: string) => boolean; adminOnly?: boolean }> = [
  { href: "/", label: i18nT("common.m-c122e175"), icon: LayoutDashboard, match: (path) => path === "/" },
  { href: "/vms", label: i18nT("common.m-5aeca041"), icon: Server, match: (path) => path.startsWith("/vms") },
  { href: "/storage", label: i18nT("common.m-091ca521"), icon: HardDrive, match: (path) => path.startsWith("/storage") },
  { href: "/networks", label: i18nT("common.m-0cbda6b5"), icon: NetworkIcon, match: (path) => path.startsWith("/networks") },
  { href: "/tasks", label: i18nT("common.m-f692ff9e"), icon: ListChecks, match: (path) => path.startsWith("/tasks") },
  { href: "/images", label: i18nT("common.m-3349c876"), icon: Layers3, match: (path) => path.startsWith("/images") },
  { href: "/templates", label: i18nT("common.m-c0092fd8"), icon: LayoutTemplate, match: (path) => path.startsWith("/templates") },
  { href: "/backups", label: i18nT("common.m-b031a149"), icon: Archive, match: (path) => path.startsWith("/backups") },
  { href: "/host", label: i18nT("common.m-13276aeb"), icon: Cpu, match: (path) => path.startsWith("/host") },
  { href: "/events", label: i18nT("common.m-550e3280"), icon: Activity, match: (path) => path.startsWith("/events") },
  { href: "/audit", label: i18nT("common.m-7666cd43"), icon: ScrollText, match: (path) => path.startsWith("/audit"), adminOnly: true },
  { href: "/dataplane", label: i18nT("common.m-bda757ef"), icon: ShieldCheck, match: (path) => path.startsWith("/dataplane"), adminOnly: true },
  { href: "/users", label: i18nT("common.m-baf84751"), icon: Users, match: (path) => path.startsWith("/users"), adminOnly: true },
  { href: "/settings", label: i18nT("common.m-e976eab5"), icon: Settings2, match: (path) => path.startsWith("/settings"), adminOnly: true },
  { href: "/about", label: i18nT("common.m-bed172ef"), icon: Info, match: (path) => path.startsWith("/about") },
];

const SIDEBAR_COLLAPSED_KEY = "virtmgr-sidebar-collapsed";

export function AppShell() {
  const session = useSessionQuery();
  const overview = useOverviewQuery(Boolean(session.data));
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isDesktop, setIsDesktop] = useState(() => window.matchMedia("(min-width: 1024px)").matches);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "true");
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const sidebarRef = useRef<HTMLElement>(null);
  const { theme, toggleTheme } = useTheme();

  useEffect(() => {
    if (session.isError && session.error instanceof ApiError && session.error.status === 401) {
      void navigate({ to: "/login", replace: true });
    }
  }, [navigate, session.error, session.isError]);

  useEffect(() => {
    function onUnauthorized() {
      queryClient.clear();
      void navigate({ to: "/login", replace: true });
    }
    window.addEventListener(unauthorizedEvent, onUnauthorized);
    return () => window.removeEventListener(unauthorizedEvent, onUnauthorized);
  }, [navigate, queryClient]);

  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const update = () => setIsDesktop(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (!mobileOpen || isDesktop) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setMobileOpen(false);
        window.setTimeout(() => menuButtonRef.current?.focus(), 0);
        return;
      }
      if (event.key !== "Tab" || !sidebarRef.current) return;
      const focusable = Array.from(sidebarRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      )).filter((element) => !element.hasAttribute("hidden"));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !sidebarRef.current.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isDesktop, mobileOpen]);

  function closeMobileNavigation(restoreFocus: boolean) {
    setMobileOpen(false);
    if (restoreFocus) window.setTimeout(() => menuButtonRef.current?.focus(), 0);
  }

  function toggleSidebar() {
    setSidebarCollapsed((current) => {
      const next = !current;
      window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      return next;
    });
  }

  async function logout() {
    try {
      await api.logout();
    } finally {
      queryClient.clear();
      await navigate({ to: "/login", replace: true });
    }
  }

  if (session.isLoading) return <LoadingState label={i18nT("common.m-a938cb05")} className="min-h-screen" />;
  if (session.isError) {
    return (
      <div className="grid min-h-screen place-items-center p-6">
        <ErrorState
          className="w-full max-w-md"
          message={session.error instanceof Error ? session.error.message : i18nT("common.m-a5346657")}
          onRetry={() => void session.refetch()}
        />
      </div>
    );
  }
  if (!session.data) return <LoadingState label={i18nT("common.m-b9758242")} className="min-h-screen" />;

  const hostOnline = !overview.isError;
  const hostName = overview.data?.host.name ?? i18nT("common.m-2572ba8a");
  const user = session.data.user;
  const visibleNavigation = navigation.filter((item) => !item.adminOnly || user.role === "admin");
  const drawerHidden = !isDesktop && !mobileOpen;
  const compactSidebar = isDesktop && sidebarCollapsed;

  return (
    <div className="min-h-screen w-full bg-background">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[60] focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-ring"
        onClick={(event) => {
          event.preventDefault();
          const main = document.getElementById("main-content");
          main?.focus();
          main?.scrollIntoView();
        }}
      >{i18nT("common.m-d42c35cd")}</a>
      <header data-testid="app-header" className="fixed inset-x-0 top-0 z-40 flex h-14 w-full items-center border-b bg-card/95 px-4 backdrop-blur md:px-5">
        <Button ref={menuButtonRef} variant="ghost" size="icon" className="mr-2 lg:hidden" onClick={() => setMobileOpen(true)} aria-label={i18nT("common.m-99aaea15")} aria-expanded={mobileOpen} aria-controls="app-navigation">
          <Menu className="h-5 w-5" />
        </Button>
        <Link to="/" className="flex shrink-0 items-center gap-2.5">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-primary text-sm font-bold text-primary-foreground shadow-sm">V</div>
          <div className="hidden sm:block">
            <p className="text-sm font-semibold leading-4">VirtMgr Console</p>
            <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">Libvirt Operations</p>
          </div>
        </Link>
        <Button
          variant="ghost"
          size="icon-sm"
          className="ml-2 hidden lg:inline-flex"
          onClick={toggleSidebar}
          aria-label={compactSidebar ? i18nT("common.m-8ab51920") : i18nT("common.m-364ffce5")}
          aria-expanded={!compactSidebar}
          aria-controls="app-navigation"
          title={compactSidebar ? i18nT("common.m-8ab51920") : i18nT("common.m-364ffce5")}
          data-testid="sidebar-toggle"
        >
          {compactSidebar ? <ChevronsRight className="h-4 w-4" /> : <ChevronsLeft className="h-4 w-4" />}
        </Button>
        <div className="mx-5 hidden h-6 w-px bg-border lg:block" />
        <div className="hidden min-w-0 items-center gap-2 text-sm lg:flex">
          <span className={cn("h-2 w-2 rounded-full", hostOnline ? "bg-success" : "bg-destructive")} aria-hidden="true" />
          <span className="max-w-52 truncate font-medium">{hostName}</span>
          <span className="text-muted-foreground">/ {hostOnline ? "libvirt" : i18nT("common.m-cf539eb8")}</span>
        </div>
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <GlobalSearch role={user.role} />
          {session.data.readOnly ? <Badge variant="secondary" className="hidden sm:inline-flex">{i18nT("common.m-a254ce6e")}</Badge> : null}
          <LanguageSwitcher compact />
          <Button variant="ghost" size="icon" onClick={toggleTheme} aria-label={theme === "dark" ? i18nT("common.m-cc1d476e") : i18nT("common.m-6422f491")}>
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
          <Button asChild variant="ghost" size="sm" className={cn("h-8 gap-2 px-1.5 sm:pr-3", pathname === "/account" && "bg-accent text-accent-foreground")}>
            <Link
              to="/account"
              aria-label={`${i18nT("common.m-17877464")}: ${user.username}`}
              aria-current={pathname === "/account" ? "page" : undefined}
              title={i18nT("common.m-17877464")}
              data-testid="account-security-link"
            >
              <span className="grid h-7 w-7 place-items-center rounded-full bg-primary/10 text-xs font-semibold text-primary">{user.username.slice(0, 1).toUpperCase()}</span>
              <span className="hidden max-w-28 truncate text-sm sm:inline">{user.username}</span>
            </Link>
          </Button>
          <Button variant="ghost" size="sm" onClick={() => void logout()} aria-label={i18nT("common.m-094774b4")}>
            <LogOut className="h-4 w-4" /><span className="hidden sm:inline">{i18nT("common.m-094774b4")}</span>
          </Button>
        </div>
      </header>

      <div className={cn("min-h-screen w-full pt-14 transition-[padding-left] duration-200", compactSidebar ? "lg:pl-[4.75rem]" : "lg:pl-60")}>
        <aside
          ref={sidebarRef}
          id="app-navigation"
          aria-label={i18nT("common.m-cf168715")}
          aria-hidden={drawerHidden || undefined}
          inert={drawerHidden || undefined}
          data-testid="app-sidebar"
          data-collapsed={compactSidebar ? "true" : "false"}
          className={cn(
            "fixed inset-y-0 left-0 z-50 flex w-60 flex-col border-r bg-card transition-[width,transform] duration-200 lg:bottom-0 lg:top-14 lg:z-30 lg:h-auto lg:translate-x-0",
            compactSidebar && "lg:w-[4.75rem]",
            mobileOpen ? "translate-x-0" : "-translate-x-full",
          )}
        >
          <div className="flex h-14 shrink-0 items-center justify-between border-b px-4 lg:hidden">
            <span className="font-semibold">{i18nT("common.m-c7ed2495")}</span>
            <Button ref={closeButtonRef} variant="ghost" size="icon" onClick={() => closeMobileNavigation(true)} aria-label={i18nT("common.m-3b25082e")}><X className="h-4 w-4" /></Button>
          </div>
          <nav className="min-h-0 flex-1 space-y-1 overflow-y-auto p-3" aria-label={i18nT("common.m-fb1c7dc7")}>
            <p className={cn("px-3 pb-2 pt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground", compactSidebar && "lg:hidden")}>{i18nT("common.m-5c7444e9")}</p>
            {visibleNavigation.map((item) => {
              const Icon = item.icon;
              const active = item.match(pathname);
              return (
                <Link
                  key={item.href}
                  to={item.href}
                  aria-current={active ? "page" : undefined}
                  aria-label={compactSidebar ? item.label : undefined}
                  title={compactSidebar ? item.label : undefined}
                  onClick={() => closeMobileNavigation(false)}
                  className={cn(
                    "flex h-9 items-center rounded-md text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    compactSidebar ? "lg:justify-center lg:px-0" : "gap-3 px-3",
                    active ? "bg-primary/10 font-medium text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {compactSidebar ? <span className="sr-only">{item.label}</span> : <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </nav>
        </aside>
        {mobileOpen ? <button type="button" tabIndex={-1} aria-label={i18nT("common.m-7e76d670")} className="fixed inset-0 z-40 bg-slate-950/30 lg:hidden" onClick={() => closeMobileNavigation(true)} /> : null}
        <main id="main-content" tabIndex={-1} aria-label={i18nT("common.m-458bb1c1")} className="min-w-0 w-full overflow-x-hidden p-4 outline-none md:p-6">
          <div className="mx-auto min-w-0 max-w-[1600px] animate-fade-in"><Outlet /></div>
        </main>
      </div>
    </div>
  );
}
