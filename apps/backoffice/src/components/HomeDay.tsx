// « Aujourd'hui » (E04.1-S42 to S44; 05 RG105): the counters of the day as served, in two lists. A share
// under its objective carries an icon and a read word, never the colour alone. Brevo and Apollo are two
// figures, never added up here.
import type { AccountCountersResponse } from "@influx/contracts/backoffice-accounts";
import Link from "next/link";
import { messages } from "@/messages/fr";
import { hrefOfSection } from "./bo-nav";
import { ErrorNotice } from "./ErrorNotice";
import {
  ICON_CLASSES,
  INLINE_LINK_CLASSES,
  TWO_COLUMNS_CLASSES,
  WARNING_FIGURE_CLASSES,
} from "./home-classes";
import { belowObjective } from "./home-view";
import { HomeSkeleton } from "./HomeSkeleton";
import { ServicesLink } from "./ServicesLink";
import { TriangleAlertIcon } from "./ui/icons";
import { PropertyList } from "./ui/PropertyList";
import { Section } from "./ui/Section";
import type { Block } from "./use-block";
import { countryName, formatDay, sharePercent } from "./view-model";

const t = messages.home;

function Share({ share }: { share: { synced: number; eligible: number } }) {
  const words = t.share(
    sharePercent(share.synced, share.eligible),
    share.synced,
    share.eligible,
  );
  if (!belowObjective(share)) {
    return <span className="tabular-nums">{words}</span>;
  }
  return (
    <span className={`${WARNING_FIGURE_CLASSES} tabular-nums`}>
      <TriangleAlertIcon aria-hidden="true" className={ICON_CLASSES} />
      {words}
      <span className="sr-only">{t.belowObjectiveRead}</span>
    </span>
  );
}

function Figures({ counters }: { counters: AccountCountersResponse }) {
  const { signups, unhandledFailures } = counters;
  const countries = counters.topCountries
    .map((row) => t.countryCount(countryName(row.countryCode), row.count))
    .join(" · ");
  return (
    <div className={TWO_COLUMNS_CLASSES}>
      <PropertyList
        items={[
          {
            label: t.signupsLabel,
            value: (
              <span className="tabular-nums">
                {t.signups(signups.total, signups.advertiser, signups.creator)}
              </span>
            ),
          },
          {
            label: t.countriesLabel,
            value: (
              <span className="tabular-nums">
                {t.countries(countries, counters.otherCountries)}
              </span>
            ),
          },
        ]}
      />
      <PropertyList
        items={[
          {
            label: t.brevoWithinHour,
            value: <Share share={counters.brevoWithinHour} />,
          },
          {
            label: t.apolloWithin24Hours,
            value: <Share share={counters.apolloWithin24Hours} />,
          },
          {
            label: t.failuresLabel,
            value: (
              <span className="tabular-nums">
                {t.failures(unhandledFailures.brevo, unhandledFailures.apollo)}
                {t.failuresSeparator}
                <Link
                  href={hrefOfSection("syncFailures")}
                  className={INLINE_LINK_CLASSES}
                >
                  {t.seeFailures}
                </Link>{" "}
                <ServicesLink />
              </span>
            ),
          },
        ]}
      />
    </div>
  );
}

export function HomeDay({
  counters,
}: {
  counters: Block<AccountCountersResponse>;
}) {
  return (
    <Section
      variant="bo"
      title={
        counters.data === null
          ? t.countersPending
          : t.countersTitle(formatDay(counters.data.day))
      }
    >
      {counters.data !== null ? (
        <Figures counters={counters.data} />
      ) : counters.failed ? (
        <ErrorNotice>{t.countersError}</ErrorNotice>
      ) : (
        <HomeSkeleton />
      )}
    </Section>
  );
}
