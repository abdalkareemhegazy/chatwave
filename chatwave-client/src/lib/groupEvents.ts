import type { TFunction } from "i18next";
import type { GroupEvent } from "../types/message";
import { formatLocale } from "../i18n";

/** Keeps a name from mixing with the direction of the sentence around it. */
const isolate = (name: string) => `\u2068${name}\u2069`;

/** How long disappearing messages can stay, in seconds (the API allows only these). */
export const STAY_OPTIONS = [86_400, 604_800, 7_776_000] as const;

/** "24 hours", "7 days", "90 days". */
export const describeStay = (seconds: number, t: TFunction) => (seconds <= 86_400 ? t("disappearing.hours", { count: 24 }) : t("disappearing.days", { count: Math.round(seconds / 86_400) }));

/** What a notice in a group says, in the reader's language: "Maya added Sam", "You added Sam". */
export function describeEvent(event: GroupEvent, by: { id: number; name: string } | undefined, meId: number | undefined, t: TFunction): string {
  const mine = by !== undefined && by.id === meId;
  const aboutMe = event.people.length === 1 && event.people[0].id === meId;
  const values = {
    name: isolate(by?.name ?? t("common.unknown")),
    group: isolate(event.name ?? ""),
    people: new Intl.ListFormat(formatLocale(), { type: "conjunction" }).format(
      event.people.map((person) => (person.id === meId ? t("chat.events.youInList") : isolate(person.name))),
    ),
  };

  switch (event.type) {
    case "created":
      return t(mine ? "chat.events.createdByYou" : "chat.events.created", values);
    case "added":
      return t(mine ? "chat.events.addedByYou" : aboutMe ? "chat.events.addedYou" : "chat.events.added", values);
    case "removed":
      return t(mine ? "chat.events.removedByYou" : "chat.events.removed", values);
    case "joined":
      return t(mine ? "chat.events.joinedYou" : "chat.events.joined", values);
    case "left":
      return t(mine ? "chat.events.leftYou" : "chat.events.left", values);
    case "made_admin":
      return t(mine ? "chat.events.madeAdminByYou" : aboutMe ? "chat.events.madeAdminYou" : "chat.events.madeAdmin", values);
    case "removed_admin":
      return t(mine ? "chat.events.removedAdminByYou" : aboutMe ? "chat.events.removedAdminYou" : "chat.events.removedAdmin", values);
    case "became_admin":
      return t(mine ? "chat.events.becameAdminYou" : "chat.events.becameAdmin", values);
    case "renamed":
      return t(mine ? "chat.events.renamedByYou" : "chat.events.renamed", values);
    case "description":
      return t(mine ? "chat.events.descriptionByYou" : "chat.events.description", values);
    case "photo":
      return t(mine ? "chat.events.photoByYou" : "chat.events.photo", values);
    case "photo_removed":
      return t(mine ? "chat.events.photoRemovedByYou" : "chat.events.photoRemoved", values);
    case "disappearing":
      if (!event.seconds) return t(mine ? "chat.events.disappearingOffByYou" : "chat.events.disappearingOff", values);
      return t(mine ? "chat.events.disappearingByYou" : "chat.events.disappearing", { ...values, time: describeStay(event.seconds, t) });
    case "only_admins_send":
      return t(event.on ? "chat.events.sendAdmins" : "chat.events.sendEveryone");
    case "only_admins_edit":
      return t(event.on ? "chat.events.editAdmins" : "chat.events.editEveryone");
  }
}
