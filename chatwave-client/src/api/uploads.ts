import api from "../lib/axios";
import type { Attachment } from "../lib/attachments";
import { getStatus } from "../lib/errors";
import type { Message } from "../types/message";

interface Upload {
  id: string;
  size: number;
  received: number;
  piece_size: number;
}

/** How long to wait before trying a piece again after the connection drops. */
const RETRY_MS = [800, 2000, 5000];
const PIECE_BYTES = 2 * 1024 * 1024;

/** Uploads already started, so trying a failed message again goes on where it stopped. */
const started = new WeakMap<File, Upload>();

/**
 * Sends a file in pieces and returns its upload id. Pieces keep PHP's upload limits (2 MB
 * by default) out of the way, and a dropped connection only costs the piece it was sending.
 */
async function uploadFile(file: File, onProgress: (sentBytes: number) => void, signal: AbortSignal): Promise<string> {
  let upload = started.get(file);
  if (!upload) {
    upload = await create(file, signal);
    started.set(file, upload);
  }

  let failures = 0;
  while (upload.received < file.size) {
    const offset = upload.received;
    onProgress(offset);
    try {
      const res: { data: { upload: Upload } } = await api.put(`/uploads/${upload.id}`, file.slice(offset, offset + PIECE_BYTES), {
        params: { offset },
        headers: { "Content-Type": "application/octet-stream" },
        signal,
        onUploadProgress: (event) => onProgress(offset + event.loaded),
      });
      upload = res.data.upload;
      started.set(file, upload);
      failures = 0;
    } catch (error) {
      const status = getStatus(error);
      if (status === 404) started.delete(file); // it was removed: start over next time
      // Only trouble on the way is worth another try, not an answer that says no.
      if (signal.aborted || failures >= RETRY_MS.length || (status !== undefined && status < 500 && status !== 429)) throw error;
      await new Promise((resolve) => window.setTimeout(resolve, RETRY_MS[failures++]));
    }
  }
  return upload.id;
}

async function create(file: File, signal: AbortSignal): Promise<Upload> {
  const res = await api.post("/uploads", { name: file.name.slice(-255), size: file.size }, { signal });
  return res.data.upload;
}

/** Forgets files that were on their way but won't be sent. */
export function discardUploads(attachments: Attachment[]): void {
  for (const { file } of attachments) {
    const upload = started.get(file);
    if (!upload) continue;
    started.delete(file);
    void api.delete(`/uploads/${upload.id}`).catch(() => {}); // or the server drops it after a day
  }
}

/** Photos, videos or files, with an optional caption. Progress goes from 0 to 1. */
export async function sendAttachments(
  conversationId: number,
  data: { body: string; attachments: Attachment[]; reply_to_id?: number | null },
  onProgress: (progress: number) => void,
  signal: AbortSignal,
): Promise<Message> {
  const total = data.attachments.reduce((sum, { file }) => sum + file.size, 0);
  const ids: string[] = [];
  let done = 0;
  for (const { file } of data.attachments) {
    ids.push(await uploadFile(file, (sent) => onProgress(Math.min(1, (done + sent) / total)), signal));
    done += file.size;
  }
  onProgress(1);

  const attachments = await Promise.all(
    data.attachments.map(async (attachment, index) => ({
      upload_id: ids[index],
      as_file: attachment.kind === "file",
      width: attachment.width,
      height: attachment.height,
      duration_ms: attachment.durationMs,
      thumbnail: attachment.thumbnail && (await toBase64(attachment.thumbnail)),
    })),
  );
  const res = await api.post(
    `/conversations/${conversationId}/messages`,
    { ...(data.body && { body: data.body }), attachments, reply_to_id: data.reply_to_id },
    { signal },
  );
  data.attachments.forEach(({ file }) => started.delete(file));
  return res.data.message;
}

function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error ?? new Error("The picture could not be read."));
    reader.readAsDataURL(blob);
  });
}
