import { Download } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useDownload } from "../../../hooks/useMedia";
import { fileExtension, fileLook, formatBytes } from "../../../lib/files";
import { cn } from "../../../lib/utils";
import type { MessageMedia } from "../../../types/message";
import { OneLine } from "../../ui/OneLine";

/** A file in a chat: what it is, how large, and saving it. */
export function FileRow({ media }: { media: MessageMedia }) {
  const { t } = useTranslation();
  const download = useDownload();
  return (
    <button
      type="button"
      onClick={() => void download(media)}
      aria-label={t("chat.media.downloadFile", { name: media.file_name })}
      title={media.file_name}
      className={cn(fileRow, "outline-none transition-colors duration-150 hover:bg-fg/8 focus-visible:ring-2 focus-visible:ring-ring")}
    >
      <FileFace name={media.file_name} size={media.file_size} />
      <Download className="me-1.5 size-5 shrink-0 text-fg-muted" aria-hidden="true" />
    </button>
  );
}

const fileRow = "flex w-full min-w-0 items-center gap-3 rounded-lg bg-fg/5 p-2 text-start";

/** The same, for a file on its way out. */
export function PendingFileRow({ name, size, children }: { name: string; size: number; children?: React.ReactNode }) {
  return (
    <div className={fileRow}>
      <FileFace name={name} size={size} />
      {children}
    </div>
  );
}

export function FileFace({ name, size }: { name: string; size: number }) {
  const { icon: Icon, tone } = fileLook(name);
  const extension = fileExtension(name);
  return (
    <>
      <span className={cn("grid size-10 shrink-0 place-items-center rounded-lg text-white", tone)}>
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <OneLine className="text-[0.9375rem]">{name}</OneLine>
        <span className="block text-xs text-fg-muted">
          <bdi>{formatBytes(size)}</bdi>
          {extension && (
            <>
              {" · "}
              <bdi>{extension}</bdi>
            </>
          )}
        </span>
      </span>
    </>
  );
}
