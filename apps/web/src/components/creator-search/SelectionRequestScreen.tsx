"use client";

// « Demander une sélection à l'équipe INFLUXX » (docs/mvp/10 RG1, RG61, RG61.1 to RG61.6, CA39; 17 §4.4, §4.9; D45, D46,
// D48, D78; jalons/l3f, commits 10 and 11; jalons/ruh line 08, E09 §10): the child of M4 that the permanent button
// leads to, and the one entry of RG61 outside a selection. It takes the criteria and the campaign of the search back from
// the address (reprise) and offers to join the selection of the address, when it is one of the brand's and holds a
// creator (E09-Q9: ticked by default, one read of the lists, the identifier sent and never an alias). The form is the one
// of the block « Et ensuite ? » of a selection: a free message of a few words (optional, bounded: no e-mail nor
// telephone, everything goes through INFLUXX) sent to the INFLUXX team alone. The confirmation names a DELAY (the day the
// team answers by, as the base fixed it), never a promise of a result or of a contact; no creator is told, nothing leaves
// INFLUXX (D45, CA64). The request stays possible with the search closed (RG61, permanent). The page of a brand: any
// other role finds no such page.
import { notFound } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  BACK_ICON_CLASSES,
  BACK_LINK_CLASSES,
} from "@/components/account/account-classes";
import { useMember } from "@/components/member/member-context";
import { Card } from "@/components/member/ui/Card";
import { PageBackContext, PageHeader } from "@/components/member/ui/PageHeader";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { CARD_TITLE } from "@/components/member/ui/heading-classes";
import { buttonClasses } from "@/components/member/ui/button-classes";
import { ChevronLeftIcon } from "@/components/ui/icons";
import type { AppLocale } from "@/i18n/routing";
import { Link } from "@/i18n/navigation";
import {
  REQUEST_STACK_CLASSES,
  SEARCH_PAGE_CLASSES,
} from "./creator-search-classes";
import { criteriaOf } from "./creator-search-view";
import { RequestSent, SelectionRequestForm } from "./SelectionRequestForm";
import { searchHref, type SearchPlace } from "./shortlists-view";
import { useJoinableList } from "./use-joinable-list";
import { useSearchLabels } from "./use-search-labels";
import { useOriginCampaigns } from "./use-search-sources";
import { useSelectionRequest } from "./use-selection-request";

export function SelectionRequestScreen({ place }: { place: SearchPlace }) {
  const { me } = useMember();
  if (me.role !== "advertiser") {
    notFound();
  }
  return <SelectionRequestView place={place} />;
}

function SelectionRequestView({ place }: { place: SearchPlace }) {
  const t = useTranslations("creatorSearch");
  const tAccount = useTranslations("account");
  const locale = useLocale() as AppLocale;
  const labels = useSearchLabels();
  const { signedOut } = useMember();
  const onSignedOut = () => signedOut(null);
  const campaigns = useOriginCampaigns();
  const criteria = criteriaOf(place.query.filters, labels);
  const joinable = useJoinableList(place.listId, onSignedOut);
  const request = useSelectionRequest({
    filters: place.query.filters,
    askedCampaignId: place.query.campaignId,
    listCampaignId: null,
    admittedCampaignIds: null,
    joinable: joinable.phase === "done" ? joinable.list : null,
    onSignedOut,
  });
  const { status } = request;

  const back = (
    <Link href={searchHref(locale, place)} className={BACK_LINK_CLASSES}>
      <span className="sr-only">{tAccount("hub.backPrefix")} </span>
      <ChevronLeftIcon aria-hidden="true" className={BACK_ICON_CLASSES} />
      {t("selectionRequest.back")}
    </Link>
  );
  return (
    <PageBackContext value={back}>
      <div className={SEARCH_PAGE_CLASSES}>
        <PageHeader title={t("selectionRequest.title")} />
        {status.kind === "sent" ? (
          <>
            <RequestSent
              answerBy={status.answerBy}
              joined={status.joined}
              level={2}
            />
            <div>
              <Link
                href={searchHref(locale, place)}
                className={buttonClasses("secondary")}
              >
                {t("selectionRequest.sent.back")}
              </Link>
            </div>
          </>
        ) : (
          <>
            <p className="text-md text-text-secondary">
              {t("selectionRequest.explain")}
            </p>
            <Card>
              <div className={REQUEST_STACK_CLASSES}>
                <h2 className={CARD_TITLE}>{t("selectionRequest.recap")}</h2>
                {criteria.length === 0 ? (
                  <p className="text-md text-text-secondary">
                    {t("selectionRequest.recapNone")}
                  </p>
                ) : (
                  <ul
                    data-request-criteria=""
                    className="m-0 flex list-none flex-col gap-1 p-0 text-md text-text-primary"
                  >
                    {criteria.map((criterion) => (
                      <li key={criterion.id}>{criterion.label}</li>
                    ))}
                  </ul>
                )}
              </div>
            </Card>
            <Card>
              {joinable.phase === "reading" ? (
                <Skeleton
                  shape="field"
                  count={2}
                  label={t("lists.loading")}
                  data-state="loading"
                />
              ) : (
                <SelectionRequestForm
                  request={request}
                  campaigns={campaigns.state}
                  explainWithoutList={false}
                  label={t("selectionRequest.title")}
                />
              )}
            </Card>
          </>
        )}
      </div>
    </PageBackContext>
  );
}
