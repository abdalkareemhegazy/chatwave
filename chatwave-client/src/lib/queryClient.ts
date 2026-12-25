import { QueryClient, type QueryFilters } from "@tanstack/react-query";
import { getStatus } from "./errors";
import { useAuthStore } from "../stores/authStore";
import { useOutboxStore } from "../stores/outboxStore";
import { clearDrafts } from "./drafts";
import { clearTranscripts } from "./speech/transcripts";
import { forgetRecordings } from "./voice/recordings";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        const status = getStatus(error);
        // Retrying won't fix these.
        if (status && [401, 403, 404, 422, 429].includes(status)) return false;
        return failureCount < 2;
      },
    },
  },
});

/**
 * Something changed on the server: fetch these again where they're in use. That replaces a
 * fetch already on its way, except a query's very first one. Its answer may be from just
 * before the change, so ask again once it's in.
 */
export function refetchChanged(client: QueryClient, filters: QueryFilters) {
  const first = client
    .getQueryCache()
    .findAll({ ...filters, type: "active", fetchStatus: "fetching" })
    .filter((query) => query.state.data === undefined);
  void client.refetchQueries({ ...filters, type: "active" });
  for (const query of first) {
    query.promise?.then(
      () => client.refetchQueries({ queryKey: query.queryKey, exact: true, type: "active" }),
      () => {}, // It failed: whoever shows it offers to try again.
    );
  }
}

// When a session ends, forget everything held for that account, so the next person to
// sign in on this tab never sees its conversations, drafts, unsent messages, downloaded
// recordings or their transcripts.
useAuthStore.subscribe((state, previous) => {
  if (previous.token && !state.token) {
    queryClient.clear();
    clearDrafts();
    clearTranscripts();
    forgetRecordings();
    useOutboxStore.setState({ pending: [] });
  }
});
