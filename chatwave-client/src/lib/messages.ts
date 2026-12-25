import type { Message } from "../types/message";

/** Text you wrote, including the caption under photos and files (like MessagePolicy::update). */
export const isEditable = (message: Message) => message.body !== null && ["text", "image", "video", "file"].includes(message.type);
