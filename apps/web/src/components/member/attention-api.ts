// The one read of what awaits an answer (docs/mvp/17 §6.5; jalons/l4k line 04): through the same-origin relay, the
// answer read with the schema of packages/contracts. The account is the session's; no rule lives here.
import {
  attentionResponseSchema,
  type AttentionResponse,
} from "@influx/contracts/introductions";
import { callRelay, type RelayResult } from "@influx/web-platform/relay-client";

export function readAttention(): Promise<RelayResult<AttentionResponse>> {
  return callRelay("GET", "/v1/me/attention", attentionResponseSchema);
}
