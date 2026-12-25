import { Loader2, Play, Plus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { Attachment } from "../../../lib/attachments";
import { MAX_ATTACHMENTS } from "../../../lib/attachments";
import { BlobImage } from "./BlobImage";
import { FileFace } from "./FileRow";

/** What's about to be sent, above the message box (whose text becomes the caption). */
export function AttachmentTray({
  attachments,
  preparing,
  onRemove,
  onAdd,
}: {
  attachments: Attachment[];
  /** Files still being opened. */
  preparing: number;
  onRemove: (id: string) => void;
  onAdd: () => void;
}) {
  const { t } = useTranslation();
  return (
    <ul aria-label={t("chat.media.toSend")} className="scrollbar-thin mb-1 flex animate-rise gap-2 overflow-x-auto p-1.5">
      {attachments.map((attachment) => (
        <li key={attachment.id} className="relative shrink-0">
          {attachment.kind === "file" ? (
            <div className="flex h-20 w-56 items-center gap-3 rounded-2xl bg-fg/5 px-3 pe-9">
              <FileFace name={attachment.file.name} size={attachment.file.size} />
            </div>
          ) : (
            <div className="relative size-20 overflow-hidden rounded-2xl bg-fg/10">
              {attachment.thumbnail && <BlobImage blob={attachment.thumbnail} alt={attachment.file.name} className="size-full object-cover" />}
              {attachment.kind === "video" && (
                <Play className="absolute inset-0 m-auto size-6 fill-white text-white drop-shadow" aria-hidden="true" />
              )}
            </div>
          )}
          <button
            type="button"
            onClick={() => onRemove(attachment.id)}
            aria-label={t("chat.media.remove", { name: attachment.file.name })}
            title={t("chat.media.removeShort")}
            className="absolute end-1 top-1 grid size-6 place-items-center rounded-full bg-black/60 text-white outline-none transition-colors hover:bg-black/80 focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-3.5" aria-hidden="true" />
          </button>
        </li>
      ))}
      {preparing > 0 && (
        <li className="grid size-20 shrink-0 place-items-center rounded-2xl bg-fg/5 text-fg-subtle">
          <Loader2 className="size-5 animate-spin" aria-label={t("chat.media.preparing")} />
        </li>
      )}
      {attachments.length + preparing < MAX_ATTACHMENTS && (
        <li className="shrink-0">
          <button
            type="button"
            onClick={onAdd}
            aria-label={t("chat.media.addMore")}
            title={t("chat.media.addMore")}
            className="grid size-20 place-items-center rounded-2xl border-2 border-dashed border-line-strong text-fg-subtle outline-none transition-colors hover:border-primary hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Plus className="size-5" aria-hidden="true" />
          </button>
        </li>
      )}
    </ul>
  );
}
