import { useCallback } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import type { CallKind } from "../api/calls";
import { answer, call, canCall } from "../lib/calls/call";
import { getErrorMessage } from "../lib/errors";
import { useAuthStore } from "../stores/authStore";
import { microphoneProblem } from "./useVoiceRecorder";

/** Starting and answering calls, explaining when that isn't possible. */
export function useCall() {
  const { t } = useTranslation();
  const permissions = useAuthStore((s) => s.user?.permissions);

  const explain = useCallback(
    (error: unknown) => {
      if (error instanceof DOMException) {
        const problem = microphoneProblem(error);
        toast.error(t(problem === "denied" ? "chat.voice.problems.denied" : problem === "no-microphone" ? "chat.voice.problems.noMicrophone" : "calls.failed"), { id: "call" });
      } else toast.error(getErrorMessage(error, t("calls.failed")), { id: "call" });
    },
    [t],
  );

  const start = useCallback(
    (conversationId: number, kind: CallKind) => {
      if (!permissions?.includes(kind === "video" ? "calls.video" : "calls.voice")) toast(t("calls.notAllowed"), { id: "call" });
      else if (!canCall()) toast.error(t("calls.unsupported"), { id: "call" });
      else call(conversationId, kind).catch(explain);
    },
    [permissions, t, explain],
  );

  const accept = useCallback(
    (withCamera: boolean) => {
      if (!canCall()) toast.error(t("calls.unsupported"), { id: "call" });
      else answer(withCamera).catch(explain);
    },
    [t, explain],
  );

  return { start, accept, explain };
}
