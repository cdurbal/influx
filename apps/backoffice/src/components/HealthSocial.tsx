"use client";

// « Connecteurs sociaux et quotas » (SAI-07; docs/mvp/jalons/sai/ecrans.md §2; 17b §3.15): one row per active provider,
// read alone (`GET /v1/bo/social/health`, administrators), so that a failure leaves the other sections readable, with
// « Réessayer ». Read only: nothing is decided from here. The state is a word with a symbol, never the colour alone.
import { messages } from "@/messages/fr";
import { HELP_CLASSES } from "./auth-classes";
import { readSocialHealth } from "./backoffice-api";
import { TABULAR_CLASSES } from "./bo-classes";
import {
  LoadGate,
  SectionFrame,
  StateText,
  SUB_LINE_CLASSES,
} from "./HealthParts";
import { canReadSocialHealth, providerRowsOf } from "./health-social-view";
import { useMe } from "./Shell";
import { DenseTable } from "./ui/DenseTable";
import { useOpsRead } from "./use-ops-read";
import { formatTime } from "./view-model";

const t = messages.health.social;

const COLUMNS = [
  { id: "provider", label: t.columns.provider },
  { id: "quota", label: t.columns.quota },
  { id: "sync", label: t.columns.sync },
  { id: "error", label: t.columns.error },
  { id: "stale", label: t.columns.stale },
];

function Reader({ refresh }: { refresh: number }) {
  const { load, retry } = useOpsRead(readSocialHealth, refresh);
  return (
    <SectionFrame title={t.title} lead={t.lead}>
      <LoadGate load={load} retry={retry}>
        {(answer) =>
          answer.providers.length === 0 ? (
            <p className={HELP_CLASSES}>{t.empty}</p>
          ) : (
            <>
              <DenseTable
                caption={t.title}
                landmark={false}
                columns={COLUMNS}
                state="ready"
                rows={providerRowsOf(answer).map((row) => ({
                  id: row.networkCode,
                  attributes: { "data-social-provider": row.networkCode },
                  cells: [
                    <span key="provider" className="font-semibold">
                      {row.network}
                    </span>,
                    <span key="quota" className={TABULAR_CLASSES}>
                      {row.quota.figure}
                      <span className={SUB_LINE_CLASSES}>
                        <StateText tone={row.quota.tone}>
                          {row.quota.state}
                        </StateText>
                      </span>
                    </span>,
                    <StateText key="sync" tone={row.sync.tone}>
                      {row.sync.label}
                    </StateText>,
                    row.error === null ? (
                      messages.health.social.error.none
                    ) : (
                      <span key="error">
                        {row.error.words}
                        <span className={`${SUB_LINE_CLASSES} font-mono`}>
                          {row.error.code}
                        </span>
                      </span>
                    ),
                    <StateText key="stale" tone={row.stale.tone}>
                      {row.stale.label}
                    </StateText>,
                  ],
                }))}
              />
              <p className={HELP_CLASSES}>{t.asOf(formatTime(answer.asOf))}</p>
            </>
          )
        }
      </LoadGate>
    </SectionFrame>
  );
}

/** Administrators alone: another role makes no call (the screen is theirs already, and apps/api refuses the rest). */
export function SocialHealthSection({ refresh }: { refresh: number }) {
  const me = useMe();
  return canReadSocialHealth(me.role) ? <Reader refresh={refresh} /> : null;
}
