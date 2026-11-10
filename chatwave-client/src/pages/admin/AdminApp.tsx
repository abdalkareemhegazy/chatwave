import type { ReactNode } from "react";
import { Link, Navigate, NavLink, Outlet, Route, Routes } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, History, KeyRound, LayoutDashboard, Server, Users, type LucideIcon } from "lucide-react";
import { useSession } from "../../hooks/useSession";
import { signInIdentifier } from "../../lib/account";
import { cn } from "../../lib/utils";
import { useAuthStore } from "../../stores/authStore";
import type { Permission } from "../../types/user";
import { Avatar } from "../../components/ui/Avatar";
import { LanguageToggle } from "../../components/ui/LanguageToggle";
import { Logo, LogoMark } from "../../components/ui/Logo";
import { ThemeToggle } from "../../components/ui/ThemeToggle";
import ActivityPage from "./ActivityPage";
import OverviewPage from "./OverviewPage";
import PeoplePage from "./PeoplePage";
import PersonPage from "./PersonPage";
import RolesPage from "./RolesPage";
import SystemPage from "./SystemPage";

type SectionId = "overview" | "people" | "roles" | "activity" | "system";

/** Each area of the dashboard needs its own permission (the API checks the same ones). */
const sections: { id: SectionId; to: string; icon: LucideIcon; permission: Permission; end?: boolean }[] = [
  { id: "overview", to: "/admin", icon: LayoutDashboard, permission: "admin.overview", end: true },
  { id: "people", to: "/admin/people", icon: Users, permission: "admin.people" },
  { id: "roles", to: "/admin/roles", icon: KeyRound, permission: "admin.roles" },
  { id: "activity", to: "/admin/activity", icon: History, permission: "admin.activity" },
  { id: "system", to: "/admin/system", icon: Server, permission: "admin.system" },
];

function useAllowedSections() {
  const permissions = useAuthStore((s) => s.user?.permissions);
  return sections.filter((section) => permissions?.includes(section.permission));
}

/** Shows a page only to people whose role allows it; others go to the first page they can see. */
function Allowed({ permission, children }: { permission: Permission; children: ReactNode }) {
  const allowed = useAllowedSections();
  if (allowed.some((section) => section.permission === permission)) return <>{children}</>;
  return <Navigate to={allowed[0]?.to ?? "/chat"} replace />;
}

/** The admin dashboard (App.tsx lets in roles with at least one admin permission). */
export default function AdminApp() {
  return (
    <Routes>
      <Route element={<AdminLayout />}>
        <Route index element={<Allowed permission="admin.overview"><OverviewPage /></Allowed>} />
        <Route path="people" element={<Allowed permission="admin.people"><PeoplePage /></Allowed>} />
        <Route path="people/:id" element={<Allowed permission="admin.people"><PersonPage /></Allowed>} />
        <Route path="roles" element={<Allowed permission="admin.roles"><RolesPage /></Allowed>} />
        <Route path="activity" element={<Allowed permission="admin.activity"><ActivityPage /></Allowed>} />
        <Route path="system" element={<Allowed permission="admin.system"><SystemPage /></Allowed>} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>
    </Routes>
  );
}

function AdminLayout() {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const allowed = useAllowedSections();
  // Keeps the role fresh: someone who loses admin access is sent back to the chat.
  useSession();

  return (
    <div className="min-h-dvh lg:flex lg:gap-3 lg:p-3">
      {/* Wide screens: a floating glass sidebar. */}
      <aside className="panel sticky top-3 hidden h-[calc(100dvh-1.5rem)] w-[17rem] shrink-0 flex-col rounded-panel lg:flex">
        <div className="flex h-[4.5rem] items-center gap-2.5 px-5">
          <Logo />
          <AdminPill />
        </div>
        <nav aria-label={t("admin.nav.label")} className="flex-1 space-y-1 px-3 pt-2">
          {allowed.map(({ id, to, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold outline-none transition-[background-color,color,box-shadow] duration-200 focus-visible:ring-2 focus-visible:ring-ring",
                  isActive ? "bg-action text-white shadow-glow" : "text-fg-muted hover:bg-fg/6 hover:text-fg",
                )
              }
            >
              <Icon className="size-[1.125rem]" aria-hidden="true" />
              {t(`admin.nav.${id}`)}
            </NavLink>
          ))}
        </nav>
        <div className="space-y-2 p-3">
          <Link
            to="/chat"
            className="flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold text-fg-muted outline-none transition-colors hover:bg-fg/6 hover:text-fg focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="size-[1.125rem] rtl:rotate-180" aria-hidden="true" />
            {t("admin.nav.backToChats")}
          </Link>
          <div className="flex items-center gap-2">
            <LanguageToggle className="flex-1 justify-center" />
            <ThemeToggle />
          </div>
          <div className="flex items-center gap-3 rounded-2xl bg-fg/4 px-3 py-2.5">
            <Avatar name={user?.name} src={user?.avatar} />
            <div className="min-w-0">
              <p dir="auto" className="truncate text-sm font-bold text-fg">
                {user?.name}
              </p>
              <p className="truncate text-xs text-fg-subtle">
                <span dir="ltr">{signInIdentifier(user)}</span>
              </p>
            </div>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* Phones and tablets: a top bar with tabs. */}
        <header className="sticky top-0 z-20 border-b border-line/70 bg-surface/80 backdrop-blur-xl backdrop-saturate-150 lg:hidden">
          <div className="flex h-14 items-center justify-between gap-3 px-4">
            <div className="flex items-center gap-2.5">
              <LogoMark className="sm:hidden" />
              <Logo className="hidden sm:inline-flex" />
              <AdminPill />
            </div>
            <div className="flex items-center gap-1">
              <LanguageToggle compact className="h-9 gap-1.5 bg-transparent px-2.5 shadow-none ring-0 backdrop-blur-none hover:bg-fg/6" />
              <ThemeToggle className="size-9 hover:bg-fg/6" />
              <Link
                to="/chat"
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm font-semibold text-fg-muted outline-none hover:bg-fg/6 hover:text-fg focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ArrowLeft className="size-4 rtl:rotate-180" aria-hidden="true" />
                {t("admin.nav.chats")}
              </Link>
            </div>
          </div>
          <nav aria-label={t("admin.nav.label")} className="scrollbar-thin flex gap-1 overflow-x-auto px-3 pb-2.5">
            {allowed.map(({ id, to, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    "inline-flex shrink-0 items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isActive ? "bg-action text-white shadow-glow" : "text-fg-muted hover:bg-fg/6",
                  )
                }
              >
                <Icon className="size-4" aria-hidden="true" />
                {t(`admin.nav.${id}`)}
              </NavLink>
            ))}
          </nav>
        </header>

        <main className="mx-auto w-full max-w-[1240px] animate-fade-in px-4 py-6 sm:px-6 lg:px-7 lg:py-7">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function AdminPill() {
  const { t } = useTranslation();
  return (
    <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[0.625rem] font-bold tracking-wider text-primary-soft-fg uppercase ring-1 ring-primary/20">
      {t("admin.badge")}
    </span>
  );
}
