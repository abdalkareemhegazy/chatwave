import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Timer } from "lucide-react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { setDisappearing } from "../../api/conversations";
import { upsertConversation } from "../../hooks/useConversations";
import { messageKeys } from "../../hooks/useMessages";
import { getErrorMessage } from "../../lib/errors";
import { describeStay, STAY_OPTIONS } from "../../lib/groupEvents";
import { cn } from "../../lib/utils";
import { selectCan, useAuthStore } from "../../stores/authStore";
import type { Conversation } from "../../types/conversation";

/** In a chat's info: how long new messages stay. */
export function DisappearingCard({ conversation }: { conversation: Conversation }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const allowed = useAuthStore(selectCan("chats.disappear"));
  const canChange = allowed && conversation.can_set_disappearing;
  const change = useMutation({
    mutationFn: (seconds: number | null) => setDisappearing(conversation.id, seconds),
    onSuccess: (updated) => {
      upsertConversation(queryClient, updated);
      void queryClient.refetchQueries({ queryKey: messageKeys.poll(conversation.id), type: "active" });
    },
    onError: (error) => toast.error(getErrorMessage(error, t("chat.actions.failed"))),
  });
  const current = change.isPending ? change.variables : conversation.disappear_after;

  return (
    <section className="card p-5" aria-label={t("disappearing.title")}>
      <h4 className="flex items-center gap-2 text-xs font-bold tracking-wider text-fg-subtle uppercase">
        <Timer className="size-3.5" aria-hidden="true" />
        {t("disappearing.title")}
      </h4>
      <div role="radiogroup" aria-label={t("disappearing.title")} className="mt-3 grid grid-cols-2 gap-1.5">
        {[null, ...STAY_OPTIONS].map((seconds) => (
          <button
            key={seconds}
            type="button"
            role="radio"
            aria-checked={current === seconds}
            disabled={!canChange || change.isPending}
            onClick={() => seconds !== current && change.mutate(seconds)}
            className={cn(
              "rounded-xl px-3 py-2 text-sm font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
              current === seconds ? "bg-primary-soft text-primary-soft-fg ring-1 ring-primary/45" : "bg-fg/5 text-fg-muted enabled:hover:bg-fg/9 enabled:hover:text-fg disabled:opacity-60",
            )}
          >
            {seconds === null ? t("disappearing.off") : describeStay(seconds, t)}
          </button>
        ))}
      </div>
      <p className="mt-3 text-[0.8125rem] leading-relaxed text-fg-muted">{t(!allowed ? "disappearing.notAllowed" : canChange ? "disappearing.hint" : "disappearing.adminsOnly")}</p>
    </section>
  );
}
