import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { Link2Off } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { getInvite, joinGroup } from "../api/groups";
import { Avatar } from "../components/ui/Avatar";
import { Button } from "../components/ui/Button";
import { buttonStyles } from "../components/ui/buttonStyles";
import { Logo } from "../components/ui/Logo";
import { Skeleton } from "../components/ui/Skeleton";
import { TextLink } from "../components/ui/TextLink";
import { useBandAtTop } from "../hooks/useApplyTheme";
import { upsertConversation } from "../hooks/useConversations";
import { getErrorMessage } from "../lib/errors";

/** Where a group's invite link leads: what the group is, and joining it. */
export default function JoinPage() {
  const { t } = useTranslation();
  const { token = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  useBandAtTop();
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
    <main className="flex min-h-dvh flex-col items-center px-4 pb-10">
      <div className="absolute icon-pattern inset-x-0 top-0 flex h-64 justify-center bg-band pt-8 [--pattern:rgb(255_255_255/0.05)]">
        <Logo inverted className="h-fit" />
      </div>
      <div className="relative mt-32 flex w-full max-w-sm flex-col items-center rounded-panel bg-surface px-7 py-9 text-center shadow-float">
        {invite.isPending ? (
          <>
            <Skeleton className="size-24 rounded-full" />
            <Skeleton className="mt-6 h-6 w-40" />
          </>
        ) : invite.isError ? (
          <>
            <Link2Off className="size-10 text-fg-subtle" strokeWidth={1.75} aria-hidden="true" />
            <h1 className="mt-4 text-xl leading-snug font-semibold">{t("chat.join.failed")}</h1>
            <p className="mt-2 text-fg-muted">{getErrorMessage(invite.error)}</p>
          </>
        ) : (
          <>
            <Avatar name={invite.data.name} src={invite.data.avatar} size="hero" />
            <h1 dir="auto" className="mt-4 text-2xl leading-snug font-bold">
              {invite.data.name}
            </h1>
            <p className="mt-1 text-fg-muted">{t("chat.groups.people", { count: invite.data.members_count })}</p>
            {invite.data.description && (
              <p dir="auto" className="mt-4 text-fg-muted">
                {invite.data.description}
              </p>
            )}
            {invite.data.is_member ? (
              <Link to={`/chat/${invite.data.conversation_id}`} className={buttonStyles({ size: "lg", className: "mt-7 w-full" })}>
                {t("chat.join.open")}
              </Link>
            ) : (
              <Button size="lg" className="mt-7 w-full" loading={join.isPending} onClick={() => join.mutate()}>
                {t("chat.join.join")}
              </Button>
            )}
          </>
        )}
        <TextLink to="/chat" className="mt-5 text-[0.9375rem]">
          {t("chat.thread.backToChats")}
        </TextLink>
      </div>
    </main>
  );
}
