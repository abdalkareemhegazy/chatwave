import type { Message, MessageMedia } from "../../../types/message";

export interface ViewerItem {
  media: MessageMedia;
  message: Message;
}

/** The photos and videos in a message. */
export const visualMedia = (message: Message): MessageMedia[] =>
  (message.media ?? []).filter((media) => media.kind === "image" || media.kind === "video");
