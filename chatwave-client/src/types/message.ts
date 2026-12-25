import type { PublicUser } from "./user";

export interface Message {
  id: number;
  conversation_id: number;
  sender: PublicUser;
  /** "audio" is a voice message: no body, one recording in `media`. */
  type: "text" | "image" | "file" | "audio" | "system";
  body: string | null;
  reply_to?: ReplyTo | null;
  /** Not included in a conversation's last_message preview. */
  media?: MessageMedia[];
  reactions?: MessageReaction[];
  /** On your own messages: whether it has reached the other person, and whether they've read it. */
  status?: MessageStatus | null;
  is_edited: boolean;
  edited_at: string | null;
  created_at: string;
  deleted_at: string | null;
}

export type MessageStatus = "sent" | "delivered" | "seen";

/** How far the other person in a private chat has got (null parts are hidden from you). */
export interface Receipts {
  delivered_up_to: number | null;
  read_up_to: number | null;
}

/** The message a reply quotes. Voice messages have no body to quote. */
export interface ReplyTo {
  id: number;
  type?: Message["type"];
  body: string | null;
  sender: PublicUser;
}

export interface MessageMedia {
  id: number;
  file_name: string;
  file_size: number;
  mime_type: string;
  /** Private: download it with the API client (it needs your sign-in), not as a link. */
  url: string;
  duration_ms: number | null;
  /** Loudness over time, 0 to 100, for drawing a waveform before the audio is downloaded. */
  waveform: number[] | null;
  /** What's said in a voice message: your own text for it, or else the sender's. */
  transcript?: Transcript | null;
}

/** A word and when it's said, in milliseconds from the start. */
export type TimedWord = [text: string, startMs: number, endMs: number];

export interface Transcript {
  /** Empty when no speech was heard. */
  text: string;
  /** The language it was heard as ("ar", "en"). */
  language: string;
  words?: TimedWord[] | null;
}

/** Everyone who chose one emoji. Each person has at most one reaction per message. */
export interface MessageReaction {
  emoji: string;
  count: number;
  users: PublicUser[];
}
