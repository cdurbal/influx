// The documents of a thread for an agent (docs/mvp/12 RG65 to RG75, RG120; 03 C(23), C(24), C(51); 18 T9, T14;
// jalons/l4i/modele.md §5, §8): the deposit and the read, over the doors of 0445. The chain of the deposit is the
// member's (conversations/documents.ts: the row before the object, the bytes sniffed and re-encoded in memory, the WebP
// written under the key of the base), through the doors of an agent participant: available at its deposit, never
// reviewed. The list and the read answer for a participant (`suivi_de_l_affaire`), the holder of a review (`review`)
// and a non-participant who names the logged read of that channel (its reason and its session, C(24), C(51)): the
// base judges, one door each, the download line written BEFORE the key. The original name of a file is the agent's
// alone (RG69): served as plain text, never logged (D60). No URL, host, key nor checksum in an answer (D90, T9.2).
import {
  agentDocumentListResponseSchema,
  agentDocumentSchema,
  type AgentDocument,
  type AgentDocumentListResponse,
} from "@influx/contracts/backoffice-documents";
import type { Transaction } from "../../../db/index.ts";
import {
  callBeginAgentDocumentUpload,
  callDiscardAgentDocumentUpload,
  callFailAgentDocumentUpload,
  callListAgentDocuments,
  callOpenAgentDocument,
  callStoreAgentDocument,
  type AgentDocumentRow,
} from "./repository.ts";
import {
  readDocumentImage,
  uploadDocument,
  type DocumentDependencies,
  type DocumentDoors,
  type DocumentUpload,
} from "../../conversations/documents.ts";
import { plainTextOf } from "../team-selection-queue/plain-text.ts";
import { actOnDocument } from "./refusals.ts";

/** A free text of the base served as plain text; nothing left of it is no text at all. */
function plainOrNull(value: string | null): string | null {
  if (value === null) {
    return null;
  }
  const plain = plainTextOf(value).trim();
  return plain === "" ? null : plain;
}

/** A row of list_agent_documents() as the contract reads it (strict, whole). */
export function agentDocumentOf(row: AgentDocumentRow): AgentDocument {
  return agentDocumentSchema.parse({
    documentId: row.document_id,
    channel: row.channel,
    uploaderRole: row.uploader_role,
    mine: row.is_mine,
    state: row.state,
    label: row.label_code,
    comment: plainOrNull(row.label_comment),
    originalFilename: plainOrNull(row.original_filename),
    rejectionReason: row.rejection_reason_code,
    byteSize: row.byte_size,
    width: row.width,
    height: row.height,
    depositedAt: row.deposited_at,
    reviewedAt: row.moderated_at,
    reviewedByFirstName: row.moderated_by_first_name,
    availableAt: row.available_at,
  });
}

/** The doors of an agent's deposit: 0445, and the document read back through the agent's own list. */
export const AGENT_DOCUMENT_DOORS: DocumentDoors<AgentDocument> = {
  begin: callBeginAgentDocumentUpload,
  discard: callDiscardAgentDocumentUpload,
  fail: callFailAgentDocumentUpload,
  store: callStoreAgentDocument,
  async own(tx, conversationId, channel, documentId) {
    // the depositor is a participant: no logged read is needed to read back what it deposited
    const rows = await callListAgentDocuments(
      tx,
      conversationId,
      channel,
      null,
    );
    const row = rows.find((candidate) => candidate.document_id === documentId);
    if (row === undefined) {
      throw new Error("a stored document is not in the list of its depositor");
    }
    return agentDocumentOf(row);
  },
};

/** PUT /v1/bo/conversations/:id/documents: the member's chain through the doors of an agent. */
export function uploadAgentDocument(
  dependencies: DocumentDependencies,
  received: Uint8Array,
  upload: DocumentUpload,
) {
  return uploadDocument(dependencies, received, upload, AGENT_DOCUMENT_DOORS);
}

/** GET /v1/bo/conversations/:id/documents?channel=[&readSessionId=]: ONE channel, every state. */
export async function listAgentDocuments(
  tx: Transaction,
  conversationId: string,
  channel: string,
  readSessionId: string | null,
): Promise<AgentDocumentListResponse> {
  // a savepoint: a refusal of the base (no logged read, no such thread) leaves the transaction readable
  const rows = await actOnDocument(tx, (savepoint) =>
    callListAgentDocuments(savepoint, conversationId, channel, readSessionId),
  );
  return agentDocumentListResponseSchema.parse({
    documents: rows.map(agentDocumentOf),
  });
}

/** GET /v1/bo/documents/:documentId/image: the line written and committed, THEN the object relayed as JSON. */
export function readAgentDocumentImage(
  dependencies: DocumentDependencies,
  documentId: string,
  readSessionId: string | null,
) {
  return readDocumentImage(dependencies, documentId, (tx, id) =>
    actOnDocument(tx, (savepoint) =>
      callOpenAgentDocument(savepoint, id, readSessionId),
    ),
  );
}
