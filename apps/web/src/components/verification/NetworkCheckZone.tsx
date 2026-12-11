"use client";

// The verification zone of the page of a network on step 3, for a profile that the one button of « Publier » sends
// (D101; F0 Q12; E03.9; E14-Q2, E14.3 amended; jalons/ruh, line 12; modele-ux.md §7, modele-secu.md S-8): (1) a badge
// shown or an ownership sent, the forms of « Mes vérifications » read only (NetworkVerificationState, F4), as a line
// whose handle or link is missing; (2) before the code, what the badge states and the five negations in full, then «
// J'ai compris, obtenir mon code » (the code is born of this gesture alone, never of a visit, D95); (3) the code, «
// Copier », where to paste it as the first numbered instruction, until when it is valid, « Nouveau code »; (4) the
// optional screenshots of the audience, deposited by the routes of E14.3 on its draft (a file name is never read nor
// shown, « Capture n » and its numbers), locked without a code. No sending button: the request goes with the profile.
// It draws; the zone is network-check-view.ts, the gestures use-network-checks.ts. No amount, rate or price (D78).
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, type RefObject } from "react";
import {
  checkControlIdOf,
  type CheckZone,
} from "@/components/creator-profile/network-check-view";
import type { NetworkChecksState } from "@/components/creator-profile/use-network-checks";
import { GROUP_TITLE_CLASSES } from "@/components/creator-profile/creator-profile-classes";
import { Button } from "@/components/member/ui/Button";
import { CheckLists } from "@/components/member/ui/CheckLists";
import { FileUploadList } from "@/components/member/ui/FileUploadList";
import { CARD_TITLE } from "@/components/member/ui/heading-classes";
import { Notice } from "@/components/member/ui/Notice";
import { cn } from "@/components/ui/class-names";
import { NumberedSteps } from "@/components/member/ui/NumberedSteps";
import { MEMBER_FIELD_HELP_CLASSES } from "@/components/member/ui/field-classes";
import {
  ACCEPTED_FORMATS,
  attemptLineId,
  depositLines,
  pieceLineId,
  useDepositAnnouncements,
} from "./DepositParts";
import {
  FailureNotice,
  NeverAsk,
  OwnershipAffirmation,
  OwnershipCode,
  useWhereToPaste,
} from "./JourneyParts";
import { NetworkVerificationState } from "./NetworkVerificationState";
import type { CreatorVerificationState } from "./use-creator-verification";
import type { HubRow } from "./verification-hub-view";
import { EVIDENCE_MAX_MEBIBYTES } from "./verification-view";

const ZONE_CLASSES = "flex flex-col gap-4";
const BLOCK_CLASSES = "flex flex-col gap-3";
const SENTENCE_CLASSES = "text-sm text-text-primary";
const SUBTITLE_CLASSES = cn(CARD_TITLE, "text-sm text-text-primary");
/** The one button of a gesture: the whole width under 480 px. */
const GESTURE_CLASSES = "w-full sm:w-auto sm:self-start";

type Line = {
  id: string;
  networkCode: string;
  handle: string | null;
  profileUrl: string | null;
};

export function NetworkCheckZone({
  line,
  network,
  zone,
  verification,
  rows,
  checks,
}: {
  line: Line;
  /** The name of the network, in the language of the page. */
  network: string;
  zone: CheckZone;
  verification: CreatorVerificationState;
  rows: readonly HubRow[];
  checks: NetworkChecksState;
}) {
  const t = useTranslations("verification");
  const titleId = checkControlIdOf(line.id, "zone");
  const codeTitle = useRef<HTMLHeadingElement>(null);
  // The code that a gesture just gave takes the focus, never the code met at the arrival (17 §2.2).
  const shown = useRef(zone.kind);
  useEffect(() => {
    const before = shown.current;
    shown.current = zone.kind;
    if (zone.kind === "code" && before !== "code") {
      codeTitle.current?.focus();
    }
  }, [zone.kind]);

  if (
    verification.phase !== "ready" ||
    zone.kind === "followUp" ||
    zone.kind === "identify"
  ) {
    return (
      <NetworkVerificationState
        line={line}
        network={network}
        verification={verification}
        rows={rows}
      />
    );
  }

  const busy = checks.busy !== null;
  const failure =
    checks.failure?.networkCode === line.networkCode ? (
      <FailureNotice failure={checks.failure.failure} since={null} />
    ) : null;

  return (
    <section
      aria-labelledby={titleId}
      className={ZONE_CLASSES}
      data-verification-line={line.networkCode}
      data-check-zone={zone.kind}
    >
      <h4 id={titleId} tabIndex={-1} className={GROUP_TITLE_CLASSES}>
        {t("line.title")}
      </h4>
      {zone.kind === "affirm" ? (
        <AffirmPart
          line={line}
          network={network}
          zone={zone}
          busy={busy}
          onGetCode={() => checks.getCode(line.networkCode)}
        />
      ) : zone.kind === "expired" ? (
        <div className={BLOCK_CLASSES} data-request="expired">
          <Notice tone="warning" announce={false}>
            {t("verif.request.expired")}
          </Notice>
          <Button
            id={checkControlIdOf(line.id, "renew")}
            className={GESTURE_CLASSES}
            aria-disabled={busy || undefined}
            onClick={() =>
              busy ? undefined : checks.renew(line.networkCode, zone.request.id)
            }
          >
            {t("ownership.code.renewExpired")}
          </Button>
        </div>
      ) : (
        <CodePart
          line={line}
          zone={zone}
          busy={busy}
          title={codeTitle}
          onRenew={() => checks.renew(line.networkCode, zone.request.id)}
        />
      )}
      {failure}
      {zone.kind === "code" ? (
        <Captures line={line} zone={zone} checks={checks} />
      ) : (
        <Notice tone="info" announce={false} title={t("audience.locked.title")}>
          <span data-audience-locked="">
            {t("audience.locked.body", { network })}
          </span>
        </Notice>
      )}
    </section>
  );
}

/** Before the code: an expired last request, what the badge states and does not state, then the gesture. */
function AffirmPart({
  line,
  network,
  zone,
  busy,
  onGetCode,
}: {
  line: Line;
  network: string;
  zone: Extract<CheckZone, { kind: "affirm" }>;
  busy: boolean;
  onGetCode: () => void;
}) {
  const t = useTranslations("verification");
  const { previous } = zone;
  return (
    <div className={BLOCK_CLASSES}>
      {previous?.kind === "expired" ? (
        <Notice tone="warning" announce={false} data-request="expired">
          {t("verif.request.expired")}
        </Notice>
      ) : null}
      <OwnershipAffirmation heading="h5" />
      <p className={SENTENCE_CLASSES}>
        {t("ownership.affirm.todo", { network })}
      </p>
      <NeverAsk />
      <Button
        id={checkControlIdOf(line.id, "getCode")}
        className={GESTURE_CLASSES}
        aria-disabled={busy || undefined}
        data-get-code=""
        onClick={() => (busy ? undefined : onGetCode())}
      >
        {previous?.kind === "expired"
          ? t("ownership.code.renewExpired")
          : t("ownership.affirm.continue")}
      </Button>
    </div>
  );
}

/** The live code, where to paste it first, its validity, what INFLUXX never asks, a new code. No sending here. */
function CodePart({
  line,
  zone,
  busy,
  title,
  onRenew,
}: {
  line: Line;
  zone: Extract<CheckZone, { kind: "code" }>;
  busy: boolean;
  title: RefObject<HTMLHeadingElement | null>;
  onRenew: () => void;
}) {
  const t = useTranslations("verification");
  const tProfile = useTranslations("creatorProfile");
  const where = useWhereToPaste(line.networkCode);
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className={BLOCK_CLASSES}>
      <h5 id={headingId} ref={title} tabIndex={-1} className={SUBTITLE_CLASSES}>
        {t("ownership.code.label")}
      </h5>
      <OwnershipCode code={zone.code} />
      <NumberedSteps
        items={[
          { label: where },
          { label: t("ownership.code.steps.paste") },
          { label: tProfile("networkCheck.stepSend") },
        ]}
      />
      <p className={SENTENCE_CLASSES}>{t("ownership.code.observed")}</p>
      <NeverAsk />
      <div className="flex flex-col items-start gap-1">
        <Button
          id={checkControlIdOf(line.id, "renew")}
          variant="text"
          aria-disabled={busy || undefined}
          onClick={() => (busy ? undefined : onRenew())}
        >
          {t("ownership.code.renew")}
        </Button>
        <p className={MEMBER_FIELD_HELP_CLASSES}>
          {t("ownership.code.renewHelp")}
        </p>
      </div>
    </section>
  );
}

/** The optional screenshots (E14.3 amended): the instructions, the files, never a name; they go with the profile. */
function Captures({
  line,
  zone,
  checks,
}: {
  line: Line;
  zone: Extract<CheckZone, { kind: "code" }>;
  checks: NetworkChecksState;
}) {
  const t = useTranslations("verification");
  const locale = useLocale();
  const headingId = useId();
  const audienceId = zone.audience?.id ?? null;
  const attempts = checks.attempts.filter(
    (attempt) => attempt.networkCode === line.networkCode,
  );
  useDepositAnnouncements(zone.pieces, attempts);
  return (
    <section
      aria-labelledby={headingId}
      className={BLOCK_CLASSES}
      id={checkControlIdOf(line.id, "captures")}
      data-captures=""
    >
      <h5 id={headingId} className={SUBTITLE_CLASSES}>
        {t("audience.deposit.pieces.title")}
      </h5>
      <CheckLists
        data-instructions=""
        columns={[
          {
            title: t("audience.deposit.instructions.see.title"),
            tone: "yes",
            items: [t("audience.deposit.instructions.see.text")],
          },
          {
            title: t("audience.deposit.instructions.hide.title"),
            tone: "hide",
            items: [t("audience.deposit.instructions.hide.text")],
          },
          {
            title: t("audience.deposit.instructions.never.title"),
            tone: "no",
            items: [t("audience.deposit.instructions.never.text")],
          },
        ]}
      />
      <p className={MEMBER_FIELD_HELP_CLASSES}>
        {t("audience.deposit.instructions.why")}
      </p>
      <p className={SENTENCE_CLASSES}>
        {t("audience.deposit.formats", { size: EVIDENCE_MAX_MEBIBYTES })}
      </p>
      <p className={MEMBER_FIELD_HELP_CLASSES}>
        {t("audience.deposit.private")}
      </p>
      <FileUploadList
        data-pieces=""
        files={depositLines(t, locale, zone.pieces, attempts, true)}
        accept={ACCEPTED_FORMATS}
        addLabel={
          zone.pieces.length === 0
            ? t("audience.deposit.choose")
            : t("audience.deposit.chooseMore")
        }
        addHelp={t("audience.deposit.chooseHelp")}
        busy={checks.busy !== null}
        onAdd={(chosen) => checks.choose(line.networkCode, audienceId, chosen)}
        onRetry={(id) => {
          const attempt = attempts.find((one) => attemptLineId(one) === id);
          if (attempt !== undefined) {
            checks.retry(attempt.key);
          }
        }}
        onRemove={(id) => {
          const piece = zone.pieces.find((one) => pieceLineId(one) === id);
          if (piece !== undefined && audienceId !== null) {
            checks.removePiece(line.networkCode, audienceId, piece.id);
            return;
          }
          const attempt = attempts.find((one) => attemptLineId(one) === id);
          if (attempt !== undefined) {
            checks.dismiss(attempt.key);
          }
        }}
      />
    </section>
  );
}
