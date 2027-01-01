"use client";

// The "Santé technique" screen (E21.7, proto-bo-admin state `sante`; docs/mvp/02 §20.5; 15 RG165; 17b §3.15):
// the head with its hour of reading and « Actualiser », then seven sections, the three the mockup draws first
// (availability, worker and tasks, error groups) and the three kept from the screen before it (open alerts,
// traffic per route, processes and base) and the social connectors and quotas (SAI-07). ADMINS ONLY, READ ONLY, workstation only (on a phone the shell
// draws C67). The sections read apart, so that one that fails leaves the others readable; the whole screen is
// read again every minute while the tab is visible, or on request. An agent who reaches the address is refused
// by apps/api (and the attempt journaled): the screen then asks once, to leave that trace, and says so.
import { useEffect, useState } from "react";
import { messages } from "@/messages/fr";
import { readOpsStatus } from "./backoffice-api";
import { ErrorNotice } from "./ErrorNotice";
import { ErrorsSection } from "./HealthErrors";
import { ProcessesSection } from "./HealthProcesses";
import {
  AlertsSection,
  AvailabilitySection,
  WorkerSection,
} from "./HealthStatus";
import { SocialHealthSection } from "./HealthSocial";
import { TrafficSection } from "./HealthTraffic";
import { ICON_CLASSES } from "./home-classes";
import { useMe } from "./Shell";
import { Button } from "./ui/Button";
import { RefreshCwIcon } from "./ui/icons";
import { PageHeader } from "./ui/PageHeader";
import { useOpsRead } from "./use-ops-read";
import { formatTime } from "./view-model";

const t = messages.health;

/** The screen is read again every minute: the probe and the samples are written at that pace. */
const REFRESH_EVERY_MS = 60_000;

function Refused() {
  // one call, for the trace of the attempt (05 CA63); the answer is the refusal
  useEffect(() => {
    void readOpsStatus();
  }, []);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t.title} className="-my-4" />
      <ErrorNotice>{t.forbidden}</ErrorNotice>
    </div>
  );
}

function Health() {
  const [refresh, setRefresh] = useState(0);
  const [refreshedAt, setRefreshedAt] = useState(() => new Date());
  // one read for the probe, the worker and the open alerts, drawn in three sections
  const status = useOpsRead(readOpsStatus, refresh);

  function again() {
    setRefresh((count) => count + 1);
    setRefreshedAt(new Date());
  }

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") {
        setRefresh((count) => count + 1);
        setRefreshedAt(new Date());
      }
    }, REFRESH_EVERY_MS);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t.title}
        lead={t.lead}
        className="-my-4 max-w-(--container-bo-page)"
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm text-text-secondary tabular-nums">
              {t.refreshedAt(formatTime(refreshedAt.toISOString()))}
            </p>
            <Button
              variant="secondary"
              icon={
                <RefreshCwIcon aria-hidden="true" className={ICON_CLASSES} />
              }
              onClick={again}
            >
              {t.refresh}
            </Button>
          </div>
        }
      />
      <AvailabilitySection {...status} />
      <WorkerSection {...status} />
      <ErrorsSection refresh={refresh} />
      <AlertsSection {...status} />
      <SocialHealthSection refresh={refresh} />
      <TrafficSection refresh={refresh} />
      <ProcessesSection refresh={refresh} />
    </div>
  );
}

export function HealthScreen() {
  const me = useMe();
  return me.role === "admin" ? <Health /> : <Refused />;
}
