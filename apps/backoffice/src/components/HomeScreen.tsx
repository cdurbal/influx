"use client";

// E04.1, the dashboard (docs/mvp/jalons/ruj; D109; proto-bo-accueil; 15 §C RG15 to RG24, read only):
// « Arrêté à » and « Actualiser », what to handle now, the files, the alerts, the day, then for the admins
// the weekly review. Each block reads, loads and fails on its own; the counters of the files are the ones
// the shell reads for the rail. Nothing refreshes on its own: « Actualiser » reads every block again,
// lights the numbers that changed and says it once.
import { useState } from "react";
import { messages } from "@/messages/fr";
import {
  readAlerts,
  readCounters,
  readDegradedReview,
  readQueueAttention,
} from "./backoffice-api";
import { ErrorNotice } from "./ErrorNotice";
import { FLASH_CLASSES, SECONDARY_CLASSES } from "./home-classes";
import { changesOf, changeWords, oldestOf } from "./home-view";
import { HomeAlerts } from "./HomeAlerts";
import { HomeAttention } from "./HomeAttention";
import { HomeDay } from "./HomeDay";
import { HomeFiles } from "./HomeFiles";
import { HomeReview } from "./HomeReview";
import { useMe } from "./Shell";
import { useAnnouncer } from "./ui/Announcer";
import { Button } from "./ui/Button";
import { cn } from "./ui/class-names";
import { RefreshCwIcon } from "./ui/icons";
import { PageHeader } from "./ui/PageHeader";
import { useBlock } from "./use-block";
import { useQueueOverview } from "./use-queue-overview";
import { formatTime } from "./view-model";

const t = messages.home;

export function HomeScreen() {
  const me = useMe();
  const admin = me.role === "admin";
  const announce = useAnnouncer();
  const { overview, failed, refresh, flashed, flash } = useQueueOverview();
  const attention = useBlock(readQueueAttention);
  const alerts = useBlock(readAlerts);
  const counters = useBlock(readCounters);
  // apps/api refuses the review to an agent, and journals the refusal: it is not asked for.
  const review = useBlock(readDegradedReview, admin);
  const [busy, setBusy] = useState(false);
  const [refreshFailed, setRefreshFailed] = useState(false);
  // The oldest instant served (E04-Q12); the counters of the day carry none.
  const stamp = oldestOf([
    overview?.asOf,
    attention.data?.asOf,
    alerts.data?.evaluatedAt,
  ]);

  async function actualise() {
    setBusy(true);
    const before = overview;
    const [after, ...blocks] = await Promise.all([
      refresh(),
      attention.reload(),
      alerts.reload(),
      counters.reload(),
      ...(admin ? [review.reload()] : []),
    ]);
    setBusy(false);
    const complete = after !== null && blocks.every((block) => block !== null);
    setRefreshFailed(!complete);
    if (!complete) {
      return;
    }
    const changes = changesOf(before ?? after, after);
    flash(new Set([...changes.keys, "stamp"]));
    announce(t.refreshed(formatTime(after.asOf), changeWords(changes)));
  }

  return (
    <>
      <PageHeader
        title={t.title}
        className="-my-4"
        actions={
          <div
            className={cn(
              "flex flex-wrap items-center gap-3",
              SECONDARY_CLASSES,
            )}
          >
            {stamp === null ? null : (
              <p>
                {t.stoppedAt}{" "}
                <span
                  key={flashed.run}
                  data-figure="stamp"
                  className={cn(
                    "tabular-nums",
                    flashed.keys.has("stamp") && FLASH_CLASSES,
                  )}
                >
                  {formatTime(stamp)}
                </span>
              </p>
            )}
            <Button
              variant="secondary"
              icon={
                <RefreshCwIcon
                  aria-hidden="true"
                  className="size-(--size-icon-sm)"
                />
              }
              busy={busy}
              onClick={() => void actualise()}
            >
              {t.refresh}
            </Button>
          </div>
        }
      />
      {refreshFailed && stamp !== null ? (
        <ErrorNotice>{t.refreshFailed(formatTime(stamp))}</ErrorNotice>
      ) : null}
      <HomeAttention attention={attention} totals={overview?.totals} />
      <HomeFiles overview={overview} failed={failed} flashed={flashed} />
      <HomeAlerts alerts={alerts} />
      <HomeDay counters={counters} />
      {admin ? <HomeReview review={review} /> : null}
    </>
  );
}
