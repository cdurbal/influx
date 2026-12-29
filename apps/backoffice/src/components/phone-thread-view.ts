// What a thread shows on a phone (D58, P13; docs/mvp/17b §3.4.e; jalons/l4k/vues-telephone.md §3): to read and to answer,
// nothing else. A pure function, outside the components: from the size of the window and the frame, what is drawn. A phone
// has no gesture on the thread (pause, resume, close, reopen, archive, addition of an agent), no deposit of a document, no
// proposal of a recap, and the cards of documents are titles only; a thread the agent does not take part in is not read there
// (no door of the reason, no channel, no activity): the screen is a mask, the server stays the authority (P13). It decides
// nothing: apps/api and the base do. No amount, no rate (D48, D78).
import type { AgentConversationFrame } from "@influx/contracts/backoffice-conversations";
import type { WindowSize } from "@/lib/small-window";

export type PhoneThread = {
  /** The gestures of the thread (pause, close, archive, addition of an agent): the workstation only. */
  gestures: boolean;
  /** The deposit of a document and the proposal of a recap, next to the field. */
  attach: boolean;
  /** `spaces`: the spaces are read; `workstation`: a thread the agent does not take part in, not mounted on a phone. */
  reading: "spaces" | "workstation";
  /** The cards of the documents: whole at the workstation, titles on a phone. */
  documents: "full" | "titles";
  /** The size of the buttons of the writing zone: 44 px at least on a phone. */
  button: "md" | "lg";
};

const WORKSTATION: PhoneThread = {
  gestures: true,
  attach: true,
  reading: "spaces",
  documents: "full",
  button: "md",
};

export function phoneThreadOf(
  size: WindowSize,
  frame: Pick<AgentConversationFrame, "isParticipant">,
): PhoneThread {
  if (size !== "small") {
    return WORKSTATION;
  }
  return {
    gestures: false,
    attach: false,
    reading: frame.isParticipant ? "spaces" : "workstation",
    documents: "titles",
    button: "lg",
  };
}
