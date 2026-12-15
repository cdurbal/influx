"use client";

// PD6 (J8S-1): the weekly review of the confirmations made alone, week by week, each in words with its
// request. Folded at the foot of the dashboard (F0 4), for the admins alone; a failed read opens it.
import type { DegradedReviewResponse } from "@influx/contracts/backoffice-actions";
import Link from "next/link";
import { messages } from "@/messages/fr";
import { useTeamNames } from "./DualControlScreens";
import { ErrorNotice } from "./ErrorNotice";
import {
  INLINE_LINK_CLASSES,
  REVIEW_CLASSES,
  SECONDARY_CLASSES,
} from "./home-classes";
import { HomeSkeleton } from "./HomeSkeleton";
import { Disclosure } from "./ui/Disclosure";
import type { Block } from "./use-block";
import { formatDateTime, personName } from "./view-model";

const t = messages.home.degraded;

function Weeks({ data }: { data: DegradedReviewResponse }) {
  const names = useTeamNames();
  return (
    <div className="flex flex-col gap-3">
      <p className={SECONDARY_CLASSES}>{t.lead(data.weeks)}</p>
      {data.review.length === 0 ? (
        <p className={SECONDARY_CLASSES}>{t.empty(data.weeks)}</p>
      ) : (
        data.review.map((week) => (
          <div key={week.week} className="flex flex-col gap-1">
            <h3 className="font-display text-sm font-bold">
              {t.week(week.week, week.confirmations.length)}
            </h3>
            <ul className="flex flex-col gap-1 text-sm">
              {week.confirmations.map((confirmation) => (
                <li key={confirmation.id}>
                  {t.line(
                    messages.dualControl.actions[confirmation.actionCode] ??
                      confirmation.actionCode,
                    messages.dualControl.reasons[confirmation.reasonCode] ??
                      confirmation.reasonCode,
                    personName(names, confirmation.requestedBy),
                    formatDateTime(confirmation.requestedAt),
                    formatDateTime(confirmation.confirmedAt),
                    confirmation.executed,
                  )}{" "}
                  <Link
                    href={`/double-validation/${confirmation.id}`}
                    className={INLINE_LINK_CLASSES}
                  >
                    {t.open}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))
      )}
    </div>
  );
}

export function HomeReview({
  review,
}: {
  review: Block<DegradedReviewResponse>;
}) {
  const count = review.data?.review.reduce(
    (total, week) => total + week.confirmations.length,
    0,
  );
  return (
    <section aria-label={t.title} className={REVIEW_CLASSES}>
      <Disclosure
        variant="group"
        summary={count === undefined ? t.title : t.summary(t.title, count)}
        forceOpen={review.data === null && review.failed}
      >
        {review.data !== null ? (
          <Weeks data={review.data} />
        ) : review.failed ? (
          <ErrorNotice>{t.error}</ErrorNotice>
        ) : (
          <HomeSkeleton />
        )}
      </Disclosure>
    </section>
  );
}
