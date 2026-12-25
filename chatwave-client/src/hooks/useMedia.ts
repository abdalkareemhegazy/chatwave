import { useCallback } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { getMediaLinks, getSharedMedia, getThumbnail, type SharedKind } from "../api/media";
import { getMedia } from "../api/messages";
import i18n from "../i18n";
import { getErrorMessage } from "../lib/errors";
import type { MessageMedia } from "../types/message";

/** Files never change, so what's been fetched stays good. */
export const mediaKeys = {
  thumbnail: (id: number) => ["media", "thumbnail", id] as const,
  file: (id: number) => ["media", "file", id] as const,
  link: (id: number) => ["media", "link", id] as const,
  shared: (conversationId: number, kind: SharedKind) => ["shared-media", conversationId, kind] as const,
};

/** What to show in the chat: the small picture, or the photo itself if it moves or has none. */
export function useThumbnail(media: MessageMedia) {
  const whole = media.kind === "image" && (media.mime_type === "image/gif" || !media.has_thumbnail);
  return useQuery({
    queryKey: whole ? mediaKeys.file(media.id) : mediaKeys.thumbnail(media.id),
    queryFn: ({ signal }) => (whole ? getMedia(media.id, signal) : getThumbnail(media.id, signal)),
    enabled: whole || media.has_thumbnail,
    staleTime: Infinity,
    gcTime: 30 * 60_000,
  });
}

export function useMediaFile(media: MessageMedia, enabled: boolean) {
  return useQuery({
    queryKey: mediaKeys.file(media.id),
    queryFn: ({ signal }) => getMedia(media.id, signal),
    enabled,
    staleTime: Infinity,
    gcTime: 3 * 60_000,
  });
}

export function useMediaLink(media: MessageMedia, enabled: boolean) {
  return useQuery({
    queryKey: mediaKeys.link(media.id),
    queryFn: ({ signal }) => getMediaLinks(media.id, signal),
    enabled,
    staleTime: 60 * 60_000, // links work for six hours
    gcTime: 60 * 60_000,
  });
}

/** Saves a file to the device. The browser shows its own progress. */
export function useDownload() {
  return useCallback(async (media: MessageMedia) => {
    try {
      const { download_url } = await getMediaLinks(media.id);
      // The API answers with "save this", and the name. A link with a "download" attribute would
      // be refused where the person accepted the certificate themselves (`composer phone`).
      const link = document.createElement("a");
      link.href = download_url;
      link.click();
    } catch (error) {
      toast.error(getErrorMessage(error, i18n.t("chat.media.downloadFailed")));
    }
  }, []);
}

export function useSharedMedia(conversationId: number, kind: SharedKind) {
  return useInfiniteQuery({
    queryKey: mediaKeys.shared(conversationId, kind),
    queryFn: ({ pageParam, signal }) => getSharedMedia(conversationId, kind, pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: (page) => page.next_cursor,
  });
}
