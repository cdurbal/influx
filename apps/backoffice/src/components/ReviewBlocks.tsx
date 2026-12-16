"use client";

// The dossier of the decision on a brand profile, block by block as proto-bo-decision.html draws it (RUJ-05;
// E05.1-S07 to S26; jalons/ruj/modele-po.md E05-Q01, Q07, Q16; modele-ux.md §4, §5; docs/mvp/06 RG9, RG19, RG25,
// RG70; 15 RG123): « À savoir », « À contrôler » (the value decided on, « Modifié » and « Avant », the questions),
// « Ce qu'elle recherche », « Entreprise et conditions », « Compte », the contact person in the identified view
// (C62) and the events served, folded. Everything an agent needs to decide is here, without another screen. The
// wording is `decision-summary.ts`; the logo is read by the screen, through the journaled door of 0213. « À
// contrôler » opens the submitted version of the brand page in a tab of its own (E05.1-S11; RUJ-05b).
import type { OpenEntryResponse } from "@influx/contracts/backoffice-queues";
import { messages } from "@/messages/fr";
import {
  accountLine,
  checkRows,
  conditionsBlock,
  contactProps,
  historyItems,
  knowBlock,
  lookProps,
  type CheckRow,
  type Prop,
} from "./decision-summary";
import type { ChangeSet } from "./queue-review-facts";
import { closedLines } from "./queue-review-view";
import { ReviewLogo } from "./ReviewLogo";
import { submittedVersionHref } from "./brand-submitted-view";
import type { ReviewLogoImage } from "./use-review-logo";
import { ActionLink } from "./ui/ActionLink";
import { formatTime } from "./view-model";
import {
  DISCLOSURE_CHEVRON_CLASSES,
  DISCLOSURE_CLASSES,
  disclosurePanelClasses,
  disclosureSummaryClasses,
} from "./ui/disclosure-classes";
import { IdentifiedMark, IdentifiedView } from "./ui/IdentifiedView";
import {
  ChevronRightIcon,
  CircleCheckIcon,
  ExternalLinkIcon,
  InfoIcon,
  PencilIcon,
  TriangleAlertIcon,
} from "./ui/icons";
import { LayerBadge } from "./ui/LayerBadge";
import { LogoPlate } from "./ui/LogoPlate";
import { PropertyList, type PropertyListItem } from "./ui/PropertyList";
import { ReviewChecks, type ReviewCheck } from "./ui/ReviewChecks";
import { Section } from "./ui/Section";
import { StatusBadge } from "./ui/StatusBadge";
import { Timeline } from "./ui/Timeline";

const t = messages.queueReview;

const LINE_CLASSES = "flex items-start gap-2 text-sm text-text-secondary";
const LINE_ICON_CLASSES = "mt-0.5 size-(--size-icon-sm) shrink-0";

/** « modifié après examen » beside what moved after the first reading (B §5): a word, never a colour alone. */
function StaleBadge() {
  return (
    <StatusBadge tone="warning" icon={PencilIcon}>
      {t.modifiedAfter}
    </StatusBadge>
  );
}

function PublicTitle({ title }: { title: string }) {
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {title}
      <LayerBadge layer="public" label={t.layers.public} />
    </span>
  );
}

/** À savoir (E05.1-S07 to S09): the alerts in words or none, then what kind of entry it is. */
export function KnowBlock({ view }: { view: OpenEntryResponse }) {
  const know = knowBlock(view);
  return (
    <Section variant="bo" title={t.sections.know} data-review-block="know">
      {know.alerts.length === 0 ? (
        <p className={LINE_CLASSES}>
          <CircleCheckIcon
            aria-hidden="true"
            className={`${LINE_ICON_CLASSES} text-feedback-success-icon`}
          />
          {t.alerts.none}
        </p>
      ) : (
        <>
          {know.alerts.map((alert) => (
            <p key={alert} className={LINE_CLASSES}>
              <TriangleAlertIcon
                aria-hidden="true"
                className={`${LINE_ICON_CLASSES} text-feedback-warning-icon`}
              />
              {alert}
            </p>
          ))}
          <p className={LINE_CLASSES}>{t.alerts.intro}</p>
        </>
      )}
      <p className={LINE_CLASSES}>
        <InfoIcon aria-hidden="true" className={LINE_ICON_CLASSES} />
        {know.kind}
      </p>
    </Section>
  );
}

function checkValue(
  row: CheckRow,
  view: OpenEntryResponse,
  logo: ReviewLogoImage,
) {
  if (row.shape === "logo") {
    return row.logo === null ? (
      <span className="flex items-center gap-3">
        <LogoPlate
          name={view.profile.brandName}
          size={48}
          shape="plate"
          missing="dashed"
        />
        <span className="text-sm text-text-tertiary">{t.check.noLogo}</span>
      </span>
    ) : (
      <ReviewLogo
        image={logo}
        label={row.logo.state === "active" ? t.logo.active : t.logo.inReview}
        brandName={view.profile.brandName}
      />
    );
  }
  if (row.value === null) {
    return <span className="text-sm text-text-tertiary">{t.unset}</span>;
  }
  return row.shape === "big" ? (
    <span className="font-display text-md font-bold">{row.value}</span>
  ) : (
    <p className="max-w-(--size-measure) whitespace-pre-wrap text-md">
      {row.value}
    </p>
  );
}

/** À contrôler (E05.1-S10 to S20): what the creators will read if the profile is published, and its questions. */
export function CheckBlock({
  view,
  changes,
  logo,
}: {
  view: OpenEntryResponse;
  changes: ChangeSet | null;
  /** The picture of the logo shown, as the screen read it. */
  logo: ReviewLogoImage;
}) {
  const items: ReviewCheck[] = checkRows(view, changes).map((row) => ({
    label: row.label,
    value: checkValue(row, view, logo),
    ...(row.meta === null ? {} : { meta: row.meta }),
    ...(row.before === null ? {} : { changed: { before: row.before } }),
    ...(row.near === null ? {} : { near: row.near }),
    reasons: row.questions,
    reasonsLabel:
      row.questions.length === 1 ? t.check.reasonsOne : t.check.reasonsMany,
    badges:
      row.internal || row.stale ? (
        <>
          {row.internal ? (
            <LayerBadge layer="internal" label={t.layers.internal} />
          ) : null}
          {row.stale ? <StaleBadge /> : null}
        </>
      ) : undefined,
  }));
  return (
    <Section
      variant="bo"
      title={<PublicTitle title={t.sections.check} />}
      actions={
        <ActionLink
          href={submittedVersionHref(view.entry.id)}
          external={t.preview.newTab}
          className="font-display no-underline hover:underline"
          data-preview-link=""
        >
          {t.preview.link}
          <ExternalLinkIcon
            aria-hidden="true"
            className="size-(--size-icon-sm) shrink-0"
          />
        </ActionLink>
      }
      data-review-block="check"
    >
      {/* E05.1-S12: the lead at 12 px, as drawn, under the title */}
      <p className="text-xs text-text-secondary">{t.check.lead}</p>
      <ReviewChecks
        items={items}
        labels={{
          changed: t.check.changed,
          before: t.check.before,
          reasons: t.check.reasonsMany,
        }}
      />
    </Section>
  );
}

function propertyItems(props: readonly Prop[]): PropertyListItem[] {
  return props.map((prop) => ({
    label: prop.label,
    value:
      prop.internal === true || prop.stale === true ? (
        <span className="inline-flex flex-wrap items-center gap-2">
          {prop.value}
          {prop.internal === true ? (
            <LayerBadge layer="internal" label={t.layers.internal} />
          ) : null}
          {prop.stale === true ? <StaleBadge /> : null}
        </span>
      ) : (
        prop.value
      ),
  }));
}

/** Ce qu'elle recherche (E05.1-S21): the properties filled only. */
export function LookBlock({
  view,
  changes,
}: {
  view: OpenEntryResponse;
  changes: ChangeSet | null;
}) {
  const props = lookProps(view, changes);
  if (props.length === 0) {
    return null;
  }
  return (
    <Section
      variant="bo"
      title={<PublicTitle title={t.sections.look} />}
      data-review-block="look"
    >
      <PropertyList items={propertyItems(props)} />
    </Section>
  );
}

/** Entreprise et conditions (E05.1-S22, S23): the properties filled, then what is not, on one line. */
export function ConditionsBlock({
  view,
  changes,
}: {
  view: OpenEntryResponse;
  changes: ChangeSet | null;
}) {
  const block = conditionsBlock(view, changes);
  return (
    <Section
      variant="bo"
      title={<PublicTitle title={t.sections.conditions} />}
      data-review-block="conditions"
    >
      {block.props.length === 0 ? null : (
        <PropertyList items={propertyItems(block.props)} />
      )}
      {block.unset === null ? null : (
        <p className="text-sm text-text-tertiary">{block.unset}</p>
      )}
    </Section>
  );
}

/** Compte (E05.1-S24): internal, one sentence. */
export function AccountBlock({ view }: { view: OpenEntryResponse }) {
  return (
    <Section
      variant="bo"
      title={
        <span className="inline-flex flex-wrap items-center gap-2">
          {t.sections.account}
          <LayerBadge layer="internal" label={t.layers.internal} />
        </span>
      }
      data-review-block="account"
    >
      <p className="text-sm text-text-primary">{accountLine(view)}</p>
    </Section>
  );
}

/**
 * The contact person (E05.1-S25; L2BS-7; D45, D46; RUJ-S §7): in the identified view, its hat says the logged read
 * with the hour the opening served; seen here only.
 */
export function ContactBlock({ view }: { view: OpenEntryResponse }) {
  const lines = contactProps(view.profile.contact);
  return (
    <Section
      variant="bo"
      title={
        <>
          {t.sections.contact}
          <IdentifiedMark label={t.parenthesized(t.contact.mark)} />
        </>
      }
      data-review-block="contact"
    >
      <IdentifiedView
        variant="block"
        label={t.contact.label}
        hat={t.contact.hat(formatTime(view.asOf))}
      >
        {lines.length === 0 ? (
          <p className="text-sm text-text-primary">{t.unset}</p>
        ) : (
          <PropertyList
            items={lines.map((line) => ({
              label: line.label,
              value: <span className="break-all">{line.value}</span>,
            }))}
          />
        )}
        <p className="text-xs text-text-secondary">{t.contact.lead}</p>
      </IdentifiedView>
    </Section>
  );
}

/** Historique de l'entrée (E05.1-S26): folded, the events the opening serves and none other. */
export function HistoryBlock({ view }: { view: OpenEntryResponse }) {
  const items = historyItems(view);
  return (
    <section
      aria-labelledby="review-history"
      data-review-block="history"
      className="flex flex-col border-t-(length:--border-width-thin) border-border-default pt-5"
    >
      <details className={DISCLOSURE_CLASSES}>
        <summary className={disclosureSummaryClasses("fold")}>
          <ChevronRightIcon
            aria-hidden="true"
            className={DISCLOSURE_CHEVRON_CLASSES}
          />
          <h2
            id="review-history"
            className="font-display text-md font-bold text-text-primary"
          >
            {t.sections.history}
          </h2>
          <span className="text-sm text-text-secondary">
            {t.history.events(items.length)}
          </span>
        </summary>
        <div className={disclosurePanelClasses("fold")}>
          <Timeline
            variant="bo"
            groups={[
              {
                items: items.map((item) => ({
                  time: item.time,
                  text: item.text,
                })),
              },
            ]}
          />
        </div>
      </details>
    </section>
  );
}

/** How a closed entry ended (B §5: in the column): who, when, the reason, the message the brand received. */
export function ClosedBlock({ view }: { view: OpenEntryResponse }) {
  const decision = view.entry.decision;
  return (
    <div data-review-closed="" className="flex flex-col gap-2">
      {closedLines(view).map((line) => (
        <p key={line} className="text-sm text-text-primary">
          {line}
        </p>
      ))}
      {decision?.memberMessage == null ? null : (
        <div className="flex flex-col gap-1 text-sm">
          <p className="font-semibold text-text-primary">{t.closed.message}</p>
          <p className="whitespace-pre-wrap text-text-secondary">
            {decision.memberMessage}
          </p>
        </div>
      )}
      {decision?.internalComment == null ? null : (
        <div className="flex flex-col gap-1 text-sm">
          <p className="font-semibold text-text-primary">{t.closed.comment}</p>
          <p className="whitespace-pre-wrap text-text-secondary">
            {decision.internalComment}
          </p>
        </div>
      )}
    </div>
  );
}
