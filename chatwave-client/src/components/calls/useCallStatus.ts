import { useTranslation } from "react-i18next";
import { useNow } from "../../hooks/useNow";
import { formatDuration } from "../../lib/voice/waveform";
import { useCallStore } from "../../stores/callStore";

/** "Ringing…", how long you've been talking, or how it ended. */
export function useCallStatus(): string {
  const { t } = useTranslation();
  const now = useNow(1000);
  const { call, phase, endReason, connectedAt } = useCallStore();

  switch (phase) {
    case "calling":
      return t(call?.is_reached ? "calls.ringing" : "calls.calling");
    case "connecting":
      return t("calls.connecting");
    case "reconnecting":
      return t("calls.reconnecting");
    case "ended":
      return t(endReason === "no-answer" ? "calls.noAnswer" : endReason === "failed" ? "calls.cantConnect" : "calls.ended");
    default:
      return formatDuration(Math.max(0, +now - (connectedAt ?? +now)));
  }
}
