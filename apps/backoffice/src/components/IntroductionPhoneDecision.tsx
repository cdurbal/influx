"use client";

// The decision of an introduction of queue 8 on a phone (D58, P13; docs/mvp/17b §1.7; jalons/l4k/vues-telephone.md §2, §3;
// L4K-08): a bar fixed at the foot of the window, « Valider » and « Refuser avec motif », and a full-screen sheet for each
// gesture, so that nothing is decided at the first touch. Opening the entry took it in charge (C1); « Rendre la main » and
// the reassignment stay at the workstation. An approval that reveals goes through the sheet of the reveal (the recap
// names no one, EC-L4K-B-1) and, when the API asks it, the fresh identity R, which only that gesture needs. It only draws:
// what is decided, and by whom, is the base's; no amount, no rate, never an e-mail nor a telephone (D46, D48).
import type { IntroductionCase } from "@influx/contracts/backoffice-introductions";
import { useRef, useState } from "react";
import { messages } from "@/messages/fr";
import { ReauthForm } from "./ActionFeedback";
import { ErrorNotice } from "./ErrorNotice";
import {
  IntroductionRejectPicker,
  type ReasonsState,
  type RevealStep,
} from "./IntroductionReviewDecision";
import { PhoneSheet } from "./PhoneSheet";
import { phoneRevealLines } from "./phone-view";
import { PHONE_BAR_CLASSES, PHONE_BAR_SPACER_CLASSES } from "./phone-classes";
import { Button } from "./ui/Button";
import { Notice } from "./ui/Notice";
import { PropertyList } from "./ui/PropertyList";
import type { Draft, Problem } from "./verification-decision-view";

const t = messages.phone;
const review = messages.introductionReview.decision;

type Sheet = "validate" | "reject" | null;

export function IntroductionPhoneDecision({
  file,
  reveals,
  reveal,
  draft,
  reasons,
  reasonCode,
  problem,
  busy,
  onValidate,
  onReveal,
  onRevealBack,
  onRevealConfirm,
  onDraft,
  onReason,
  onReject,
}: {
  file: IntroductionCase;
  /** The parties sought each other: approving reveals (RG43). */
  reveals: boolean;
  /** The step of the reveal's sheet, null while it is closed. */
  reveal: RevealStep | null;
  draft: Draft;
  reasons: ReasonsState;
  reasonCode: string | null;
  problem: Problem | null;
  /** A request runs: the sheets stay and the buttons wait. */
  busy: boolean;
  /** « Je valide »: the approval that reveals nothing. */
  onValidate: () => void;
  /** « Valider et révéler »: opens the sheet of the reveal. */
  onReveal: () => void;
  onRevealBack: () => void;
  /** « Je confirme la révélation », and the end of the fresh R. */
  onRevealConfirm: () => void;
  onDraft: (next: Draft) => void;
  onReason: (next: string | null) => void;
  onReject: () => void;
}) {
  const [sheet, setSheet] = useState<Sheet>(null);
  const validateBack = useRef<HTMLButtonElement>(null);
  const revealBack = useRef<HTMLButtonElement>(null);
  const closeSheet = () => setSheet(null);
  return (
    <>
      <div className={PHONE_BAR_SPACER_CLASSES} aria-hidden="true" />
      {sheet === null && reveal === null && problem !== null ? (
        <ErrorNotice>{problem.text}</ErrorNotice>
      ) : null}
      <div
        role="group"
        aria-label={t.entry.decision}
        data-phone-bar=""
        className={PHONE_BAR_CLASSES}
      >
        <Button
          size="lg"
          onClick={() => {
            if (!busy) {
              if (reveals) {
                onReveal();
              } else {
                setSheet("validate");
              }
            }
          }}
        >
          {reveals ? t.entry.validateReveal : t.entry.validate}
        </Button>
        <Button
          size="lg"
          variant="secondary"
          onClick={() => {
            if (!busy) {
              setSheet("reject");
            }
          }}
        >
          {t.entry.reject}
        </Button>
      </div>

      <PhoneSheet
        open={sheet === "validate"}
        onClose={closeSheet}
        title={t.validate.title}
        dismissible={!busy}
        initialFocus={validateBack}
        data-phone-sheet="validate"
        actions={
          <>
            <Button
              ref={validateBack}
              size="lg"
              variant="secondary"
              onClick={closeSheet}
            >
              {t.validate.back}
            </Button>
            <Button
              size="lg"
              busy={busy}
              busyLabel={t.validate.busy}
              onClick={() => {
                if (!busy) {
                  onValidate();
                }
              }}
            >
              {t.validate.confirm}
            </Button>
          </>
        }
      >
        <p className="text-sm text-text-secondary">{t.validate.lead}</p>
        {problem === null ? null : <ErrorNotice>{problem.text}</ErrorNotice>}
      </PhoneSheet>

      <PhoneSheet
        open={sheet === "reject"}
        onClose={closeSheet}
        title={t.reject.title}
        dismissible={!busy}
        data-phone-sheet="reject"
      >
        <IntroductionRejectPicker
          file={file}
          reasons={reasons}
          reasonCode={reasonCode}
          draft={draft}
          problem={problem}
          busy={busy}
          large
          onReason={onReason}
          onDraft={onDraft}
          onReject={onReject}
          onCancel={closeSheet}
        />
      </PhoneSheet>

      <PhoneSheet
        open={reveal !== null}
        onClose={onRevealBack}
        title={t.reveal.title}
        dismissible={!busy}
        initialFocus={reveal === "confirm" ? revealBack : undefined}
        data-phone-sheet="reveal"
        actions={
          reveal === "confirm" ? (
            <>
              <Button
                ref={revealBack}
                size="lg"
                variant="secondary"
                onClick={onRevealBack}
              >
                {t.reveal.back}
              </Button>
              <Button
                size="lg"
                variant="danger"
                busy={busy}
                busyLabel={t.reveal.busy}
                onClick={() => {
                  if (!busy) {
                    onRevealConfirm();
                  }
                }}
              >
                {t.reveal.confirm}
              </Button>
            </>
          ) : undefined
        }
      >
        {problem === null ? null : <ErrorNotice>{problem.text}</ErrorNotice>}
        <Notice tone="warning">{review.reveal.irreversible}</Notice>
        {reveal === "reauth" ? (
          <ReauthForm
            onConfirmed={onRevealConfirm}
            onCancelled={onRevealBack}
            fieldWidth={undefined}
            large
          />
        ) : (
          <>
            <p className="text-sm text-text-secondary">{t.reveal.noNames}</p>
            <PropertyList size="sm" items={phoneRevealLines(file)} />
          </>
        )}
      </PhoneSheet>
    </>
  );
}
