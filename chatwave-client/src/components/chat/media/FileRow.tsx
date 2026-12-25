import { Download } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useDownload } from "../../../hooks/useMedia";
import { fileExtension, fileLook, formatBytes } from "../../../lib/files";
import { cn } from "../../../lib/utils";
import type { MessageMedia } from "../../../types/message";

/** A file in a chat: what it is, how large, and saving it. */
export function FileRow({ media, onColor = false }: { media: MessageMedia; onColor?: boolean }) {
  const { t } = useTranslation();
  const download = useDownload();
  return (
    <button
      type="button"
      onClick={() => void download(media)}
      aria-label={t("chat.media.downloadFile", { name: media.file_name })}
      title={media.file_name}
      className={cn(
        "flex w-full min-w-0 items-center gap-3 rounded-2xl p-2 text-start outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
        onColor ? "bg-white/14 hover:bg-white/22" : "bg-fg/5 hover:bg-fg/8",
      )}
    >
      <FileFace name={media.file_name} size={media.file_size} onColor={onColor} />
      <Download className="me-1.5 size-4 shrink-0 opacity-75" aria-hidden="true" />
    </button>
  );
}

export function FileFace({ name, size, onColor = false }: { name: string; size: number; onColor?: boolean }) {
  const { icon: Icon, tone } = fileLook(name);
  const extension = fileExtension(name);
  return (
    <>
      <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl text-white", tone)}>
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span dir="auto" className="block truncate text-sm font-semibold">
          {name}
        </span>
        <span className={cn("block text-xs font-medium", onColor ? "opacity-85" : "text-fg-subtle")}>
          <bdi>{formatBytes(size)}</bdi>
          {extension && (
            <>
              {" · "}
              <bdi className="uppercase">{extension}</bdi>
            </>
          )}
        </span>
      </span>
    </>
  );
}
