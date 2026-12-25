import { DropdownMenu } from "radix-ui";
import { CalendarClock, ChartNoAxesColumn, File, Images, Lock, Plus } from "lucide-react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { cn } from "../../lib/utils";
import { selectCan, useAuthStore } from "../../stores/authStore";
import { menuContent, menuItem } from "../ui/menuStyles";

export type AttachChoice = "media" | "files" | "poll" | "schedule";

/** The "+" beside the message box. */
export function AttachMenu({ onPick, className }: { onPick: (what: AttachChoice) => void; className?: string }) {
  const { t } = useTranslation();
  const canSendMedia = useAuthStore(selectCan("media.send"));
  const canSendFiles = useAuthStore(selectCan("files.send"));
  const canCreatePolls = useAuthStore(selectCan("polls.create"));
  const canSchedule = useAuthStore(selectCan("messages.schedule"));
  const items = [
    { what: "media", icon: Images, allowed: canSendMedia, label: t("chat.media.photosAndVideos"), denied: t("chat.media.mediaNotAllowed") },
    { what: "files", icon: File, allowed: canSendFiles, label: t("chat.media.anyFile"), denied: t("chat.media.filesNotAllowed") },
    { what: "poll", icon: ChartNoAxesColumn, allowed: canCreatePolls, label: t("polls.title"), denied: t("polls.notAllowed") },
    { what: "schedule", icon: CalendarClock, allowed: canSchedule, label: t("scheduled.new"), denied: t("scheduled.notAllowed") },
  ] as const;

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button type="button" aria-label={t("chat.media.attach")} title={t("chat.media.attach")} className={cn(className, "data-[state=open]:bg-fg/7 [&_svg]:data-[state=open]:rotate-45")}>
          <Plus className="size-5 transition-transform duration-200" aria-hidden="true" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content side="top" align="start" sideOffset={12} className={menuContent}>
          {items.map(({ what, icon: Icon, allowed, label, denied }) => (
            <DropdownMenu.Item
              key={what}
              className={cn(menuItem, !allowed && "text-fg-subtle")}
              onSelect={() => (allowed ? onPick(what) : toast(denied, { id: "attach" }))}
            >
              <Icon aria-hidden="true" />
              {label}
              {!allowed && <Lock className="ms-auto size-3.5!" aria-hidden="true" />}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
