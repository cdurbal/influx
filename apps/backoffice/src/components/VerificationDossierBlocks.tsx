"use client";

// The first blocks of the decision screen of a creator's verification request (docs/mvp/08 RG47, RG55, RG60,
// RG63; 17b §3.7, §4.9; jalons/l2e/modele.md §4; L2E-22; RUJ-08, E05.5-S02, modele-ux.md §6): « À savoir », then
// "La demande", the account as the creator declared it, the badges it already holds, the earlier requests and
// their refusals, in the identified view (C62). Everything an agent needs to decide is on this screen (RG55). The
// handle is there to FIND the account, never a value to copy (RG47): no figure the creator declared, no code, no
// key. The profile link opens in a new window, with no referrer, and only when its address has the plain shape
// the database holds (L2DS-1, 0220). How a closed request ended: in the column for a creator (RUJ-08), in the
// dossier for a brand until RUJ-08b.
import type { VerificationOpenResponse } from "@influx/contracts/verification";
import type { ReactNode } from "react";
import { messages } from "@/messages/fr";
import { HELP_CLASSES } from "./auth-classes";
import {
  BLOCK_TITLE,
  LINK_CLASSES,
  SECTION_CLASSES,
  SECTION_TITLE,
  TABLE_CLASSES,
  TD_CLASSES,
  TH_CLASSES,
} from "./bo-classes";
import { DenseTableRegion } from "./DenseTableRegion";
import { ClosedSummary, KnowLine, KnowSection } from "./DossierParts";
import { IdentifiedMark, IdentifiedView } from "./ui/IdentifiedView";
import { PropertyList, type PropertyListItem } from "./ui/PropertyList";
import { Section } from "./ui/Section";
import {
  alertLine,
  badgeLine,
  closedLines,
  isBrand,
  levelName,
  profileLinkOf,
  reasonLabel,
  reexamineMarkLine,
} from "./verification-decision-view";
import { openingLines } from "./verification-opening-view";
import { networkWords } from "./verification-queue-view";
import { countryName, formatDateTime, formatTime } from "./view-model";

const t = messages.verificationReview;
const shared = messages.queueReview;

/** How a closed request ended: written in clear, with the text the creator was sent and the internal comment. */
export function ClosedBlock({ view }: { view: VerificationOpenResponse }) {
  const decision = view.entry.decision;
  return (
    <section aria-labelledby="verification-closed" className={SECTION_CLASSES}>
      <h2 id="verification-closed" className={SECTION_TITLE}>
        {t.sections.decision}
      </h2>
      {closedLines(view).map((line) => (
        <p key={line} className="text-sm text-text-primary">
          {line}
        </p>
      ))}
      {decision?.memberMessage == null ? null : (
        <p className="text-sm text-text-primary">
          <span className="font-semibold">
            {isBrand(view) ? t.brand.closedMessage : t.closed.message}
          </span>{" "}
          <span className="whitespace-pre-wrap">{decision.memberMessage}</span>
        </p>
      )}
      {decision?.internalComment == null ? null : (
        <p className="text-sm text-text-secondary">
          <span className="font-semibold">{t.closed.comment}</span>{" "}
          <span className="whitespace-pre-wrap">
            {decision.internalComment}
          </span>
        </p>
      )}
    </section>
  );
}

/** How a closed creator's request ended (B §5: in the column), with the text sent and the internal comment. */
export function CreatorClosedSummary({
  view,
}: {
  view: VerificationOpenResponse;
}) {
  const decision = view.entry.decision;
  return (
    <ClosedSummary
      lines={closedLines(view)}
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

/**
 * A block of the dossier that carries an identifier or an exact figure (RUJ-S §7, C62): in the identified view,
 * its hat saying the logged read at the hour the opening served, ▮ after its title.
 */
export function IdentifiedSection({
  title,
  block,
  asOf,
  children,
}: {
  title: string;
  block: string;
  asOf: string;
  children: ReactNode;
}) {
  return (
    <Section
      variant="bo"
      title={
        <>
          {title}
          <IdentifiedMark label={shared.parenthesized(shared.contact.mark)} />
        </>
      }
      data-review-block={block}
    >
      <IdentifiedView
        variant="block"
        label={shared.contact.label}
        hat={shared.contact.hat(formatTime(asOf))}
      >
        {children}
      </IdentifiedView>
    </Section>
  );
}

/**
 * « À savoir » of a creator's request (E05c §2 rule 6; modele-ux.md §6): the alerts in words or the sentence that
 * there is none, then the mark « à réexaminer »; absent when the opening serves neither (read only).
 */
export function CreatorKnowBlock({ view }: { view: VerificationOpenResponse }) {
  const reexamine = reexamineMarkLine(view);
  const alerts = view.dossier?.alerts ?? null;
  if (alerts === null) {
    return reexamine === null ? null : (
      <Section
        variant="bo"
        title={shared.sections.know}
        data-review-block="know"
      >
        <KnowLine>{reexamine}</KnowLine>
      </Section>
    );
  }
  return (
    <KnowSection
      alerts={alerts.map(alertLine)}
      none={t.alerts.none}
      intro={t.alerts.intro}
      kind={reexamine}
    />
  );
}

/** « La demande » (E05.5-S02): the account as declared, to find it and never to copy; its history under it. */
export function RequestBlock({ view }: { view: VerificationOpenResponse }) {
  const { dossier, entry, account } = view;
  const creator = dossier?.creator ?? null;
  const language = (messages.languages as Readonly<Record<string, string>>)[
    account.preferredLanguage
  ];
  const profileLink = profileLinkOf(creator?.profileUrl ?? null);
  const facts: PropertyListItem[] = [
    { label: t.facts.creator, value: creator?.pseudonym ?? t.unset },
    { label: t.facts.country, value: countryName(account.countryCode) },
    { label: t.facts.language, value: language ?? account.preferredLanguage },
    { label: t.facts.owner, value: account.owner?.displayName ?? t.noOwner },
    { label: t.facts.network, value: networkWords(entry.networkCode) },
    { label: t.facts.level, value: levelName(entry.level) },
    ...(dossier === null
      ? []
      : [
          {
            label: t.facts.handle,
            value: (
              <span className="font-mono break-all">
                {creator?.handle ?? t.unset}
              </span>
            ),
            sub: t.handleHelp,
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
        ]),
    {
      label: t.facts.submitted,
      value: (
        <span className="tabular-nums">
          {formatDateTime(entry.submittedAt)}
        </span>
      ),
    },
    ...(dossier?.codeExpiresAt == null
      ? []
      : [
          {
            label: t.facts.codeExpiry,
            value: (
              <span className="tabular-nums">
                {formatDateTime(dossier.codeExpiresAt)}
              </span>
            ),
          },
        ]),
  ];
  return (
    <IdentifiedSection
      title={t.sections.request}
      block="request"
      asOf={view.asOf}
    >
      <PropertyList items={facts} />
      {dossier === null ? null : (
        <DossierHistory dossier={dossier} view={view} alerts={false} />
      )}
    </IdentifiedSection>
  );
}

export function DossierHistory({
  dossier,
  view,
  alerts = true,
}: {
  dossier: NonNullable<VerificationOpenResponse["dossier"]>;
  view: VerificationOpenResponse;
  /** False where « À savoir » says the alerts first (RUJ-08). */
  alerts?: boolean;
}) {
  // a brand has no network: its badge is the account's, never one per network
  const network =
    view.entry.networkCode === null
      ? null
      : networkWords(view.entry.networkCode);
  const opening = openingLines(dossier.opening);
  return (
    <>
      <div
        className="flex flex-col gap-1"
        data-opening-origin={dossier.opening.openedBy}
      >
        <h3 className={BLOCK_TITLE}>{t.opening.title}</h3>
        <p className="text-sm text-text-primary">{opening.origin}</p>
        {opening.reason === null ? null : (
          <p className="text-sm text-text-primary">{opening.reason}</p>
        )}
        {opening.comment === null ? null : (
          <p className="text-sm text-text-primary">
            {t.opening.comment}{" "}
            <span className="whitespace-pre-wrap">{opening.comment}</span>
          </p>
        )}
      </div>
      <div className="flex flex-col gap-1">
        <h3 className={BLOCK_TITLE}>{t.badges.title}</h3>
        {dossier.badges.length === 0 ? (
          <p className={HELP_CLASSES}>{t.badges.none}</p>
        ) : (
          <ul className="flex flex-col gap-1 text-sm text-text-primary">
            {dossier.badges.map((badge) => (
              <li key={badge.id} className="tabular-nums">
                {badgeLine(badge, network)}
              </li>
            ))}
          </ul>
        )}
      </div>
      {alerts ? (
        <div className="flex flex-col gap-1">
          <h3 className={BLOCK_TITLE}>{t.alerts.title}</h3>
          {dossier.alerts.length === 0 ? (
            <p className={HELP_CLASSES}>{t.alerts.none}</p>
          ) : (
            <>
              <p className={HELP_CLASSES}>{t.alerts.intro}</p>
              <ul className="list-disc pl-5 text-sm text-text-primary">
                {dossier.alerts.map((alert) => (
                  <li key={alert.code}>{alertLine(alert)}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      ) : null}
      <div className="flex flex-col gap-1">
        <h3 className={BLOCK_TITLE}>{t.history.title}</h3>
        {dossier.history.length === 0 ? (
          <p className={HELP_CLASSES}>{t.history.none}</p>
        ) : (
          <DenseTableRegion label={t.history.tableLabel}>
            <table className={TABLE_CLASSES}>
              <thead>
                <tr>
                  {(
                    [
                      t.history.columns.level,
                      t.history.columns.status,
                      t.history.columns.submitted,
                      t.history.columns.decided,
                      t.history.columns.reason,
                    ] as const
                  ).map((header) => (
                    <th key={header} scope="col" className={TH_CLASSES}>
                      {header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {dossier.history.map((past) => (
                  <tr key={past.id}>
                    <td className={TD_CLASSES}>{levelName(past.level)}</td>
                    <td className={TD_CLASSES}>
                      {t.history.statuses[past.status]}
                    </td>
                    <td className={`${TD_CLASSES} tabular-nums`}>
                      {past.submittedAt === null
                        ? t.history.noReason
                        : formatDateTime(past.submittedAt)}
                    </td>
                    <td className={`${TD_CLASSES} tabular-nums`}>
                      {past.decidedAt === null
                        ? t.history.noReason
                        : formatDateTime(past.decidedAt)}
                    </td>
                    <td className={TD_CLASSES}>
                      {past.reasonCode === null
                        ? t.history.noReason
                        : reasonLabel(past.reasonCode)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </DenseTableRegion>
        )}
      </div>
    </>
  );
}
