import type { PublicUser } from "./user";

export interface Message {
  id: number;
  conversation_id: number;
  sender: PublicUser;
  /**
   * "audio" is a voice message: no body, one recording in `media`. "image" and "video" may
   * hold several of both, and "file" anything; their body is a caption.
   */
  type: "text" | "image" | "video" | "file" | "audio" | "system" | "call" | "poll";
  body: string | null;
  /** What a "system" message says: something that happened in a group. */
  event?: GroupEvent | null;
  /** How a call went (type "call"). */
  call?: CallSummary | null;
  /** The answers and votes (type "poll"; the question is the body). */
  poll?: Poll;
  /** People named with @, as written in the text. */
  mentions?: { id: number; name: string }[];
  reply_to?: ReplyTo | null;
  media?: MessageMedia[];
  reactions?: MessageReaction[];
  /** On your own messages: whether it has reached the other person, and whether they've read it. */
  status?: MessageStatus | null;
  /** When it disappears, if it does. */
  expires_at?: string | null;
  is_forwarded: boolean;
  /** Only you see this. */
  is_starred?: boolean;
  /** Pinned for everyone in the chat. */
  pinned_at: string | null;
  is_edited: boolean;
  edited_at: string | null;
  created_at: string;
  deleted_at: string | null;
}

export interface Poll {
  multiple: boolean;
  anonymous: boolean;
  is_closed: boolean;
  voters: number;
  /** `people` is empty in an anonymous poll. */
  options: { id: number; text: string; votes: number; is_mine: boolean; people: PublicUser[] }[];
}

export interface CallSummary {
  kind: "voice" | "video";
  outcome: "answered" | "missed" | "declined";
  seconds: number;
}

export interface GroupEvent {
  /** "disappearing": how long new messages stay (null: always). */
  seconds?: number | null;
  type:
    | "created"
    | "added"
    | "removed"
    | "joined"
    | "left"
    | "made_admin"
    | "removed_admin"
    | "became_admin"
    | "renamed"
    | "description"
    | "photo"
    | "photo_removed"
    | "disappearing"
    | "only_admins_send"
    | "only_admins_edit";
  /** Who it's about, by the names they had. */
  people: { id: number; name: string }[];
  /** The group's name, when it was created or renamed. */
  name?: string;
  /** For a setting: turned on or off. */
  on?: boolean;
}

export type MessageStatus = "sent" | "delivered" | "seen";

/** How far the others have got: in a group, everyone (null parts are hidden from you). */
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
  kind: "voice" | "image" | "video" | "file";
  file_name: string;
  file_size: number;
  mime_type: string;
  /** Private: download it with the API client (it needs your sign-in), not as a link. */
  url: string;
  width: number | null;
  height: number | null;
  has_thumbnail: boolean;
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
