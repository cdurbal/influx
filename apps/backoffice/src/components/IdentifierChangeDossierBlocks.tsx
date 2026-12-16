"use client";

// The read-only blocks of the decision screen of an identifier change (docs/mvp/08 RG78, CA54; RUJ-09, E05.8-S02,
// S03): the change, with the former and the new identifier for the holder alone, and the badges held on the line,
// in the identified view (C62); in the column, how a closed entry ended. The profile link opens in a new window,
// with no referrer, and only when its address has the plain shape the database holds.
import type { IdentifierChangeOpenResponse } from "@influx/contracts/verification";
import { messages } from "@/messages/fr";
import { stateWords } from "./account-badges-view";
import { HELP_CLASSES } from "./auth-classes";
import { LINK_CLASSES } from "./bo-classes";
import { ClosedSummary } from "./DossierParts";
import { closedIdentifierLines } from "./identifier-decision-view";
import { PropertyList, type PropertyListItem } from "./ui/PropertyList";
import { Section } from "./ui/Section";
import { profileLinkOf } from "./verification-decision-view";
import { networkWords } from "./verification-queue-view";
import { IdentifiedSection } from "./VerificationDossierBlocks";
import { countryName, formatDate, formatDateTime } from "./view-model";

const t = messages.identifierReview;

/** « Changement » (E05.8-S02): the former and the new identifier for the holder alone, said internal. */
export function ChangeBlock({ view }: { view: IdentifierChangeOpenResponse }) {
  const { dossier, entry, account } = view;
  const language = (messages.languages as Readonly<Record<string, string>>)[
    account.preferredLanguage
  ];
  const profileLink = profileLinkOf(dossier?.creator.profileUrl ?? null);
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
    ...(dossier === null
      ? []
      : [
          {
            label: t.facts.previous,
            value: (
              <span className="font-mono break-all">
                {dossier.previousHandle ?? t.unknownPrevious}
              </span>
            ),
          },
          {
            label: t.facts.current,
            value: (
              <span className="font-mono break-all">{dossier.newHandle}</span>
            ),
          },
          {
            label: t.facts.changes,
            value: String(dossier.changeCount),
          },
          {
            label: t.facts.lastChanged,
            value: formatDateTime(dossier.lastChangedAt),
          },
          {
            label: t.facts.creator,
            value: dossier.creator.pseudonym ?? t.unset,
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
  ];
  const body = (
    <>
      <PropertyList items={facts} />
      {dossier === null ? null : (
        <p className={HELP_CLASSES}>{t.internalOnly}</p>
      )}
    </>
  );
  // without a dossier nothing identified is read: a plain block, and no hat saying a read (C62)
  return dossier === null ? (
    <Section variant="bo" title={t.sections.change}>
      {body}
    </Section>
  ) : (
    <IdentifiedSection
      title={t.sections.change}
      block="change"
      asOf={view.asOf}
    >
      {body}
    </IdentifiedSection>
  );
}

/** « Badges en cours » (E05.8-S03): the badges held on the line, their state and their expiry. */
export function BadgesBlock({ view }: { view: IdentifierChangeOpenResponse }) {
  const dossier = view.dossier;
  if (dossier === null) {
    return null;
  }
  const { accountBadge, audienceBadge } = dossier;
  return (
    <IdentifiedSection
      title={t.sections.badges}
      block="badges"
      asOf={view.asOf}
    >
      {accountBadge === null && audienceBadge === null ? (
        <p className="text-sm text-text-primary">{t.badges.none}</p>
      ) : null}
      {accountBadge === null ? null : (
        <p className="text-sm text-text-primary">
          {t.badges.account(
            stateWords(accountBadge.state),
            formatDate(accountBadge.grantedAt),
          )}
        </p>
      )}
      {audienceBadge === null ? null : (
        <p className="text-sm text-text-primary">
          {t.badges.audience(
            stateWords(audienceBadge.state),
            audienceBadge.expiresAt === null
              ? t.badges.noExpiry
              : t.badges.expires(formatDate(audienceBadge.expiresAt)),
          )}
        </p>
      )}
    </IdentifiedSection>
  );
}

/** How an entry that left the queue ended (15 C8), in the column, with the internal comment for agents. */
export function IdentifierClosedSummary({
  view,
}: {
  view: IdentifierChangeOpenResponse;
}) {
  const comment = view.entry.decision?.internalComment;
  return (
    <ClosedSummary
      lines={closedIdentifierLines(view)}
      message={null}
      comment={
        comment == null ? null : { label: t.closed.comment, text: comment }
      }
    />
  );
}
