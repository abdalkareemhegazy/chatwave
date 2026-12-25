import api from "../lib/axios";

export interface ScheduledMessage {
  id: number;
  conversation_id: number;
  body: string;
  send_at: string;
  /** Its time came, but it couldn't be sent (a block, for example). */
  has_failed: boolean;
}

const scheduledOf = (res: { data: { scheduled: ScheduledMessage } }) => res.data.scheduled;

export async function getScheduled(conversationId: number, signal?: AbortSignal): Promise<ScheduledMessage[]> {
  return (await api.get(`/conversations/${conversationId}/scheduled`, { signal })).data.scheduled;
}

export const scheduleMessage = (conversationId: number, data: { body: string; send_at: string }): Promise<ScheduledMessage> =>
  api.post(`/conversations/${conversationId}/scheduled`, data).then(scheduledOf);

export const updateScheduled = (id: number, data: { body?: string; send_at?: string }): Promise<ScheduledMessage> => api.patch(`/scheduled/${id}`, data).then(scheduledOf);

export const sendScheduledNow = (id: number) => api.post(`/scheduled/${id}/send`);

export const deleteScheduled = (id: number) => api.delete(`/scheduled/${id}`);
