"use client";

// « Et ensuite ? » at the foot of a selection (E09.3-S01 to S09; docs/mvp/10 RG61, RG61.1 to RG61.6, CA39; D45, D46;
// jalons/ruh line 08): the way from the selection to the INFLUXX team, in one card with three states. At rest, a
// sentence and the one main action; opened, the form of the request (the selection ticked by default, a campaign, a few
// words) with « Annuler », which folds it back and keeps what was typed in the memory of the page (E09-Q12); sent,
// the day the team answers by. An empty selection can still ask: the request goes without a selection (E09-Q8) and the
// sentence at rest does not speak of profiles. Nothing here reaches a creator (RG61.5): the team alone reads it.
import type { ShortlistSummary } from "@influx/contracts/shortlists";
import { useTranslations } from "next-intl";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Button } from "@/components/member/ui/Button";
import { Card } from "@/components/member/ui/Card";
import { InnerPanel } from "@/components/member/ui/InnerPanel";
import { CARD_TITLE } from "@/components/member/ui/heading-classes";
import { REQUEST_STACK_CLASSES } from "./creator-search-classes";
import { EMPTY_QUERY } from "./creator-search-view";
import { RequestSent, SelectionRequestForm } from "./SelectionRequestForm";
import type { JoinableList } from "./shortlists-view";
import type { OriginCampaign, SourceState } from "./use-search-sources";
import { useSelectionRequest } from "./use-selection-request";

export function SelectionRequestBlock({
  list,
  creatorCount,
  campaigns,
  onSignedOut,
}: {
  list: ShortlistSummary;
  /** The creators the list holds as it is shown: none, and the request cannot join it (RG61.1). */
  creatorCount: number;
  campaigns: SourceState<OriginCampaign[]>;
  onSignedOut: () => void;
}) {
  const t = useTranslations("creatorSearch");
  const headingId = useId();
  const joinable = useMemo<JoinableList | null>(
    () =>
      creatorCount === 0
        ? null
        : { id: list.id, name: list.name, count: creatorCount },
    [creatorCount, list.id, list.name],
  );
  const request = useSelectionRequest({
    filters: EMPTY_QUERY.filters,
    askedCampaignId: null,
    listCampaignId: list.campaignId,
    admittedCampaignIds:
      campaigns.phase === "ready"
        ? campaigns.value.map((item) => item.id)
        : null,
    joinable,
    onSignedOut,
  });
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const backToOpener = useRef(false);

  // the focus goes to the first control when the form opens (S03, else the campaign), and back to the button when it folds
  useEffect(() => {
    if (open) {
      panel.current
        ?.querySelector<HTMLElement>("[data-attach-selection], select")
        ?.focus();
    } else if (backToOpener.current) {
      backToOpener.current = false;
      opener.current?.focus();
    }
  }, [open]);

  const { status } = request;
  return (
    <Card as="section" aria-labelledby={headingId} data-request-block="">
      <div className={REQUEST_STACK_CLASSES}>
        <h2 id={headingId} className={CARD_TITLE}>
          {t("selectionRequest.next.title")}
        </h2>
        {status.kind === "sent" ? (
          <RequestSent
            answerBy={status.answerBy}
            joined={status.joined}
            level={3}
          />
        ) : open ? (
          <div ref={panel}>
            <InnerPanel title={t("selectionRequest.title")}>
              <SelectionRequestForm
                request={request}
                campaigns={campaigns}
                explainWithoutList
                label={t("selectionRequest.title")}
                onCancel={() => {
                  backToOpener.current = true;
                  setOpen(false);
                }}
              />
            </InnerPanel>
          </div>
        ) : (
          <>
            <p className="text-sm text-text-primary">
              {joinable === null
                ? t("selectionRequest.explain")
                : t("selectionRequest.next.text")}
            </p>
            <div>
              <Button
                ref={opener}
                onClick={() => setOpen(true)}
                className="max-sm:w-full"
                data-open-request=""
              >
                {t("request.link")}
              </Button>
            </div>
          </>
        )}
      </div>
    </Card>
  );
}
