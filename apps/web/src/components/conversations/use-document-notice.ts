"use client";

// What the composer says once a document is deposited, removed or transmitted (docs/mvp/17 §4.8; jalons/l4i/ux.md
// L4IU-J2), outside the components (CLAUDE.md §5): the writer who deposits or removes a document hears it, because the
// preview that held the focus is gone. The notice is one sentence, said by the live region of the page (C29); each new
// notice is a new object, so that two deposits in a row are both heard. Which sentence is decided by the pure functions
// of document-card-view.ts; nothing is decided here.
import type { MemberDocument } from "@influx/contracts/message-document";
import { useState } from "react";
import type { ConversationSpace } from "./conversations-view";
import {
  documentOutcomeKeyOf,
  documentOutcomeOf,
  transmittedCountOf,
  type DocumentDraftPhase,
} from "./document-card-view";

/** The sentence to say: its key under `documents.notice`, and the count of the transmitted sentence. */
export type DocumentNotice = {
  key: "depositedCommon" | "depositedPrivate" | "removed" | "transmitted";
  count: number;
};

export function useDocumentNotice(
  space: ConversationSpace,
  phase: DocumentDraftPhase,
  documents: readonly MemberDocument[] | null,
): DocumentNotice | null {
  const [seen, setSeen] = useState({ phase, documents });
  const [notice, setNotice] = useState<DocumentNotice | null>(null);
  if (seen.phase !== phase || seen.documents !== documents) {
    setSeen({ phase, documents });
    const outcome = documentOutcomeOf(seen.phase, phase);
    if (outcome !== null) {
      setNotice({ key: documentOutcomeKeyOf(outcome, space), count: 0 });
    } else if (space === "common") {
      // the common thread alone holds documents that wait for a check
      const count = transmittedCountOf(seen.documents, documents);
      if (count > 0) {
        setNotice({ key: "transmitted", count });
      }
    }
  }
  return notice;
}
