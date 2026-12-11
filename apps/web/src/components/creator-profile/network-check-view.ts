// What the step « Réseaux » prepares and what the one button of the block « Publier » sends (D101; F0 Q12; jalons/ruh,
// line 12; modele-po.md §3 G1 to G7, modele-archi.md §7, modele-ux.md §7): the verification zone of the page of a
// network, its status before the sending (on the row of the list, under the title of the page, in the block), the
// requests the one click sends, the refusals of an all-or-nothing answer and where each one is corrected. Pure
// functions, unit-tested (tests/network-check-view.test.ts); the components only display. The API decides what may be
// sent and refuses the rest: nothing here grants, opens a request or reads a file (D95: never a file name). No amount,
// rate, net or price (D48, D78).
import type { SubmitCreatorProfileResponse } from "@influx/contracts/creator-profile";
import type {
  CreatorVerificationLine,
  OwnCode,
  OwnEvidence,
  OwnRequest,
} from "@influx/contracts/verification";
import {
  activePiecesOf,
  isOwnershipEstablished,
  levelRowOf,
  missingIdentifierOf,
  type RowRequest,
} from "@/components/verification/verification-view";

/**
 * What the verification zone of the page of a network shows (B §7). `followUp`: a badge is shown or removed, or the
 * ownership is sent or refused, the forms of « Mes vérifications » (F4) read only, their gestures on that page;
 * `identify`: the handle or the link is missing, no code can be looked for (G2); `affirm`: what the badge states and
 * does not state, then « Obtenir mon code », after a request whose code ran out (`previous`); `expired`: a draft whose
 * code ran out, renewed by a gesture (RG22, RG23); `code`: the live code, its instructions and the optional screenshots.
 */
export type CheckZone =
  | { kind: "followUp" }
  | { kind: "identify"; missing: "handle" | "profileUrl" }
  | { kind: "affirm"; previous: RowRequest | null }
  | { kind: "expired"; request: OwnRequest }
  | {
      kind: "code";
      request: OwnRequest;
      code: OwnCode;
      /** The audience draft of the line, once a first screenshot opened it; null before. */
      audience: OwnRequest | null;
      pieces: readonly OwnEvidence[];
    };

/** A code is alive until the instant the API served with it; past it, the draft is told expired before the click. */
function isLive(code: OwnCode | null, now: Date): code is OwnCode {
  return code !== null && Date.parse(code.expiresAt) > now.getTime();
}

/** The audience draft of a line, if any (the screenshots of the zone are deposited on it). */
function audienceDraftOf(line: CreatorVerificationLine): OwnRequest | null {
  const row = levelRowOf(line, "audience_verified");
  return row.request?.kind === "started" ? row.request.request : null;
}

/**
 * The zone of a network, from what the API says of its line (`null`: nothing was ever asked on it), of a badge of the
 * account removed (`revoked`, read with the decisions) and of the handle and the link the creator typed; never from
 * what the screen remembers. A visit opens nothing (D95, E14-Q2).
 */
export function checkZoneOf(
  line: CreatorVerificationLine | null,
  identifiers: { handle: string | null; profileUrl: string | null },
  now: Date,
  revoked = false,
): CheckZone {
  const ownership = line === null ? null : levelRowOf(line, "account_verified");
  if (
    revoked ||
    (ownership !== null &&
      (ownership.badge !== null ||
        ownership.request?.kind === "requested" ||
        ownership.request?.kind === "refused"))
  ) {
    return { kind: "followUp" };
  }
  if (ownership?.request?.kind === "started" && line !== null) {
    const request = ownership.request.request;
    if (!isLive(request.code, now)) {
      return { kind: "expired", request };
    }
    const audience = audienceDraftOf(line);
    return {
      kind: "code",
      request,
      code: request.code,
      audience,
      pieces: audience === null ? [] : activePiecesOf(audience),
    };
  }
  const missing = missingIdentifierOf(identifiers);
  if (missing !== null) {
    return { kind: "identify", missing };
  }
  return { kind: "affirm", previous: ownership?.request ?? null };
}

/**
 * The status of a network before the sending (B §7; E14-Q9 amended), in words and a neutral icon, never `badge-check`
 * nor blue (08 RG6, RG13): `toRequest` does not hold the sending back; `ready` with the screenshots deposited (0: «
 * Prêt, sans capture »); `codeExpired`; `captureFailed`, a screenshot the service did not take. Null once a badge is
 * shown or the ownership sent: the forms of « Mes vérifications » say the rest (F4).
 */
export type NetworkCheck =
  | { kind: "toRequest" }
  | { kind: "ready"; captures: number }
  | { kind: "codeExpired" }
  | { kind: "captureFailed" };

export function networkCheckOf(
  zone: CheckZone,
  captureFailed: boolean,
): NetworkCheck | null {
  switch (zone.kind) {
    case "followUp":
      return null;
    case "identify":
    case "affirm":
      return { kind: "toRequest" };
    case "expired":
      return { kind: "codeExpired" };
    case "code":
      return captureFailed
        ? { kind: "captureFailed" }
        : { kind: "ready", captures: zone.pieces.length };
  }
}

/**
 * The requests the one click sends with the profile (G1; A §7, line 11): the ownership of every line whose draft holds
 * a live code, and the audience of every line whose draft holds a screenshot, distinct. A request sent or decided is
 * never among them (RG14); the API checks each and refuses all if one cannot go (G6).
 */
export function submissionRequestIdsOf(
  lines: readonly CreatorVerificationLine[],
  now: Date,
): string[] {
  const ids: string[] = [];
  for (const line of lines) {
    const ownership = levelRowOf(line, "account_verified").request;
    if (
      ownership?.kind === "started" &&
      isLive(ownership.request.code, now) &&
      !ids.includes(ownership.request.id)
    ) {
      ids.push(ownership.request.id);
    }
    const audience = audienceDraftOf(line);
    if (
      audience !== null &&
      activePiecesOf(audience).length > 0 &&
      !ids.includes(audience.id)
    ) {
      ids.push(audience.id);
    }
  }
  return ids;
}

/** Whether a « Compte vérifié » stands on one of the networks: the one sentence of trust that may be written (RG16). */
export function hasEstablishedOwnership(
  lines: readonly CreatorVerificationLine[],
): boolean {
  return lines.some(isOwnershipEstablished);
}

/** One line of « Ce qui part avec votre profil » (C07): the network, its line in the address, its status. */
export type PublishContent = {
  networkCode: string;
  /** The line that speaks for the network (the main one, else the first): its page is where the status is changed. */
  lineId: string;
  check: NetworkCheck;
};

/**
 * What goes with the profile, network by network, in the order of the lines (B §7): every network that still has a
 * status before the sending; a network whose badge stands or whose ownership is sent says nothing here.
 */
export function publishContentsOf(
  networkLines: readonly {
    id: string;
    networkCode: string;
    isPrimary: boolean;
    handle: string | null;
    profileUrl: string | null;
  }[],
  verificationLines: readonly CreatorVerificationLine[],
  failedNetworks: ReadonlySet<string>,
  now: Date,
): PublishContent[] {
  const contents: PublishContent[] = [];
  for (const networkCode of new Set(
    networkLines.map((line) => line.networkCode),
  )) {
    const ofNetwork = networkLines.filter(
      (line) => line.networkCode === networkCode,
    );
    const host = ofNetwork.find((line) => line.isPrimary) ?? ofNetwork[0];
    if (host === undefined) {
      continue;
    }
    const check = networkCheckOf(
      checkZoneOf(
        verificationLines.find((line) => line.networkCode === networkCode) ??
          null,
        host,
        now,
      ),
      failedNetworks.has(networkCode),
    );
    if (check !== null) {
      contents.push({ networkCode, lineId: host.id, check });
    }
  }
  return contents;
}

/** Where « Corriger » gives the focus on the page of the network: the control that answers the refusal. */
export type CheckControl = "getCode" | "renew" | "captures" | "zone";

/** The id of a control of the verification zone of a line, for the focus that a refusal or a missing field leads to. */
export function checkControlIdOf(
  lineId: string,
  control: CheckControl,
): string {
  return `creator-network-${lineId}-check-${control}`;
}

/** The selector the focus goes to once the page is drawn: the screenshots' one is their button « Ajouter ». */
export function checkControlSelectorOf(
  lineId: string,
  control: CheckControl,
): string {
  const id = `#${checkControlIdOf(lineId, control)}`;
  return control === "captures" ? `${id} input[type="file"] + button` : id;
}

/**
 * One refusal of an all-or-nothing answer, as the block says it (B §7, G6): the network it belongs to (null when the
 * request is no longer among the lines read), the key of its message in `verification` (D95, RG57: no new regulatory
 * text) and the control that answers it.
 */
export type RefusalLine = {
  requestId: string;
  networkCode: string | null;
  messageKey:
    | "verif.request.expired"
    | "failure.missingEvidence"
    | "failure.notDraft"
    | "failure.ownershipPrerequisite";
  control: CheckControl;
};

const REFUSAL_OF: Readonly<
  Record<
    SubmitCreatorProfileResponse["refusals"][number]["code"],
    Pick<RefusalLine, "messageKey" | "control">
  >
> = {
  code_expired: { messageKey: "verif.request.expired", control: "renew" },
  missing_evidence: {
    messageKey: "failure.missingEvidence",
    control: "captures",
  },
  request_not_draft: { messageKey: "failure.notDraft", control: "zone" },
  ownership_prerequisite: {
    messageKey: "failure.ownershipPrerequisite",
    control: "getCode",
  },
};

/** The refusals of the answer, in its order, each with its network as the lines read before the click name it. */
export function refusalLinesOf(
  refusals: SubmitCreatorProfileResponse["refusals"],
  lines: readonly CreatorVerificationLine[],
): RefusalLine[] {
  return refusals.map(({ requestId, code }) => ({
    requestId,
    networkCode:
      lines.find((line) =>
        line.requests.some((request) => request.id === requestId),
      )?.networkCode ?? null,
    ...REFUSAL_OF[code],
  }));
}

/** The confirmation that follows a sending: with the requests, and whether the profile waits for an ownership (G5). */
export type SentView = {
  withRequests: boolean;
  /** No « Compte vérifié » stood at the click: the profile is read once an ownership is confirmed (A §7). */
  awaitsOwnership: boolean;
};

export function sentViewOf(
  requestIds: readonly string[],
  lines: readonly CreatorVerificationLine[],
): SentView {
  return {
    withRequests: requestIds.length > 0,
    awaitsOwnership: !hasEstablishedOwnership(lines),
  };
}
