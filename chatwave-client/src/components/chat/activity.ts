import { useTranslation } from "react-i18next";
import { selectActivity, useRealtimeStore } from "../../stores/realtimeStore";
import type { Conversation } from "../../types/conversation";

/** "Typing…", or "Maya is typing…" in a group. Null when nobody is. */
export function useActivityText(conversation: Conversation | undefined): string | null {
  const { t } = useTranslation();
  const people = useRealtimeStore(selectActivity(conversation?.id ?? 0));
  if (!conversation || people.length === 0) return null;
  const recording = people.every((person) => person.activity === "recording");
  if (conversation.type === "private") return recording ? t("chat.activity.recording") : t("chat.activity.typing");
  if (people.length > 1) return t("chat.activity.several");
  const name = people[0].name.split(" ")[0];
  return recording ? t("chat.activity.personRecording", { name }) : t("chat.activity.personTyping", { name });
}
