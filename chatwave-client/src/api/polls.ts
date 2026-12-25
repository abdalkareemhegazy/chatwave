import api from "../lib/axios";
import type { Message } from "../types/message";

export interface NewPoll {
  question: string;
  options: string[];
  multiple: boolean;
  anonymous: boolean;
}

const messageOf = (res: { data: { message: Message } }) => res.data.message;

export const createPoll = (conversationId: number, poll: NewPoll): Promise<Message> => api.post(`/conversations/${conversationId}/polls`, poll).then(messageOf);

/** Your whole answer; an empty list takes it back. */
export const votePoll = (messageId: number, optionIds: number[]): Promise<Message> => api.put(`/messages/${messageId}/vote`, { option_ids: optionIds }).then(messageOf);

export const closePoll = (messageId: number): Promise<Message> => api.post(`/messages/${messageId}/close-poll`).then(messageOf);
