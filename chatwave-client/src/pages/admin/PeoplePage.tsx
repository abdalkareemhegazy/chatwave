import { useState, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowDown, ArrowUp, ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";
import { usePeople, useRoles } from "../../hooks/useAdmin";
import { useDebouncedValue } from "../../hooks/useDebouncedValue";
import { useNow } from "../../hooks/useNow";
import { signInIdentifier } from "../../lib/account";
import { roleName } from "../../lib/roles";
import { cn, formatMoment, formatShortDate } from "../../lib/utils";
import type { AdminUser, PeopleQuery } from "../../types/admin";
import { AdminPage } from "../../components/admin/AdminPage";
import { Pager } from "../../components/admin/Pager";
import { PersonRole, PersonStatus } from "../../components/admin/PersonFacts";
import { formatCount } from "../../components/admin/charts/chartUtils";
import { Avatar } from "../../components/ui/Avatar";
import { Button } from "../../components/ui/Button";
import { OneLine } from "../../components/ui/OneLine";
import { SearchInput } from "../../components/ui/SearchInput";
import { segmentedItem, segmentedRoot } from "../../components/ui/segmentedStyles";
import { Skeleton } from "../../components/ui/Skeleton";

const STATUSES = ["all", "active", "online", "suspended"] as const;

/** Everyone with an account: search, filter, sort, and open a person. */
export default function PeoplePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const roles = useRoles();
  const now = useNow(60_000);
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get("q") ?? "");
  const debouncedSearch = useDebouncedValue(search.trim(), 300);

  const query: PeopleQuery = {
    search: debouncedSearch,
    status: (params.get("status") as PeopleQuery["status"]) ?? "all",
    role: params.get("role") ?? "all",
    method: (params.get("method") as PeopleQuery["method"]) ?? "all",
    sort: params.get("sort") ?? "-created_at",
    page: Number(params.get("page") ?? 1),
  };
  const { data, isPending, isError, isPlaceholderData, refetch } = usePeople(query);

  const update = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === "" || value === "all") next.delete(key);
      else next.set(key, value);
    }
    if (!("page" in changes)) next.delete("page");
    setParams(next, { replace: true });
  };

  const filtered = query.status !== "all" || query.role !== "all" || query.method !== "all" || Boolean(debouncedSearch);

  return (
    <AdminPage
      title={t("admin.people.title")}
      description={
        data ? t(filtered ? "admin.people.matching" : "admin.people.count", { count: data.meta.total }) : t("admin.people.description")
      }
    >
      <section className="card">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5 p-3 sm:p-4">
          <div className="w-full sm:w-80">
            <SearchInput
              value={search}
              onChange={(value) => {
                setSearch(value);
                update({ q: value.trim() || null });
              }}
              label={t("admin.people.search")}
            />
          </div>
          {/* One line that scrolls sideways on phones. */}
          <div className="-mx-3 -my-1 flex gap-x-1.5 gap-y-2.5 overflow-x-auto px-3 py-1 [scrollbar-width:none] sm:m-0 sm:flex-wrap sm:gap-x-3 sm:overflow-visible sm:p-0">
            <div role="radiogroup" aria-label={t("admin.people.statusLabel")} className={cn(segmentedRoot, "max-sm:flex-nowrap")}>
              {STATUSES.map((status) => (
                <button
                  key={status}
                  type="button"
                  role="radio"
                  aria-checked={query.status === status}
                  onClick={() => update({ status })}
                  className={segmentedItem(query.status === status)}
                >
                  {t(`admin.people.statuses.${status}`)}
                </button>
              ))}
            </div>
            <div className="flex gap-1.5">
              <Filter label={t("admin.people.roleLabel")} value={query.role!} onChange={(role) => update({ role })}>
                <option value="all">{t("admin.people.anyRole")}</option>
                {roles.data?.roles.map((role) => (
                  <option key={role.id} value={String(role.id)}>
                    {roleName(role)}
                  </option>
                ))}
              </Filter>
              <Filter label={t("admin.people.methodLabel")} value={query.method!} onChange={(method) => update({ method })}>
                <option value="all">{t("admin.people.methods.all")}</option>
                <option value="email">{t("admin.people.methods.email")}</option>
                <option value="phone">{t("admin.people.methods.phone")}</option>
              </Filter>
            </div>
          </div>
        </div>

        <div className={cn("@container border-t border-line transition-opacity", isPlaceholderData && "opacity-60")}>
          {isPending ? (
            <TableSkeleton />
          ) : isError || !data ? (
            <div className="px-6 py-12 text-center">
              <p className="text-[0.9375rem] text-fg-muted">{t("admin.people.loadFailed")}</p>
              <Button variant="secondary" size="sm" className="mt-4" onClick={() => void refetch()}>
                {t("common.retry")}
              </Button>
            </div>
          ) : data.data.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-[0.9375rem] text-fg-muted">{t("admin.people.noMatch")}</p>
              <Button
                variant="secondary"
                size="sm"
                className="mt-4"
                onClick={() => {
                  setSearch("");
                  setParams(new URLSearchParams(), { replace: true });
                }}
              >
                {t("admin.people.clearFilters")}
              </Button>
            </div>
          ) : (
            <table className="w-full table-fixed text-[0.9375rem]">
              <thead className="border-b border-line text-[0.8125rem] text-fg-subtle">
                <tr>
                  <SortHeader label={t("admin.people.columns.person")} column="name" sort={query.sort!} onSort={(sort) => update({ sort })} />
                  <th scope="col" className={cn(cell, columns.role, "w-36 text-start font-medium")}>
                    {t("admin.people.columns.role")}
                  </th>
                  <th scope="col" className={cn(cell, columns.status, "w-32 text-start font-medium")}>
                    {t("admin.people.columns.status")}
                  </th>
                  <SortHeader label={t("admin.people.columns.messages")} column="messages_count" sort={query.sort!} onSort={(sort) => update({ sort })} className={cn(columns.messages, "w-28")} />
                  <SortHeader label={t("admin.people.columns.joined")} column="created_at" sort={query.sort!} onSort={(sort) => update({ sort })} className={cn(columns.joined, "w-32")} />
                  <SortHeader label={t("admin.people.columns.lastActive")} column="last_seen_at" sort={query.sort!} onSort={(sort) => update({ sort })} className={cn(columns.lastActive, "w-48")} />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.data.map((person) => (
                  <Row key={person.id} person={person} now={now} onOpen={() => navigate(`/admin/people/${person.id}`)} />
                ))}
              </tbody>
            </table>
          )}
        </div>

        {data && data.meta.last_page > 1 && (
          <Pager
            page={data.meta.current_page}
            pages={data.meta.last_page}
            previous={t("admin.pagination.previous")}
            next={t("admin.pagination.next")}
            summary={t("admin.pagination.range", {
              from: formatCount(data.meta.from ?? 0),
              to: formatCount(data.meta.to ?? 0),
              total: formatCount(data.meta.total),
            })}
            onChange={(page) => update({ page: String(page) })}
          />
        )}
      </section>
    </AdminPage>
  );
}

const cell = "px-4 py-3 first:ps-5 last:pe-5";

/** Columns come in as the table itself gets wider, so names and addresses always have room. */
const columns = {
  status: "hidden @md:table-cell",
  role: "hidden @xl:table-cell",
  lastActive: "hidden @3xl:table-cell",
  messages: "hidden @4xl:table-cell",
  joined: "hidden @5xl:table-cell",
};

/** A native select dressed like the chips beside it: green once it narrows the list. */
function Filter({ label, value, onChange, children }: { label: string; value: string; onChange: (value: string) => void; children: ReactNode }) {
  return (
    <span className="relative inline-flex">
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          "peer h-8 max-w-52 appearance-none rounded-full ps-3.5 pe-8 text-sm font-medium outline-none transition-colors duration-150 focus-visible:ring-2 focus-visible:ring-ring [&_option]:bg-surface [&_option]:text-fg",
          value === "all" ? "bg-fg/5 text-fg-muted hover:bg-fg/8 hover:text-fg" : "bg-primary-soft text-primary-soft-fg",
        )}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute end-2.5 top-1/2 size-4 -translate-y-1/2 text-fg-subtle" aria-hidden="true" />
    </span>
  );
}

function SortHeader({ label, column, sort, onSort, className }: { label: string; column: string; sort: string; onSort: (sort: string) => void; className?: string }) {
  const active = sort.replace(/^-/, "") === column;
  const descending = sort.startsWith("-");
  // Names read best A→Z first; numbers and dates newest/highest first.
  const next = active ? (descending ? column : `-${column}`) : column === "name" ? column : `-${column}`;

  return (
    <th scope="col" aria-sort={active ? (descending ? "descending" : "ascending") : "none"} className={cn(cell, "text-start font-medium", className)}>
      <button
        type="button"
        onClick={() => onSort(next)}
        className={cn("inline-flex items-center gap-1 rounded-sm outline-none hover:text-fg focus-visible:ring-2 focus-visible:ring-ring", active && "text-fg")}
      >
        {label}
        {active && (descending ? <ArrowDown className="size-3.5" aria-hidden="true" /> : <ArrowUp className="size-3.5" aria-hidden="true" />)}
      </button>
    </th>
  );
}

function Row({ person, now, onOpen }: { person: AdminUser; now: number; onOpen: () => void }) {
  const { t } = useTranslation();

  return (
    <tr onClick={onOpen} className="cursor-pointer transition-colors duration-150 hover:bg-surface-2">
      <td className={cell}>
        <div className="flex items-center gap-3.5">
          <Avatar name={person.name} src={person.avatar} online={person.is_online} />
          <div className="min-w-0 flex-1">
            <Link
              to={`/admin/people/${person.id}`}
              onClick={(event) => event.stopPropagation()}
              className="block rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <OneLine className="leading-snug">{person.name}</OneLine>
            </Link>
            <p className="flex text-[0.8125rem] text-fg-subtle">
              <span dir="ltr" className="truncate">
                {signInIdentifier(person)}
              </span>
              {person.suspended_at && <span className="ms-1 shrink-0 text-danger @md:hidden">· {t("admin.status.suspended")}</span>}
            </p>
          </div>
        </div>
      </td>
      <td className={cn(cell, columns.role)}>
        <PersonRole role={person.role} adminAccess={person.has_admin_access} />
      </td>
      <td className={cn(cell, columns.status)}>
        <PersonStatus user={person} />
      </td>
      <td className={cn(cell, columns.messages, "tabular-nums")}>{formatCount(person.messages_count ?? 0)}</td>
      <td className={cn(cell, columns.joined, "text-fg-muted")}>{formatShortDate(person.created_at)}</td>
      <td className={cn(cell, columns.lastActive, "truncate text-fg-muted")}>
        {person.last_seen_at ? formatMoment(person.last_seen_at, now, "plain") : t("admin.people.never")}
      </td>
    </tr>
  );
}

function TableSkeleton() {
  const { t } = useTranslation();
  return (
    <div className="divide-y divide-line" aria-label={t("admin.people.loading")}>
      {Array.from({ length: 6 }, (_, i) => (
        <div key={i} className="flex items-center gap-3.5 px-5 py-3">
          <Skeleton className="size-10 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-40" />
            <Skeleton className="h-3 w-56" />
          </div>
        </div>
      ))}
    </div>
  );
}
