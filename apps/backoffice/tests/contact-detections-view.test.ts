// The detections of a contact and the event alerts, in words (12 RG45 to RG50; 17b §3.4.b; 03 C(26); L4H-10).
// A detection is worded by its type and its position, never by a copy of the text it covers, and nothing is masked.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type {
  DetectionRow,
  EventAlertRow,
} from "@influx/contracts/backoffice-safety";
import { MessageDetections } from "../src/components/ContactDetections";
import {
  ALERT_COMMENT_MAX,
  CLOSURE_OPTIONS,
  DETECTION_MESSAGES_MAX,
  REVIEW_OPTIONS,
  alertClosedWords,
  alertDecisionLink,
  alertSubjectOf,
  alertTitle,
  closureCheck,
  closureFailureWords,
  despiteCountOf,
  detectableIds,
  detectionLine,
  detectionMessagesOf,
  failureWords,
  listRowsOf,
  messagePlacesOf,
  positionWords,
  reviewedRow,
  reviewedWords,
  sortedDetections,
  toClassify,
  typeWords,
  warningWords,
} from "../src/components/contact-detections-view";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: () => {}, push: () => {} }),
}));

let counter = 0;
function detection(over: Partial<DetectionRow> = {}): DetectionRow {
  counter += 1;
  return {
    id: `00000000-0000-4000-8000-${String(counter).padStart(12, "0")}`,
    type: "phone",
    matchStart: 11,
    matchEnd: 31,
    detectorVersion: "v1",
    warnedBeforeSend: true,
    sentDespiteWarning: false,
    detectedAt: "2026-05-05T09:42:00.000Z",
    review: null,
    ...over,
  };
}

function alert(over: Partial<EventAlertRow> = {}): EventAlertRow {
  counter += 1;
  return {
    id: `00000000-0000-4000-8000-${String(counter).padStart(12, "0")}`,
    alertCode: "AL9",
    subjectType: "message",
    subjectId: `11111111-0000-4000-8000-${String(counter).padStart(12, "0")}`,
    openedAt: "2026-05-05T09:42:00.000Z",
    acknowledgedBy: null,
    acknowledgedAt: null,
    closedByDecisionOnly: true,
    conversationId: null,
    introductionReference: null,
    messageChannel: null,
    creatorAccountId: null,
    ...over,
  };
}

describe("L4H-10: a detection in words (RG45, C(26))", () => {
  it("words the type and the position, the first character being the first", () => {
    expect(typeWords("phone")).toBe("numéro de téléphone");
    expect(typeWords("iban")).toBe("IBAN");
    expect(typeWords("unknown_type")).toBe("unknown_type");
    expect(positionWords({ matchStart: 11, matchEnd: 31 })).toBe(
      "caractères 12 à 31",
    );
    expect(positionWords({ matchStart: 0, matchEnd: 1 })).toBe("caractère 1");
    expect(detectionLine(detection())).toBe(
      "numéro de téléphone, caractères 12 à 31",
    );
  });

  it("says what the author was told, and whether he sent despite it (RG47)", () => {
    expect(
      warningWords({ warnedBeforeSend: true, sentDespiteWarning: true }),
    ).toBe("Envoyé malgré l’avertissement");
    expect(
      warningWords({ warnedBeforeSend: true, sentDespiteWarning: false }),
    ).toBe("Averti avant l’envoi");
    expect(
      warningWords({ warnedBeforeSend: false, sentDespiteWarning: false }),
    ).toBe("Sans avertissement avant l’envoi");
  });

  it("offers the three classifications and words a classified detection", () => {
    expect(REVIEW_OPTIONS.map((option) => option.value)).toEqual([
      "legitimate",
      "circumvention_suspected",
      "false_positive",
    ]);
    expect(reviewedWords(null, () => "x")).toBeNull();
    const reviewed = reviewedRow(
      detection(),
      "false_positive",
      "2026-05-06T10:00:00.000Z",
    );
    expect(reviewed.review?.outcome).toBe("false_positive");
    expect(reviewedWords(reviewed.review, () => "06/05/2026")).toBe(
      "Classé « Faux positif » le 06/05/2026",
    );
  });

  it("says when the last classification closed the AL9", () => {
    expect(alertClosedWords(null)).toBeNull();
    expect(alertClosedWords("traitee")).toContain("AL9");
    expect(alertClosedWords("faux_positif")).toContain("faux positif");
    expect(alertClosedWords("other")).toBeNull();
  });
});

describe("L4H-10: the order and the list (RG47)", () => {
  it("puts the ones sent despite the warning first, then the oldest", () => {
    const old = detection({ detectedAt: "2026-05-01T00:00:00.000Z" });
    const recent = detection({ detectedAt: "2026-05-04T00:00:00.000Z" });
    const despite = detection({
      detectedAt: "2026-05-05T00:00:00.000Z",
      sentDespiteWarning: true,
    });
    expect(sortedDetections([recent, despite, old])).toEqual([
      despite,
      old,
      recent,
    ]);
  });

  it("keeps only the unclassified ones and counts those sent despite the warning", () => {
    const open = detection({ sentDespiteWarning: true });
    const done = reviewedRow(
      detection(),
      "legitimate",
      "2026-05-06T10:00:00.000Z",
    );
    expect(toClassify([done, open])).toEqual([open]);
    expect(despiteCountOf([done, open])).toBe(1);
  });

  it("lists the detections to classify of every message read, the ones sent despite the warning first", () => {
    const first = detection({ detectedAt: "2026-05-01T00:00:00.000Z" });
    const second = detection({
      detectedAt: "2026-05-03T00:00:00.000Z",
      sentDespiteWarning: true,
    });
    const done = reviewedRow(
      detection(),
      "legitimate",
      "2026-05-06T10:00:00.000Z",
    );
    const rows = listRowsOf([
      { messageId: "m1", detections: [first, done] },
      { messageId: "m2", detections: [second] },
    ]);
    expect(rows.map((row) => [row.id, row.messageId])).toEqual([
      [second.id, "m2"],
      [first.id, "m1"],
    ]);
  });

  it("derives the messages of the list from the open AL9, once each and bounded", () => {
    const one = alert();
    const again = alert({ subjectId: one.subjectId });
    const other = alert({ alertCode: "AL11", subjectType: "report" });
    expect(detectionMessagesOf([one, again, other])).toEqual({
      ids: [one.subjectId],
      capped: false,
    });
    const many = Array.from({ length: DETECTION_MESSAGES_MAX + 3 }, () =>
      alert(),
    );
    const read = detectionMessagesOf(many);
    expect(read.ids).toHaveLength(DETECTION_MESSAGES_MAX);
    expect(read.capped).toBe(true);
  });
});

describe("L4HU-B1: the list names the thread of each detection", () => {
  const THREAD = "5c3a8d20-7b11-4e6f-9a02-1d4c6b8e0f33";

  it("reads the place of each open AL9 from its identifiers: thread, reference and space", () => {
    const placed = alert({
      conversationId: THREAD,
      introductionReference: "MER-2026-0042",
      messageChannel: "advertiser_private",
    });
    const unplaced = alert();
    const report = alert({
      alertCode: "AL11",
      subjectType: "report",
      conversationId: THREAD,
    });
    expect(messagePlacesOf([placed, unplaced, report])).toEqual({
      [placed.subjectId]: {
        conversationId: THREAD,
        introductionReference: "MER-2026-0042",
        channel: "advertiser_private",
      },
    });
  });

  it("gives each line the reference and the address ending on its message, in the space it was written in", () => {
    const first = detection({ sentDespiteWarning: true });
    const second = detection();
    const message = "11111111-0000-4000-8000-000000000001";
    const lone = "11111111-0000-4000-8000-000000000002";
    const rows = listRowsOf(
      [
        { messageId: message, detections: [first, second] },
        { messageId: lone, detections: [detection()] },
      ],
      {
        [message]: {
          conversationId: THREAD,
          introductionReference: "MER-2026-0042",
          channel: "creator_private",
        },
      },
    );
    const placed = rows.filter((row) => row.messageId === message);
    expect(placed).toHaveLength(2);
    // the order of the line is unchanged: the one sent despite the warning stays first
    expect(placed[0]?.id).toBe(first.id);
    for (const row of placed) {
      expect(row.thread).toEqual({
        reference: "MER-2026-0042",
        href: `/conversations/${THREAD}/createur#message-${message}`,
      });
    }
    expect(rows.find((row) => row.messageId === lone)?.thread).toBeNull();
  });
});

describe("L4HU-J1: an alert names its subject and opens the thread", () => {
  const THREAD = "5c3a8d20-7b11-4e6f-9a02-1d4c6b8e0f33";
  const BLOCK = "a1b2c3d4-0000-4000-8000-000000000009";

  it("says « Blocage · MER-… » for AL75, linked to the common thread, with no truncated identifier", () => {
    const subject = alertSubjectOf(
      alert({
        alertCode: "AL75",
        subjectType: "party_block",
        subjectId: BLOCK,
        closedByDecisionOnly: false,
        conversationId: THREAD,
        introductionReference: "MER-2026-0042",
        messageChannel: "common",
      }),
    );
    expect(subject).toEqual({
      text: "Blocage · MER-2026-0042",
      href: `/conversations/${THREAD}`,
    });
    expect(subject.text).not.toContain("a1b2c3d4");
  });

  it("says « Chaîne d’audit » for AL36 and links nothing; a block without thread links nothing either", () => {
    expect(
      alertSubjectOf(
        alert({
          alertCode: "AL36",
          subjectType: "chain_check",
          subjectId: "42",
          closedByDecisionOnly: false,
        }),
      ),
    ).toEqual({ text: "Chaîne d’audit", href: null });
    expect(
      alertSubjectOf(
        alert({
          alertCode: "AL75",
          subjectType: "party_block",
          subjectId: BLOCK,
          closedByDecisionOnly: false,
        }),
      ),
    ).toEqual({ text: "Blocage", href: null });
  });

  it("opens the message of an AL9 in its own space", () => {
    const row = alert({
      conversationId: THREAD,
      introductionReference: "MER-2026-0042",
      messageChannel: "advertiser_private",
    });
    expect(alertSubjectOf(row)).toEqual({
      text: "Message · MER-2026-0042",
      href: `/conversations/${THREAD}/marque#message-${row.subjectId}`,
    });
  });
});

describe("L4H-10: the messages of a thread asked for (RG49)", () => {
  const held = [
    { messageId: "a", kind: "member", author: "advertiser" },
    { messageId: "b", kind: "member", author: "creator" },
    { messageId: "c", kind: "member", author: "agent" },
    { messageId: "d", kind: "system", author: null },
    { messageId: "e", kind: "member", author: null },
  ] as const;

  it("asks an agent the messages of the brand and of the creator only", () => {
    expect(detectableIds(held, "agent")).toEqual(["a", "b"]);
  });

  it("asks an administrator the messages of an agent too, never a system message", () => {
    expect(detectableIds(held, "admin")).toEqual(["a", "b", "c"]);
  });
});

describe("L4H-10: the failures in words", () => {
  it("picks the sentence by the code of the answer", () => {
    expect(failureWords({ code: "rate_limited" }, "x")).toContain(
      "Trop de demandes",
    );
    expect(failureWords({ code: "not_found" }, "x")).toContain(
      "pas accessible",
    );
    expect(
      failureWords({ code: "conflict", issues: ["already_reviewed"] }, "x"),
    ).toContain("déjà classée");
    expect(failureWords({ code: "conflict", issues: [] }, "autre")).toBe(
      "autre",
    );
    expect(failureWords({}, "autre")).toBe("autre");
  });

  it("words a refused closure", () => {
    expect(closureFailureWords({ code: "rate_limited" })).toContain(
      "Trop de demandes",
    );
    expect(
      closureFailureWords({
        code: "conflict",
        issues: ["alert_closed_by_decision"],
      }),
    ).toContain("décision");
    expect(closureFailureWords({ code: "conflict", issues: [] })).not.toContain(
      "décision",
    );
    expect(closureFailureWords({ code: "not_found" })).toContain(
      "pas accessible",
    );
    expect(closureFailureWords({})).not.toBe("");
  });
});

describe("L4H-10: the event alerts (RG69, RG70)", () => {
  it("titles an alert by its code, with a neutral title for an unknown one", () => {
    expect(alertTitle("AL75")).toBe("Blocage posé dans un fil");
    expect(alertTitle("AL999")).toBe("Alerte d’événement");
  });

  it("sends AL9 and AL11 to the screen that decides them, and the others nowhere", () => {
    expect(alertDecisionLink(alert())?.href).toBe("/files/detections");
    expect(
      alertDecisionLink(alert({ alertCode: "AL11", subjectType: "report" }))
        ?.href,
    ).toBe("/files/signalements");
    expect(
      alertDecisionLink(
        alert({ alertCode: "AL75", closedByDecisionOnly: false }),
      ),
    ).toBeNull();
  });

  it("offers the five typed reasons", () => {
    expect(CLOSURE_OPTIONS.map((option) => option.code)).toEqual([
      "traitee",
      "sans_suite",
      "faux_positif",
      "doublon",
      "other",
    ]);
  });

  it("requires a reason, and a comment for « Autre »", () => {
    const none = closureCheck(null, "");
    expect(none.ok).toBe(false);
    expect(none.ok === false && none.problem.field).toBe("reason");
    const other = closureCheck("other", "   ");
    expect(other.ok === false && other.problem.field).toBe("comment");
    expect(closureCheck("other", " vu avec le client ")).toEqual({
      ok: true,
      body: { reasonCode: "other", comment: "vu avec le client" },
    });
  });

  it("sends no comment when none was typed, and bounds a long one", () => {
    expect(closureCheck("doublon", "")).toEqual({
      ok: true,
      body: { reasonCode: "doublon" },
    });
    expect(closureCheck("traitee", "note")).toEqual({
      ok: true,
      body: { reasonCode: "traitee", comment: "note" },
    });
    expect(closureCheck("traitee", "x".repeat(ALERT_COMMENT_MAX)).ok).toBe(
      true,
    );
    expect(closureCheck("traitee", "x".repeat(ALERT_COMMENT_MAX + 1)).ok).toBe(
      false,
    );
  });
});

describe("L4H-10: under a message, nothing of the text is copied nor masked", () => {
  const draw = (state: Parameters<typeof MessageDetections>[0]["state"]) =>
    renderToStaticMarkup(
      createElement(MessageDetections, {
        messageId: "00000000-0000-4000-8000-000000000999",
        state,
        onRetry: () => {},
        onReviewed: () => {},
      }),
    );

  it("words the type and the position, the ones sent despite the warning, and offers the three issues", () => {
    const html = draw({
      phase: "ready",
      detections: [detection(), detection({ sentDespiteWarning: true })],
    });
    expect(html).toContain("Coordonnées détectées");
    expect(html).toContain("numéro de téléphone, caractères 12 à 31");
    expect(html).toContain("Envoyé malgré l’avertissement");
    expect(html).toContain('data-detection-review="legitimate"');
    expect(html).toContain('data-detection-review="circumvention_suspected"');
    expect(html).toContain('data-detection-review="false_positive"');
    expect(html).not.toContain("***");
  });

  it("draws nothing while reading, for a message with none, and says a failed read", () => {
    expect(draw(undefined)).toBe("");
    expect(draw({ phase: "loading" })).toBe("");
    expect(draw({ phase: "ready", detections: [] })).toBe("");
    expect(draw({ phase: "failed" })).toContain("Réessayer");
  });

  it("shows a classified detection as such, without the gestures", () => {
    const html = draw({
      phase: "ready",
      detections: [
        reviewedRow(detection(), "legitimate", "2026-05-06T10:00:00.000Z"),
      ],
    });
    expect(html).toContain("Classé « Légitime »");
    expect(html).not.toContain("data-detection-review");
  });
});
