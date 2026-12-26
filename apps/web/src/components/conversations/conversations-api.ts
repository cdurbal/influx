// Calls of the conversations list (docs/mvp/12 RG118, RG120; 03 C(18); jalons/l4f/modele.md §7). Each one goes through the
// same-origin relay (@influx/web-platform/relay-client) and reads the answer with the schema of packages/contracts. No
// rule lives here: apps/api and the base say which conversations are the member's, which channels it sees, how many
// messages are unread in each and in which order the list stands. The account is always the session's.
import {
  conversationListResponseSchema,
  type ConversationListResponse,
} from "@influx/contracts/conversations";
import { callRelay, type RelayResult } from "@influx/web-platform/relay-client";

const CONVERSATIONS_PATH = "/v1/me/conversations";

/**
 * The first page of the member's conversations, most recent activity first (30). The page key of a next page is not
 * followed: the relay lets a query value hold 64 characters at most, the API's key holds more (EC-L4F-05-1).
 */
export function readConversations(): Promise<
  RelayResult<ConversationListResponse>
> {
  return callRelay("GET", CONVERSATIONS_PATH, conversationListResponseSchema);
}
