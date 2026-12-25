import { useState, type ReactNode } from "react";
import { Link, Navigate, NavLink, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, History, KeyRound, LayoutDashboard, Server, Users, type LucideIcon } from "lucide-react";
import { useSession } from "../../hooks/useSession";
import { useUnread } from "../../hooks/useUnread";
import { cn } from "../../lib/utils";
import { useAuthStore } from "../../stores/authStore";
import type { Permission } from "../../types/user";
import { NavRail } from "../../components/chat/NavRail";
import { StarredDialog } from "../../components/chat/StarredDialog";
import { LanguageToggle } from "../../components/ui/LanguageToggle";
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

/** The rail everyone knows from the chats, the dashboard's sections, and the open page. */
function AdminLayout() {
  const { t } = useTranslation();
  const { pathname } = useLocation();
  const allowed = useAllowedSections();
  const unread = useUnread();
  const [starredOpen, setStarredOpen] = useState(false);
  // Keeps the role fresh: someone who loses admin access is sent back to the chat.
  useSession();

  return (
    <div className="flex h-dvh overflow-hidden bg-surface">
      <NavRail active="admin" unread={unread} onStarred={() => setStarredOpen(true)} className="hidden md:flex" />

      <aside className="hidden w-60 shrink-0 flex-col border-e border-line lg:flex">
        <p className="flex h-16 shrink-0 items-center px-5 text-xl font-bold">{t("admin.nav.label")}</p>
        <nav aria-label={t("admin.nav.label")} className="px-2">
          {allowed.map(({ id, to, icon: Icon, end }) => (
            <NavLink
              key={id}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  "flex h-12 items-center gap-4 rounded-card px-4 text-[0.9375rem] outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                  isActive ? "bg-surface-3/80" : "hover:bg-surface-2",
                )
              }
            >
              <Icon className="size-5 shrink-0 text-fg-muted" aria-hidden="true" />
              {t(`admin.nav.${id}`)}
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Phones have no rail. */}
        <header className="flex h-14 shrink-0 items-center gap-1.5 px-2 md:hidden">
          <Link
            to="/chat"
            aria-label={t("chat.thread.backToChats")}
            className="grid size-10 shrink-0 place-items-center rounded-full text-fg-muted outline-none transition-colors duration-150 hover:bg-fg/6 hover:text-fg focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ArrowLeft className="size-5 rtl:rotate-180" aria-hidden="true" />
          </Link>
          <p className="me-auto text-xl font-bold">{t("admin.nav.label")}</p>
          <LanguageToggle compact className="size-10 justify-center px-0 [&_span]:text-sm [&_svg]:hidden" />
          <ThemeToggle />
        </header>
        {/* The sections as tabs, where there's no room for them beside the page. */}
        <nav aria-label={t("admin.nav.label")} className="flex shrink-0 overflow-x-auto [scrollbar-width:none] border-b border-line px-2 lg:hidden">
          {allowed.map(({ id, to, end }) => (
            <NavLink
              key={id}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  "grid h-12 shrink-0 grow place-items-center border-b-2 px-3 text-sm font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset sm:grow-0 sm:px-5",
                  isActive ? "border-primary text-primary" : "border-transparent text-fg-muted hover:text-fg",
                )
              }
            >
              {t(`admin.nav.${id}`)}
            </NavLink>
          ))}
        </nav>

        {/* Keyed by the page, so each one opens at its top. */}
        <main key={pathname} className="scrollbar-thin min-h-0 flex-1 overflow-y-auto bg-canvas">
          <Outlet />
        </main>
      </div>

      <StarredDialog open={starredOpen} onOpenChange={setStarredOpen} />
    </div>
  );
}
