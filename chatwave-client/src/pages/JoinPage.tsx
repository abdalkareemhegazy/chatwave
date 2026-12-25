import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Link2Off } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { getInvite, joinGroup } from "../api/groups";
import { Avatar } from "../components/ui/Avatar";
import { Button } from "../components/ui/Button";
import { buttonStyles } from "../components/ui/buttonStyles";
import { Skeleton } from "../components/ui/Skeleton";
import { upsertConversation } from "../hooks/useConversations";
import { getErrorMessage } from "../lib/errors";

/** Where a group's invite link leads: what the group is, and joining it. */
export default function JoinPage() {
  const { t } = useTranslation();
  const { token = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const invite = useQuery({ queryKey: ["invite", token], queryFn: ({ signal }) => getInvite(token, signal) });
  const join = useMutation({
    mutationFn: () => joinGroup(token),
    onSuccess: (conversation) => {
      upsertConversation(queryClient, conversation);
      navigate(`/chat/${conversation.id}`, { replace: true });
    },
    onError: (error) => toast.error(getErrorMessage(error, t("chat.actions.failed"))),
  });

  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <div className="panel flex w-full max-w-sm flex-col items-center rounded-panel px-7 py-9 text-center">
        {invite.isPending ? (
          <>
            <Skeleton className="size-24 rounded-full" />
            <Skeleton className="mt-6 h-6 w-40" />
          </>
        ) : invite.isError ? (
          <>
            <span className="grid size-14 place-items-center rounded-2xl bg-fg/5 text-fg-subtle">
              <Link2Off className="size-7" aria-hidden="true" />
            </span>
            <h1 className="mt-5 font-display text-xl font-extrabold tracking-tight">{t("chat.join.failed")}</h1>
            <p className="mt-2 text-sm text-fg-muted">{getErrorMessage(invite.error)}</p>
          </>
        ) : (
          <>
            <Avatar name={invite.data.name} src={invite.data.avatar} size="hero" />
            <h1 dir="auto" className="mt-5 font-display text-2xl font-extrabold tracking-[-0.03em]">
              {invite.data.name}
            </h1>
            <p className="mt-1 text-sm font-medium text-fg-muted">{t("chat.groups.people", { count: invite.data.members_count })}</p>
            {invite.data.description && (
              <p dir="auto" className="mt-4 text-[0.9375rem] text-fg-muted">
                {invite.data.description}
              </p>
            )}
            {invite.data.is_member ? (
              <Link to={`/chat/${invite.data.conversation_id}`} className={buttonStyles({ className: "mt-7 w-full" })}>
                {t("chat.join.open")}
              </Link>
            ) : (
              <Button className="mt-7 w-full" loading={join.isPending} onClick={() => join.mutate()}>
                {t("chat.join.join")}
              </Button>
            )}
          </>
        )}
        <Link to="/chat" className="mt-4 rounded-sm text-sm font-semibold text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
          {t("chat.thread.backToChats")}
        </Link>
      </div>
    </main>
  );
}
