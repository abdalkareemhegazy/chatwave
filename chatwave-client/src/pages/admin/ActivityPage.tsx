import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useActivity } from "../../hooks/useAdmin";
import { cn } from "../../lib/utils";
import { ActivityList } from "../../components/admin/ActivityList";
import { AdminPage, LoadFailed } from "../../components/admin/AdminPage";
import { Pager } from "../../components/admin/Pager";
import { Button } from "../../components/ui/Button";
import { Skeleton } from "../../components/ui/Skeleton";

/** Every admin action, newest first. Entries can't be edited or removed. */
export default function ActivityPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const page = Number(params.get("page") ?? 1);
  const { data, isPending, isError, isPlaceholderData, refetch } = useActivity(page);
  const goTo = (next: number) => setParams(next > 1 ? { page: String(next) } : {}, { replace: true });

  return (
    <AdminPage title={t("admin.activityPage.title")} description={t("admin.activityPage.description")}>
      {isPending ? (
        <div className="card space-y-5 p-5" aria-label={t("admin.activityPage.loading")}>
          {[70, 55, 80, 62].map((width) => (
            <Skeleton key={width} className="h-4" style={{ width: `${width}%` }} />
          ))}
        </div>
      ) : isError || !data ? (
        <LoadFailed
          message={t("admin.activityPage.loadFailed")}
          onRetry={
            <Button variant="secondary" size="sm" onClick={() => void refetch()}>
              {t("common.retry")}
            </Button>
          }
        />
      ) : (
        <section className={cn("card transition-opacity", isPlaceholderData && "opacity-60")}>
          <div className="p-5">
            <ActivityList entries={data.data} empty={t("admin.activityPage.empty")} />
          </div>
          {data.meta.last_page > 1 && (
            <Pager
              page={page}
              pages={data.meta.last_page}
              previous={t("admin.pagination.newer")}
              next={t("admin.pagination.older")}
              onChange={goTo}
            />
          )}
        </section>
      )}
    </AdminPage>
  );
}
