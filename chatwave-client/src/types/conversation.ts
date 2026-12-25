import type { PublicUser } from "./user";
import type { Message } from "./message";

export interface Conversation {
  id: number;
  type: "private" | "group";
  name: string | null;
  avatar: string | null;
  is_online: boolean | null;
  last_seen_at: string | null;
  last_message: Message | null;
  unread_count: number;
  /** How you arranged this chat for yourself. */
  pinned_at: string | null;
  archived_at: string | null;
  muted_until: string | null;
  /** An unread message names you. */
  is_mentioned: boolean;
  participant: PublicUser | null;
  group: Group | null;
  /** You blocked the other person (private chats). */
  is_blocked: boolean;
  /** False when either person in a private chat blocked the other, or only a group's admins may write. */
  can_message: boolean;
  /** New messages disappear after this many seconds; null when they stay. */
  disappear_after: number | null;
  can_set_disappearing: boolean;
  created_at: string;
  updated_at: string;
}

export interface Group {
  id: number;
  name: string;
  description: string | null;
  avatar: string | null;
  members_count: number;
  my_role: GroupRole | null;
  /** You may change its name and photo, and add people. */
  can_edit: boolean;
  only_admins_send: boolean;
  only_admins_edit: boolean;
}

export type GroupRole = "admin" | "member";

export interface GroupMember {
  user: PublicUser;
  role: GroupRole;
}
