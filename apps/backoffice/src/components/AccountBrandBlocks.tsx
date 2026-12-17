"use client";

// The blocks a BRAND adds to its record (E06.1-S14 to S20, S27; proto-bo-fiche-compte.html, states `marque` and
// `calme`; 15 RG41 amended by D111, RG123; jalons/ruk/modele-archi.md §2): « Profil » (its state on one line, its
// completeness, the fields modified since the validation, the decisions in sentences), « Campagnes » (the list read
// with the record, each leading to its record E17), and « Interlocuteur » in the identified view of the column (C62,
// RUCS-5): the contact person is read under the journal line of the opening, never shown to a creator (D46).
// Words: account-record-view.ts. No correction here (RG71 waits for Lot 5); the draft of a campaign is the panel of
// AccountCampaignsBlock.tsx, opened by the button of the section or of the head (RUK-02, E06.1-S17, S18).
import {
  ACCOUNT_BRAND_DECISIONS_MAX,
  type AccountBrand,
  type AccountCampaignsResponse,
  type AccountDetailResponse,
} from "@influx/contracts/backoffice-accounts";
import Link from "next/link";
import type { ReactNode } from "react";
import { messages } from "@/messages/fr";
import {
  campaignLinesOf,
  decisionItemsOf,
  profileFactsOf,
} from "./account-record-view";
import { brandContactLines } from "./account-brand-view";
import { recordHref } from "./campaign-record-view";
import { ActionLink } from "./ui/ActionLink";
import { DenseTable } from "./ui/DenseTable";
import { IdentifiedView } from "./ui/IdentifiedView";
import { PropertyList } from "./ui/PropertyList";
import { Section } from "./ui/Section";
import { StatusBadge } from "./ui/StatusBadge";
import { Timeline } from "./ui/Timeline";
import type { Part } from "./use-account-record";

const t = messages.accountRecord;
const b = messages.accountBrand;

/** The facts on one line (E06.1-S15): a label in tertiary text over its value in semibold. */
const FACTS_CLASSES = "flex flex-wrap gap-x-6 gap-y-2 text-sm";
const FACT_LABEL_CLASSES = "text-xs font-semibold text-text-tertiary";
const FACT_VALUE_CLASSES = "font-semibold text-text-primary";
const OVERLINE_CLASSES =
  "mt-2 font-display text-xs font-bold uppercase tracking-overline text-text-tertiary";
const HELP_CLASSES = "text-sm text-text-secondary";

/** Its own page, when the public view of the brand is served (E06.1-CA14: no dead link). */
export function publicPageHref(accountId: string): string {
  return `/inscrits/${accountId}?apercu=page-publique`;
}

export function BrandProfileSection({
  accountId,
  brand,
  now,
}: {
  accountId: string;
  brand: AccountBrand | null;
  now: Date;
}) {
  return (
    <Section
      title={b.profileTitle}
      variant="bo"
      data-record-section="profile"
      actions={
        brand?.publicView == null ? undefined : (
          <ActionLink
            variant="go"
            dense
            href={publicPageHref(accountId)}
            external={t.newTab}
          >
            {t.publicPageShort}
          </ActionLink>
        )
      }
    >
      {brand === null ? (
        <p className={HELP_CLASSES}>{t.profile.unset}</p>
      ) : (
        <>
          <dl className={FACTS_CLASSES}>
            {profileFactsOf(brand.profile).map((fact) => (
              <div key={fact.key} className="flex flex-col gap-(--size-nudge)">
                <dt className={FACT_LABEL_CLASSES}>{fact.label}</dt>
                <dd className={FACT_VALUE_CLASSES}>{fact.value}</dd>
              </div>
            ))}
          </dl>
          <p className={OVERLINE_CLASSES}>{t.profile.decisions}</p>
          <Timeline
            groups={[{ items: decisionItemsOf(brand.profile.decisions, now) }]}
            emptyLabel={b.decisionsEmpty}
          />
          {brand.profile.hasMoreDecisions ? (
            <p className={HELP_CLASSES}>
              {b.more(ACCOUNT_BRAND_DECISIONS_MAX)}
            </p>
          ) : null}
          <p className={HELP_CLASSES}>{b.masked}</p>
        </>
      )}
    </Section>
  );
}

export function BrandCampaignsSection({
  account,
  campaigns,
  now,
  actions,
  children,
}: {
  account: AccountDetailResponse["account"];
  campaigns: Part<AccountCampaignsResponse>;
  now: Date;
  /** « Créer un brouillon », at the right of the title (E06.1-S17); none on a deleted account. */
  actions?: ReactNode;
  /** The panel of the draft or the sentence of a draft created, above the table (E06.1-S18). */
  children?: ReactNode;
}) {
  const lines =
    campaigns.kind === "ok"
      ? campaignLinesOf(campaigns.data.items, account, now)
      : [];
  return (
    <Section
      title={t.campaigns.title}
      variant="bo"
      data-record-section="campaigns"
      actions={actions}
      count={
        campaigns.kind === "ok" &&
        campaigns.data.nextCursor === null &&
        lines.length > 0
          ? String(lines.length)
          : undefined
      }
    >
      {children}
      <DenseTable
        caption={t.campaigns.tableLabel}
        framed
        LinkComponent={Link}
        columns={[
          { id: "campaign", label: t.campaigns.columns.campaign },
          { id: "state", label: t.campaigns.columns.state },
          { id: "language", label: t.campaigns.columns.language },
          { id: "updated", label: t.campaigns.columns.updated },
        ]}
        rows={lines.map((line) => ({
          id: line.id,
          href: recordHref(line.id),
          linkLabel: line.title,
          cells: [
            line.title,
            <StatusBadge key="state" tone={line.tone}>
              {line.status}
            </StatusBadge>,
            line.language,
            <span key="updated" className="tabular-nums">
              {line.updated}
            </span>,
          ],
        }))}
        state={
          campaigns.kind === "loading"
            ? "loading"
            : campaigns.kind === "error"
              ? "error"
              : lines.length === 0
                ? "empty"
                : "ready"
        }
        message={
          campaigns.kind === "error" ? t.campaigns.error : t.campaigns.empty
        }
      />
      {campaigns.kind === "ok" && campaigns.data.nextCursor !== null ? (
        <p className={HELP_CLASSES}>{t.campaigns.more}</p>
      ) : null}
    </Section>
  );
}

/** « Interlocuteur » (E06.1-S27): the identified view of the column, the sentence of D46 under it. */
export function BrandContactGroup({ brand }: { brand: AccountBrand }) {
  return (
    <Section
      title={
        <>
          {b.contactTitle}
          <span aria-hidden="true"> {b.contactMark}</span>
          <span className="sr-only">
            {" "}
            {messages.queueReview.parenthesized(b.contactMarkLabel)}
          </span>
        </>
      }
      variant="bo"
      data-record-group="contact"
    >
      <IdentifiedView variant="block" label={b.contactTitle} hat={t.contactHat}>
        <PropertyList
          size="xs"
          labelWidth="compact"
          className="break-all"
          emptyLabel={t.profile.unset}
          items={brandContactLines(brand.contact).map((line) => ({
            label: line.label,
            value: line.value,
          }))}
        />
        <p className="text-xs text-text-secondary">{b.contactLead}</p>
      </IdentifiedView>
    </Section>
  );
}
