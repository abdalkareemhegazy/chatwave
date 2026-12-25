import { useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { closePoll, createPoll, votePoll, type NewPoll } from "../api/polls";
import { getErrorMessage } from "../lib/errors";
import type { Message, Poll } from "../types/message";
import { conversationKeys } from "./useConversations";
import { messageKeys, updateHistory } from "./useMessages";

/** What the poll looks like with your new answer, until the API confirms it. */
function withVote(poll: Poll, optionIds: number[]): Poll {
  const voted = poll.options.some((option) => option.is_mine);
  return {
    ...poll,
    voters: poll.voters + (optionIds.length > 0 ? 1 : 0) - (voted ? 1 : 0),
    options: poll.options.map((option) => {
      const mine = optionIds.includes(option.id);
      return { ...option, is_mine: mine, votes: option.votes + Number(mine) - Number(option.is_mine) };
    }),
  };
}

export function usePolls(conversationId: number) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const show = (message: Message) => updateHistory(queryClient, conversationId, (messages) => messages.map((m) => (m.id === message.id ? message : m)));
  const failed = (error: unknown) => toast.error(getErrorMessage(error, t("polls.failed")));

  const create = useMutation({
    mutationFn: (poll: NewPoll) => createPoll(conversationId, poll),
    onSuccess: (message) => {
      updateHistory(queryClient, conversationId, (messages, page) => (page === 0 && !messages.some((m) => m.id === message.id) ? [message, ...messages] : messages));
      void queryClient.invalidateQueries({ queryKey: conversationKeys.all });
    },
    onError: failed,
  });

  const vote = useMutation({
    mutationFn: ({ message, optionIds }: { message: Message; optionIds: number[] }) => votePoll(message.id, optionIds),
    // One at a time, in order.
    scope: { id: `poll-${conversationId}` },
    onMutate: async ({ message, optionIds }) => {
      await queryClient.cancelQueries({ queryKey: messageKeys.poll(conversationId) });
      if (message.poll) show({ ...message, poll: withVote(message.poll, optionIds) });
      return { previous: message };
    },
    onSuccess: show,
    onError: (error, _, context) => {
      if (context) show(context.previous);
      failed(error);
    },
  });

  const close = useMutation({ mutationFn: (message: Message) => closePoll(message.id), onSuccess: show, onError: failed });

  return { create, vote, close };
}
