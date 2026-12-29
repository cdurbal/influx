"use client";

// The decisions of an introduction of queue 8 (docs/mvp/13 RG41 to RG47, RG83, RG85; 11 RG92; 15 RG114 to RG116; 17b
// §3.1, §4.3; archives/jalons/l4c/modele.md §6, §7; L4C-06). Column ⑤: the internal comment, « Valider » ‹v› (« Valider et
// révéler » when the parties sought each other), « Refuser avec motif » ‹r› and the sentence « Valider n'est pas
// révéler ». An approval that reveals nothing is sent at once (RG44: no confirmation); one that reveals never goes in
// one gesture: the irreversible dialog first (focus held, ‹Échap› = Revenir), then a fresh R when the API asks it. The
// refusal is the closed list of the origin's reasons, the message the initiator alone reads and whether it is
// correctable. Reassigning an approved introduction is said in the closed column (modele §7: no second factor,
// D84). It only draws: the rules are the database's; no amount, no rate, never an e-mail nor a telephone (D46, D48).
import type {
  IntroductionCase,
  IntroductionReason,
} from "@influx/contracts/backoffice-introductions";
import { INTRODUCTION_DECISION_COMMENT_MAX_LENGTH } from "@influx/contracts/backoffice-introductions";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { messages } from "@/messages/fr";
import { ReauthForm } from "./ActionFeedback";
import {
  reassignIntroductionEntry,
  readIntroductionReassignCandidates,
} from "./backoffice-api";
import { DecisionColumn, type DecisionPanel } from "./DecisionColumn";
import {
  candidateOptions,
  initiatorOf,
  reassignCheck,
  reassignOptions,
  reassignRefusalOf,
  rejectionOptions,
  rejectionPreview,
  type Candidate,
} from "./introduction-decision-view";
import { ReasonPickerForm } from "./ReasonPickerForm";
import { plainText } from "./team-selection-view";
import { Button } from "./ui/Button";
import { Dialog } from "./ui/Dialog";
import { Field } from "./ui/Field";
import { memberControlClasses } from "./ui/field-classes";
import { describedByOf, useFieldIds } from "./ui/field-ids";
import { InnerPanel } from "./ui/InnerPanel";
import { Notice } from "./ui/Notice";
import { PropertyList } from "./ui/PropertyList";
import type { Draft, Problem } from "./verification-decision-view";
import { failureOf } from "./view-model";

const t = messages.introductionReview.decision;
const shared = messages.claimedReview;

/** The reasons of the origin, as apps/api serves them. */
export type ReasonsState =
  | { kind: "loading" }
  | { kind: "ok"; reasons: readonly IntroductionReason[] }
  | { kind: "failed" };

/** The step of a reveal the dialog shows: the confirmation, or the identity R the API asked after it. */
export type RevealStep = "confirm" | "reauth";

/** What the reasons of the origin say of the one picked: the reason, the sentence the member gets, the own text it asks. */
function pickedOf(
  file: IntroductionCase,
  reasons: ReasonsState,
  reasonCode: string | null,
) {
  const list = reasons.kind === "ok" ? reasons.reasons : [];
  const picked = list.find((reason) => reason.code === reasonCode) ?? null;
  return {
    list,
    preview: picked === null ? null : rejectionPreview(picked, file.origin),
    own: picked?.requiresComment === true,
  };
}

/**
 * The refusal of an introduction (13 RG83): the closed list of the reasons of the origin, the message the initiator
 * alone reads and the own text of the reason that asks for it. The panel of the workstation and the sheet of a phone
 * (`large`) draw the same form, the same words and the same checks.
 */
export function IntroductionRejectPicker({
  file,
  reasons,
  reasonCode,
  draft,
  problem,
  busy,
  large = false,
  onReason,
  onDraft,
  onReject,
  onCancel,
}: {
  file: IntroductionCase;
  reasons: ReasonsState;
  reasonCode: string | null;
  draft: Draft;
  problem: Problem | null;
  busy: boolean;
  large?: boolean;
  onReason: (next: string | null) => void;
  onDraft: (next: Draft) => void;
  onReject: () => void;
  onCancel: () => void;
}) {
  const { list, preview, own } = pickedOf(file, reasons, reasonCode);
  // the comment is the column's: required by a reason, it is typed in the picker; else its error is said under it
  const pickerProblem: Problem | null =
    problem === null
      ? null
      : problem.field === "note"
        ? { ...problem, field: own ? "memberMessage" : null }
        : problem.field === "reason" || problem.field === null
          ? problem
          : null;
  return (
    <ReasonPickerForm
      words={{
        form: t.rejectTitle,
        legend: t.reasonLegend,
        invite:
          reasons.kind === "failed"
            ? t.reasonsUnavailable
            : reasons.kind === "ok" && list.length === 0
              ? t.noReason
              : null,
        messageTo: t.messageTo[initiatorOf(file.origin)],
        confirm: t.reasonConfirm,
        cancel: shared.cancel,
        busy: t.busy,
      }}
      title={large ? undefined : t.rejectTitle}
      lead={t.rejectLead}
      options={rejectionOptions(list)}
      value={reasonCode}
      onPick={(code) =>
        onReason(list.find((reason) => reason.code === code)?.code ?? null)
      }
      preview={preview}
      own={
        own
          ? {
              label: t.ownComment,
              help: t.ownCommentHelp,
              value: draft.internalComment,
              max: INTRODUCTION_DECISION_COMMENT_MAX_LENGTH,
              count: t.commentCount(draft.internalComment.trim().length),
              onChange: (internalComment) =>
                onDraft({ ...draft, internalComment }),
            }
          : null
      }
      problem={pickerProblem}
      busy={busy}
      large={large}
      onConfirm={onReject}
      onCancel={onCancel}
    />
  );
}

export function IntroductionDecision({
  file,
  reveals,
  panel,
  draft,
  reasons,
  reasonCode,
  problem,
  busy,
  onPositive,
  onPanel,
  onClose,
  onDraft,
  onReason,
  onReject,
  onRelease,
}: {
  file: IntroductionCase;
  /** The parties sought each other: approving reveals (RG43). */
  reveals: boolean;
  panel: DecisionPanel;
  draft: Draft;
  reasons: ReasonsState;
  reasonCode: string | null;
  problem: Problem | null;
  busy: "decision" | "release" | null;
  onPositive: () => void;
  onPanel: (next: DecisionPanel) => void;
  onClose: () => void;
  onDraft: (next: Draft) => void;
  onReason: (next: string | null) => void;
  onReject: () => void;
  onRelease: () => void;
}) {
  const { own } = pickedOf(file, reasons, reasonCode);
  const columnProblem: Problem | null =
    problem?.field === "note" && !own
      ? { ...problem, field: "internalComment" }
      : problem;
  return (
    <DecisionColumn
      words={{
        lead: reveals ? t.bothSought : t.validateNotReveal,
        comment: t.comment,
        commentHelp: t.commentHelp,
        positive: reveals ? t.approveReveal : t.approve,
        negative: t.reject,
        recapTitle: t.reveal.title,
        confirm: t.approve,
        cancel: shared.cancel,
        busy: t.busy,
      }}
      comment={draft.internalComment}
      commentMax={INTRODUCTION_DECISION_COMMENT_MAX_LENGTH}
      problem={columnProblem}
      busy={busy}
      panel={panel}
      positiveAction={onPositive}
      recap={null}
      picker={
        <IntroductionRejectPicker
          file={file}
          reasons={reasons}
          reasonCode={reasonCode}
          draft={draft}
          problem={problem}
          busy={busy === "decision"}
          onReason={onReason}
          onDraft={onDraft}
          onReject={onReject}
          onCancel={() => onPanel(null)}
        />
      }
      onPanel={onPanel}
      onClose={onClose}
      onComment={(internalComment) => onDraft({ ...draft, internalComment })}
      onConfirm={onPositive}
      onRelease={onRelease}
    />
  );
}

/**
 * « Confirmer une révélation d'identité » (17b §3.1): what is revealed to whom, the effects, that nothing undoes it.
 * « Revenir » takes the focus and ‹Échap› says it; the destructive gesture stands on the right, as the mockup wants.
 * The brand's contact is presented by first name: no e-mail nor telephone ever goes to the other party (D46).
 */
export function RevealDialog({
  file,
  step,
  busy,
  onBack,
  onConfirm,
  onReauthConfirmed,
}: {
  file: IntroductionCase;
  /** Null: the dialog is closed. */
  step: RevealStep | null;
  busy: boolean;
  onBack: () => void;
  onConfirm: () => void;
  onReauthConfirmed: () => void;
}) {
  const back = useRef<HTMLButtonElement>(null);
  const r = t.reveal;
  const words = messages.introductionReview;
  const brandName =
    file.advertiser.tradingName === null ||
    plainText(file.advertiser.tradingName) === ""
      ? words.brand.unknownName
      : plainText(file.advertiser.tradingName);
  const contact =
    file.advertiser.contact.firstName === null
      ? null
      : plainText(file.advertiser.contact.firstName);
  const realName =
    `${file.creator.legalFirstName === null ? "" : plainText(file.creator.legalFirstName)} ${
      file.creator.legalLastName === null
        ? ""
        : plainText(file.creator.legalLastName)
    }`.trim();
  const alias =
    file.creator.alias === null || plainText(file.creator.alias) === ""
      ? words.creator.noAlias
      : plainText(file.creator.alias);
  return (
    <Dialog
      open={step !== null}
      onClose={onBack}
      title={r.title}
      size="wide"
      dismissible={!busy}
      initialFocus={step === "confirm" ? back : undefined}
      data-reveal-dialog=""
      actions={
        step === "confirm" ? (
          <>
            <Button ref={back} variant="secondary" onClick={onBack}>
              {r.back}
            </Button>
            <Button
              variant="danger"
              busy={busy}
              busyLabel={r.busy}
              onClick={() => {
                if (!busy) {
                  onConfirm();
                }
              }}
            >
              {r.confirm}
            </Button>
          </>
        ) : undefined
      }
    >
      <Notice tone="warning">{r.irreversible}</Notice>
      {step === "reauth" ? (
        <ReauthForm
          onConfirmed={onReauthConfirmed}
          onCancelled={onBack}
          fieldWidth={undefined}
        />
      ) : (
        <PropertyList
          size="sm"
          items={[
            { label: r.brand, value: r.brandLine(brandName, contact) },
            {
              label: r.creator,
              value: r.creatorLine(
                realName === "" ? words.creator.noName : realName,
                alias,
              ),
            },
            {
              label: r.campaign,
              value:
                file.campaign === null
                  ? r.noCampaign
                  : r.campaignLine(
                      file.campaign.title === null
                        ? words.situation.untitledCampaign
                        : plainText(file.campaign.title),
                      file.campaign.reference === null
                        ? null
                        : plainText(file.campaign.reference),
                    ),
            },
            {
              label: r.effects,
              value: r.effectLines.map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              )),
            },
            { label: r.undo, value: r.undoLine },
          ]}
        />
      )}
    </Dialog>
  );
}

/** The agent an introduction is handed to: a first name of the list the base serves. */
function AgentField({
  candidates,
  value,
  error,
  onPick,
}: {
  candidates: readonly Candidate[];
  value: string | null;
  error: string | null;
  onPick: (next: string | null) => void;
}) {
  const ids = useFieldIds();
  const r = t.reassign;
  return (
    <Field
      ids={ids}
      kind="single"
      label={r.agent}
      help={r.agentHelp}
      error={error}
    >
      <select
        id={ids.control}
        value={value ?? ""}
        required
        aria-required="true"
        aria-invalid={error !== null || undefined}
        aria-describedby={describedByOf(ids.help, error !== null && ids.error)}
        onChange={(event) =>
          onPick(event.target.value === "" ? null : event.target.value)
        }
        className={memberControlClasses(error !== null)}
      >
        <option value="">{r.agentPlaceholder}</option>
        {candidateOptions(candidates).map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </Field>
  );
}

type CandidatesState =
  | { kind: "loading" }
  | { kind: "ok"; candidates: readonly Candidate[] }
  | { kind: "none" };

/**
 * « Réattribuer » (13 RG47; modele §7): an approved introduction only, which the base says by serving its candidates
 * (409 `entry_closed` otherwise: the gesture is not drawn). An agent, a typed reason, a comment for « autre ».
 */
export function IntroductionReassign({ id }: { id: string }) {
  const router = useRouter();
  const r = t.reassign;
  const [candidates, setCandidates] = useState<CandidatesState>({
    kind: "loading",
  });
  const [open, setOpen] = useState(false);
  const [owner, setOwner] = useState<string | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [comment, setComment] = useState("");
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    void readIntroductionReassignCandidates(id).then((result) => {
      if (alive) {
        setCandidates(
          result.kind === "ok"
            ? { kind: "ok", candidates: result.data.candidates }
            : { kind: "none" },
        );
      }
    });
    return () => {
      alive = false;
    };
  }, [id]);

  if (candidates.kind !== "ok") {
    return null;
  }
  const list = candidates.candidates;

  async function submit() {
    const checked = reassignCheck(owner, reason, comment, list);
    if (!checked.ok) {
      setProblem(checked.problem);
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      const result = await reassignIntroductionEntry(id, checked.body);
      if (result.kind === "ok") {
        const name = result.data.owner.displayName;
        setDone(r.done(name === null ? r.unnamed : plainText(name)));
        setOpen(false);
        setOwner(null);
        setReason(null);
        setComment("");
        return;
      }
      const generic = failureOf(result);
      if (generic === "signedOut") {
        router.replace("/");
        return;
      }
      const own =
        result.kind === "failed"
          ? reassignRefusalOf(result.code, result.issues ?? [])
          : null;
      setProblem(
        own ?? {
          field: null,
          text: generic === "reauth" ? messages.failure.unavailable : generic,
        },
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div data-introduction-reassign="" className="flex flex-col gap-3">
      {done === null ? null : <Notice tone="success">{done}</Notice>}
      {open ? (
        <InnerPanel>
          <ReasonPickerForm
            words={{
              form: r.title,
              legend: r.legend,
              invite: list.length === 0 ? r.noCandidate : null,
              messageTo: "",
              confirm: r.confirm,
              cancel: shared.cancel,
              busy: r.busy,
            }}
            title={r.title}
            lead={r.lead}
            options={reassignOptions()}
            value={reason}
            onPick={(code) => setReason(code)}
            preview={null}
            extra={
              <AgentField
                candidates={list}
                value={owner}
                error={problem?.field === "owner" ? problem.text : null}
                onPick={setOwner}
              />
            }
            own={{
              label: r.comment,
              help: r.commentHelp,
              value: comment,
              max: INTRODUCTION_DECISION_COMMENT_MAX_LENGTH,
              count: t.commentCount(comment.trim().length),
              onChange: setComment,
            }}
            problem={
              problem === null || problem.field === "owner"
                ? null
                : problem.field === "note"
                  ? { ...problem, field: "memberMessage" }
                  : problem
            }
            busy={busy}
            onConfirm={() => void submit()}
            onCancel={() => {
              setProblem(null);
              setOpen(false);
            }}
          />
        </InnerPanel>
      ) : (
        <div>
          <Button
            variant="secondary"
            onClick={() => {
              setDone(null);
              setOpen(true);
            }}
          >
            {r.open}
          </Button>
        </div>
      )}
    </div>
  );
}
