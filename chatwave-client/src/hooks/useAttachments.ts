import { useCallback, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { discardUploads } from "../api/uploads";
import { isVisual, MAX_ATTACHMENTS, MAX_FILE_BYTES, prepareAttachment, type Attachment } from "../lib/attachments";
import { useAuthStore } from "../stores/authStore";

/** The photos, videos and files waiting beside the message box. */
export function useAttachments() {
  const { t } = useTranslation();
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [preparing, setPreparing] = useState(0);
  // Counts what's still being opened too, and isn't a render behind.
  const count = useRef(0);

  const add = useCallback(
    async (files: File[], asFile = false) => {
      const allowed = useAuthStore.getState().user?.permissions ?? [];
      const wanted = files.filter((file) => {
        if (file.size === 0) toast.error(t("chat.media.empty", { name: file.name }), { id: "attach" });
        else if (file.size > MAX_FILE_BYTES) toast.error(t("chat.media.tooLarge", { name: file.name }), { id: "attach" });
        else if (!asFile && isVisual(file) && !allowed.includes("media.send")) toast(t("chat.media.mediaNotAllowed"), { id: "attach" });
        else if ((asFile || !isVisual(file)) && !allowed.includes("files.send")) toast(t("chat.media.filesNotAllowed"), { id: "attach" });
        else return true;
        return false;
      });
      const taken = wanted.slice(0, Math.max(0, MAX_ATTACHMENTS - count.current));
      if (taken.length < wanted.length) toast(t("chat.media.tooMany", { count: MAX_ATTACHMENTS }), { id: "attach" });
      if (taken.length === 0) return;

      count.current += taken.length;
      setPreparing((n) => n + taken.length);
      // One at a time: opening ten large photos together can use up a phone's memory.
      for (const file of taken) {
        const attachment = await prepareAttachment(file, asFile);
        setAttachments((list) => [...list, attachment]);
        setPreparing((n) => n - 1);
      }
    },
    [t],
  );

  const remove = (id: string) => {
    discardUploads(attachments.filter((item) => item.id === id));
    count.current = Math.max(0, count.current - 1);
    setAttachments((list) => list.filter((item) => item.id !== id));
  };

  /** They've been handed over for sending. */
  const clear = () => {
    count.current = 0;
    setAttachments([]);
  };

  return { attachments, preparing, add, remove, clear };
}
