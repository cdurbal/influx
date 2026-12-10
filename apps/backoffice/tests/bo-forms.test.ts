// RUC-T2 (archives/jalons/ruc/02.md; 17b §4.3, §2.5; 02a C18 to C27, "BO"): the forms and the choices of the
// backoffice. The twins in their backoffice density, the three reason pickers on them (a closed list
// of radios, the message under the reason picked, what the member can do next, a typed reason before
// any refusal) and the identity outside every form (U41). Server rendering, no browser: the keyboard,
// the focus and ‹Échap› are looked at in apps/web/e2e (backoffice-queue.spec.ts).
import type { ReviewReason } from "@influx/contracts/backoffice-queues";
import { INTERVENTION_REASON_CODES } from "@influx/contracts/campaign-review";
import type { VerificationReasonRow } from "@influx/contracts/verification";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ActionFeedback } from "../src/components/ActionFeedback";
import { BoReasonPicker } from "../src/components/BoReasonPicker";
import { CampaignActReason } from "../src/components/CampaignActReason";
import { EMPTY_DRAFT, rejectCheck } from "../src/components/queue-review-view";
import { disclosureSummaryClasses } from "../src/components/ui/disclosure-classes";
import {
  memberChoiceInputClasses,
  memberControlClasses,
  memberTextAreaClasses,
} from "../src/components/ui/field-classes";
import { segmentClasses } from "../src/components/ui/segmented-control-classes";
import { TAG_CLASSES } from "../src/components/ui/tag-picker-classes";
import type { Action } from "../src/components/use-action";
import { VerificationReasonPicker } from "../src/components/VerificationReasonPicker";
import {
  EMPTY_DRAFT as EMPTY_VERIFICATION_DRAFT,
  rejectCheck as verificationRejectCheck,
} from "../src/components/verification-decision-view";
import { messages } from "../src/messages/fr";

const queue = messages.queueReview.decision;
const verification = messages.verificationReview.decision;
const brand = messages.verificationReview.brand.decision;
const acts = messages.campaignRecord.actions;
const TOKEN = "a".repeat(64);
const none = () => {};

const REASONS: ReviewReason[] = [
  {
    code: "presentation_insufficient",
    position: 2,
    requiresMemberMessage: false,
    message: "Votre presentation ne permet pas de comprendre.",
    nextStep: "Completez la presentation.",
  },
  {
    code: "logo_non_compliant",
    position: 3,
    requiresMemberMessage: false,
    message: "Votre logo ne convient pas.",
    nextStep: "Changez le logo.",
  },
  {
    code: "other",
    position: 8,
    requiresMemberMessage: true,
    message: "Le message de INFLUXX :",
    nextStep: "Corrigez.",
  },
];

const VERIFICATION_REASONS: VerificationReasonRow[] = [
  {
    code: "minor",
    position: 1,
    requiresMemberMessage: false,
    escalatesToAdmin: true,
    purgesEvidence: true,
    message: "Le service est reserve aux personnes majeures.",
    nextStep: null,
  },
  {
    code: "other",
    position: 2,
    requiresMemberMessage: true,
    escalatesToAdmin: false,
    purgesEvidence: false,
    message: "Le message de INFLUXX :",
    nextStep: "Deposez une nouvelle demande.",
  },
];

type Picker = Parameters<typeof BoReasonPicker>[0];

function picker(changes: Partial<Picker> = {}): string {
  return renderToStaticMarkup(
    createElement(BoReasonPicker, {
      reasons: REASONS,
      draft: EMPTY_DRAFT,
      problem: null,
      busy: false,
      onChange: none,
      onConfirm: none,
      onCancel: none,
      ...changes,
    }),
  );
}

type VerificationPicker = Parameters<typeof VerificationReasonPicker>[0];

function verificationPicker(changes: Partial<VerificationPicker> = {}): string {
  return renderToStaticMarkup(
    createElement(VerificationReasonPicker, {
      reasons: VERIFICATION_REASONS,
      draft: EMPTY_VERIFICATION_DRAFT,
      problem: null,
      busy: false,
      onChange: none,
      onConfirm: none,
      onCancel: none,
      ...changes,
    }),
  );
}

function actReason(
  changes: Partial<Parameters<typeof CampaignActReason>[0]> = {},
): string {
  return renderToStaticMarkup(
    createElement(CampaignActReason, {
      reasonCode: null,
      comment: "",
      problem: null,
      onReason: none,
      onComment: none,
      ...changes,
    }),
  );
}

/** The opening tags of an element of the markup, as written. */
function tagsOf(markup: string, element: string): string[] {
  return markup.match(new RegExp(`<${element}(?=[ />])[^>]*>`, "g")) ?? [];
}

const radiosOf = (markup: string) =>
  tagsOf(markup, "input").filter((tag) => tag.includes('type="radio"'));

const attributeOf = (tag: string, name: string) =>
  new RegExp(` ${name}="([^"]*)"`).exec(tag)?.[1];

/** The markup between the radio of `code` and the next one: its label and its note. */
function rowOf(markup: string, code: string): string {
  const start = markup.indexOf(`value="${code}"`);
  const next = markup.indexOf('type="radio"', start);
  return markup.slice(start, next === -1 ? markup.length : next);
}

/** The text of the element whose id is `id`. */
function textOfId(markup: string, id: string): string {
  const at = markup.indexOf(`id="${id}"`);
  const close = markup.indexOf("</p>", at);
  return markup.slice(markup.indexOf(">", at) + 1, close);
}

describe("RUC-T2: the forms and the choices of the backoffice (02a, BO)", () => {
  it("draws a control of 28 px, a text area of 48 px at least and a box of 18 px, in 14 px", () => {
    expect(memberControlClasses(false)).toContain("h-(--size-bo-control)");
    expect(memberControlClasses(false)).toContain("text-sm");
    expect(memberTextAreaClasses(false)).toContain("min-h-(--size-input)");
    expect(memberTextAreaClasses(false)).not.toContain("--size-textarea");
    expect(memberChoiceInputClasses()).toContain(
      "size-(--size-bo-choice-dense)",
    );
    expect(memberControlClasses(true)).toContain("border-border-error");
  });

  it("draws segments and tags of 32 px and a summary of 28 px", () => {
    expect(segmentClasses("views", false)).toContain("min-h-(--size-chip)");
    expect(TAG_CLASSES).toContain("min-h-(--size-chip)");
    expect(disclosureSummaryClasses("change")).toContain(
      "min-h-(--size-bo-control)",
    );
  });
});

describe("RUC-T2: the typed reason pickers (17b §4.3)", () => {
  it("shows the closed list as radios the agent sees whole, never a drop-down", () => {
    const markup = picker();
    expect(radiosOf(markup).map((tag) => attributeOf(tag, "value"))).toEqual(
      REASONS.map((reason) => reason.code),
    );
    expect(markup).toContain('role="radiogroup"');
    expect(markup).toContain(queue.reasonLegend);
    expect(markup).not.toContain("<select");
    expect(markup).not.toContain(' checked=""');
  });

  it("writes the message and what the brand can do next under the reason picked, and nowhere else", () => {
    const markup = picker({
      draft: { ...EMPTY_DRAFT, reasonCode: "presentation_insufficient" },
    });
    const row = rowOf(markup, "presentation_insufficient");
    expect(row).toContain(queue.messageToBrand);
    expect(row).toContain("Votre presentation ne permet pas de comprendre.");
    expect(row).toContain(`${queue.nextStep} Completez la presentation.`);
    expect(markup.split(queue.messageToBrand)).toHaveLength(2);
    expect(picker()).not.toContain(queue.messageToBrand);
  });

  it("gives every row its note, empty but for the reason picked, so that no radio is drawn anew", () => {
    // The shape of a row: its column, its label, then its note, picked or not.
    const shape = (markup: string) =>
      [...markup.matchAll(/<\/label><p id="[^"]*-option-\d+-help"/g)].length;
    expect(shape(picker())).toBe(REASONS.length);
    expect(
      shape(picker({ draft: { ...EMPTY_DRAFT, reasonCode: "other" } })),
    ).toBe(REASONS.length);
    for (const radio of radiosOf(picker())) {
      expect(attributeOf(radio, "aria-describedby")).toMatch(/-help$/);
    }
  });

  it("refuses nothing without a typed reason, and ties that refusal to the group", () => {
    const check = rejectCheck(EMPTY_DRAFT, REASONS, TOKEN);
    expect(check).toMatchObject({ ok: false, field: "reason" });
    expect(
      verificationRejectCheck(
        EMPTY_VERIFICATION_DRAFT,
        VERIFICATION_REASONS,
        TOKEN,
      ),
    ).toMatchObject({ ok: false, problem: { field: "reason" } });
    const markup = picker({
      problem: { field: "reason", text: queue.reasonRequired },
    });
    const group = tagsOf(markup, "fieldset")[0] ?? "";
    expect(group).toContain('aria-invalid="true"');
    const errorId = (attributeOf(group, "aria-describedby") ?? "")
      .split(" ")
      .find((id) => id.endsWith("-error"));
    expect(textOfId(markup, errorId ?? "missing")).toContain(
      queue.reasonRequired,
    );
  });

  it("asks « Autre » for the agent's own text, empty at first, its help, count and error tied to it", () => {
    expect(
      tagsOf(
        picker({
          draft: { ...EMPTY_DRAFT, reasonCode: "logo_non_compliant" },
        }),
        "textarea",
      ),
    ).toEqual([]);
    const markup = picker({
      draft: { ...EMPTY_DRAFT, reasonCode: "other" },
      problem: { field: "memberMessage", text: queue.otherTooShort },
    });
    const area = tagsOf(markup, "textarea")[0] ?? "";
    expect(area).toContain('aria-invalid="true"');
    expect(markup).toContain(`${area}</textarea>`);
    const described = (attributeOf(area, "aria-describedby") ?? "").split(" ");
    expect(described.map((id) => id.slice(id.lastIndexOf("-") + 1))).toEqual([
      "help",
      "counter",
      "error",
    ]);
    expect(textOfId(markup, described[0] ?? "")).toBe(queue.otherMessageHelp);
    expect(textOfId(markup, described[1] ?? "")).toBe(
      queue.otherCount(0, 500, 20),
    );
    expect(textOfId(markup, described[2] ?? "")).toContain(queue.otherTooShort);
  });

  it("speaks to the creator or the brand, and says what the reason does besides", () => {
    const draft = {
      ...EMPTY_VERIFICATION_DRAFT,
      reasonCode: "minor" as const,
    };
    const row = rowOf(verificationPicker({ draft }), "minor");
    for (const words of [
      verification.messageToCreator,
      `${verification.nextStep} ${verification.nextStepNone}`,
      verification.escalates,
      verification.purges,
    ]) {
      expect(row).toContain(words);
    }
    const forBrand = rowOf(
      verificationPicker({ draft, who: "brand" }),
      "minor",
    );
    expect(forBrand).toContain(brand.messageToBrand);
    expect(forBrand).toContain(brand.nextStep);
  });

  it("keeps the confirmation of the stop, its box refused in words tied to it", () => {
    const markup = verificationPicker({
      draft: { ...EMPTY_VERIFICATION_DRAFT, reasonCode: "minor" },
      problem: { field: "stop", text: verification.stopRequired },
    });
    const box =
      tagsOf(markup, "input").find((tag) => tag.includes('type="checkbox"')) ??
      "";
    expect(box).toContain('aria-invalid="true"');
    expect(box).not.toContain(' checked=""');
    expect(
      textOfId(markup, attributeOf(box, "aria-describedby") ?? "missing"),
    ).toContain(verification.stopRequired);
  });

  it("draws the four reasons of an act on a campaign, and its comment refused under it", () => {
    const markup = actReason({
      reasonCode: "other",
      problem: { field: "comment", text: "Commentaire obligatoire." },
    });
    expect(radiosOf(markup).map((tag) => attributeOf(tag, "value"))).toEqual([
      ...INTERVENTION_REASON_CODES,
    ]);
    expect(markup).toContain(acts.reasonLegend);
    const area = tagsOf(markup, "textarea")[0] ?? "";
    const errorId = (attributeOf(area, "aria-describedby") ?? "")
      .split(" ")
      .at(-1);
    expect(textOfId(markup, errorId ?? "")).toContain(
      "Commentaire obligatoire.",
    );
    const ids = [...markup.matchAll(/ id="([^"]+)"/g)].map((match) => match[1]);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("RUC-T2: the identity outside every form (U41)", () => {
  const action: Action = {
    busy: false,
    error: null,
    reauth: true,
    run: async () => {},
    reauthConfirmed: none,
    reauthCancelled: none,
    clear: none,
  };

  it("confirms it in a group, one panel under the gesture: never a form nor a submit, its controls kept", () => {
    const markup = renderToStaticMarkup(
      createElement(ActionFeedback, { action }),
    );
    expect(markup).toMatch(/^<div role="group" aria-labelledby="/);
    expect(markup).not.toContain("<form");
    expect(markup).not.toContain('type="submit"');
    expect(tagsOf(markup, "button")).toHaveLength(2);
    expect(markup).not.toContain("rounded-card");
    const inputs = tagsOf(markup, "input");
    expect(
      inputs.map((tag) => [
        attributeOf(tag, "type"),
        attributeOf(tag, "autoComplete") ?? attributeOf(tag, "autocomplete"),
        attributeOf(tag, "value"),
      ]),
    ).toEqual([
      ["password", "current-password", ""],
      ["text", "one-time-code", ""],
    ]);
  });

  it("puts no name and no @ in a field of a decision: the radios hold reason codes, the texts start empty", () => {
    const markups = [
      picker({ draft: { ...EMPTY_DRAFT, reasonCode: "other" } }),
      verificationPicker({
        draft: { ...EMPTY_VERIFICATION_DRAFT, reasonCode: "other" },
      }),
      actReason(),
    ];
    for (const markup of markups) {
      for (const tag of tagsOf(markup, "input")) {
        expect(attributeOf(tag, "value") ?? "").toMatch(/^[a-z_]*$/);
      }
      expect(markup).toMatch(/<textarea [^>]*><\/textarea>/);
      expect(markup).not.toContain("@");
    }
  });
});
