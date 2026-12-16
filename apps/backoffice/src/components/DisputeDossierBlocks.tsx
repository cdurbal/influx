"use client";

// The read-only blocks of the decision screen of a contest (docs/mvp/08 RG77; 15 RG27 C8; 17b §2.7;
// jalons/l2f/modele.md §3 « 0232 »; L2F-19; RUJ-09, E05.7-S02 to S04): the contest as the creator wrote it, the
// decision contested (a refusal with its reason and the message sent, or a withdrawal with its dates), who decided
// it, how the contest is judged and the pieces of a refusal, in the identified view (C62); in the column, how a
// closed one ended. The handle is there to FIND the account, never a value to
// copy (RG47); no figure, no code and no key are served. The profile link opens in a new window, with no
// referrer, and only when its address has the plain shape the database holds.
import type { DisputeOpenResponse } from "@influx/contracts/verification";
import { messages } from "@/messages/fr";
import { reasonWords } from "./account-badges-view";
import { HELP_CLASSES } from "./auth-classes";
import { LINK_CLASSES } from "./bo-classes";
import { disputeReasonWords } from "./claimed-queue-view";
import { closedDisputeLines, reflectionLine } from "./dispute-decision-view";
import { ClosedSummary } from "./DossierParts";
import { PropertyList, type PropertyListItem } from "./ui/PropertyList";
import { Section } from "./ui/Section";
import type { PieceImage } from "./use-verification-evidence";
import { profileLinkOf, reasonLabel } from "./verification-decision-view";
import { levelWords, networkWords } from "./verification-queue-view";
import { IdentifiedSection } from "./VerificationDossierBlocks";
import { EvidencePieces } from "./VerificationEvidenceBlocks";
import { countryName, formatDateTime } from "./view-model";

const t = messages.disputeReview;
const LINE_CLASSES = "text-sm text-text-primary";

/** « La contestation » and « La décision contestée »: what the contest says and what it contests. */
export function ContestBlock({ view }: { view: DisputeOpenResponse }) {
  const { dossier, entry, account } = view;
  const language = (messages.languages as Readonly<Record<string, string>>)[
    account.preferredLanguage
  ];
  const creator = dossier?.creator ?? null;
  const profileLink = profileLinkOf(creator?.profileUrl ?? null);
  const mode = reflectionLine(view, view.asOf);
  const facts: PropertyListItem[] = [
    {
      label: t.facts.country,
      value: countryName(account.countryCode),
    },
    {
      label: t.facts.language,
      value: language ?? account.preferredLanguage,
    },
    {
      label: t.facts.owner,
      value: account.owner?.displayName ?? t.noOwner,
    },
    {
      label: t.facts.network,
      value: networkWords(entry.networkCode),
    },
    { label: t.facts.level, value: levelWords(entry.level) },
    {
      label: t.facts.kind,
      value: messages.disputeQueue.kinds[entry.kind],
    },
    {
      label: t.facts.submitted,
      value: formatDateTime(entry.submittedAt),
    },
    ...(dossier === null
      ? []
      : [
          {
            label: t.facts.reason,
            value: disputeReasonWords(dossier.reasonCode),
          },
          {
            label: t.facts.text,
            value:
              dossier.text === null ? (
                t.noText
              ) : (
                <span className="whitespace-pre-wrap">{dossier.text}</span>
              ),
          },
          {
            label: t.facts.creator,
            value: creator?.pseudonym ?? t.unset,
          },
          {
            label: t.facts.handle,
            value: (
              <>
                <span className="font-mono break-all">
                  {creator?.handle ?? t.unset}
                </span>
                <span className="block text-text-secondary">
                  {t.handleHelp}
                </span>
              </>
            ),
          },
          {
            label: t.facts.profile,
            value:
              profileLink === null ? (
                t.profileNoLink
              ) : (
                <a
                  href={profileLink}
                  target="_blank"
                  rel="noreferrer noopener"
                  className={LINK_CLASSES}
                >
                  {t.profileLink}
                </a>
              ),
          },
          {
            label: t.facts.deciders,
            value:
              dossier.deciders
                .map((person) => person.displayName ?? t.unset)
                .join(", ") || t.unset,
          },
        ]),
  ];
  const body = (
    <>
      <PropertyList items={facts} />
      {mode === null ? null : <p className={HELP_CLASSES}>{mode}</p>}
    </>
  );
  // without a dossier nothing identified is read: a plain block, and no hat saying a read (C62)
  return dossier === null ? (
    <Section variant="bo" title={t.sections.contest}>
      {body}
    </Section>
  ) : (
    <IdentifiedSection
      title={t.sections.contest}
      block="contest"
      asOf={view.asOf}
    >
      {body}
    </IdentifiedSection>
  );
}

/** The decision contested: the refusal and the message the creator received, or the withdrawal and its dates. */
export function ContestedDecisionBlock({
  view,
}: {
  view: DisputeOpenResponse;
}) {
  const dossier = view.dossier;
  if (dossier === null) {
    return null;
  }
  const { refusal, revocation } = dossier;
  const r = t.refusal;
  const w = t.revocation;
  return (
    <IdentifiedSection
      title={t.sections.decision}
      block="contested"
      asOf={view.asOf}
    >
      {refusal === null ? null : (
        <>
          <p className={LINE_CLASSES}>
            {r.line(
              reasonLabel(refusal.reasonCode).toLowerCase(),
              formatDateTime(refusal.decidedAt),
            )}
          </p>
          {refusal.memberMessage === null ? null : (
            <p className={`${LINE_CLASSES} whitespace-pre-wrap`}>
              {r.message(refusal.memberMessage)}
            </p>
          )}
          {refusal.codeExpiresAt === null ? null : (
            <p className={HELP_CLASSES}>
              {r.codeExpires(formatDateTime(refusal.codeExpiresAt))}
            </p>
          )}
        </>
      )}
      {revocation === null ? null : (
        <>
          <p className={LINE_CLASSES}>
            {w.line(
              reasonWords(revocation.reasonCode).toLowerCase(),
              formatDateTime(revocation.revokedAt),
            )}
          </p>
          <p className={LINE_CLASSES}>
            {w.granted(formatDateTime(revocation.grantedAt))}{" "}
            {revocation.expiresAt === null
              ? w.noExpiry
              : w.expires(formatDateTime(revocation.expiresAt))}
          </p>
          {revocation.memberMessage === null ? null : (
            <p className={`${LINE_CLASSES} whitespace-pre-wrap`}>
              {w.message(revocation.memberMessage)}
            </p>
          )}
          {revocation.cascadeBadgeIds.length === 0 ? null : (
            <p className={HELP_CLASSES}>
              {w.cascade(revocation.cascadeBadgeIds.length)}
            </p>
          )}
        </>
      )}
    </IdentifiedSection>
  );
}

/** The pieces of the refusal contested, while they are kept, each opened on request and logged (08 RG77). */
export function DisputeEvidenceBlock({
  view,
  pieces,
  blocked,
  onOpen,
  onClose,
}: {
  view: DisputeOpenResponse;
  pieces: Readonly<Record<string, PieceImage>>;
  blocked: boolean;
  onOpen: (evidenceId: string) => void;
  onClose: (evidenceId: string) => void;
}) {
  const evidence = view.dossier?.evidence ?? [];
  return (
    <IdentifiedSection
      title={t.sections.evidence}
      block="evidence"
      asOf={view.asOf}
    >
      <p className={HELP_CLASSES}>{t.evidence.lead}</p>
      {evidence.length === 0 ? (
        <p className={LINE_CLASSES}>{t.evidence.none}</p>
      ) : (
        <EvidencePieces
          evidence={evidence}
          pieces={pieces}
          blocked={blocked}
          disabled={false}
          onOpen={onOpen}
          onClose={onClose}
        />
      )}
    </IdentifiedSection>
  );
}

/** How a contest that left the queue ended (15 C8), in the column, with the internal comment for agents. */
export function DisputeClosedSummary({ view }: { view: DisputeOpenResponse }) {
  const { decision } = view.entry;
  return (
    <ClosedSummary
      lines={closedDisputeLines(view)}
      message={
        decision?.memberMessage == null
          ? null
          : { label: t.closed.message, text: decision.memberMessage }
      }
      comment={
        decision?.internalComment == null
          ? null
          : { label: t.closed.comment, text: decision.internalComment }
      }
    />
  );
}
