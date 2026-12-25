import { useMutation, useQueryClient } from "@tanstack/react-query";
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
import { segmentedItem } from "../ui/segmentedStyles";
import { PanelSection } from "./InfoPanel";

/** In a chat's info: how long new messages stay. */
export function DisappearingMessages({ conversation }: { conversation: Conversation }) {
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
    <PanelSection title={t("disappearing.title")}>
      <div role="radiogroup" aria-label={t("disappearing.title")} className="mt-2.5 flex flex-wrap gap-1.5">
        {[null, ...STAY_OPTIONS].map((seconds) => (
          <button
            key={seconds}
            type="button"
            role="radio"
            aria-checked={current === seconds}
            disabled={!canChange || change.isPending}
            onClick={() => seconds !== current && change.mutate(seconds)}
            className={cn(segmentedItem(current === seconds), !canChange && current !== seconds && "opacity-50")}
          >
            {seconds === null ? t("disappearing.off") : describeStay(seconds, t)}
          </button>
        ))}
      </div>
      <p className="mt-2.5 text-[0.8125rem] leading-relaxed text-fg-subtle">{t(!allowed ? "disappearing.notAllowed" : canChange ? "disappearing.hint" : "disappearing.adminsOnly")}</p>
    </PanelSection>
  );
}
