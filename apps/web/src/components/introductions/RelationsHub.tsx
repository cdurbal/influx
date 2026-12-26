"use client";

// The page-menu of « Mises en relation » (docs/mvp/17 §2.1, §2.3, §4.6; D74; jalons/l4b line 08): the page of the
// fourth entry of a brand. One row per page of the rubric, in the order of RELATIONS_PAGES, each a label and a sentence
// with a chevron, a counter on « Demandes » (the requests that still wait for an answer, as the base counts them for P5)
// and one on « Invitations » (the introductions the brand is invited to answer, L4D line 08: its own, nothing of the
// other party, RG73); the label's link is stretched over the row. A list in <main>, never a <nav>: the shell's is the one navigation
// landmark. « Conversations » joins them with the messaging (L4F). A creator finds a page that does not exist.
import { notFound } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useMember } from "@/components/member/member-context";
import { CounterBadge } from "@/components/member/ui/CounterBadge";
import { PageFrame } from "@/components/member/ui/PageFrame";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { RowList } from "@/components/member/ui/RowList";
import { memberPagePath, RELATIONS_PAGES } from "@/lib/member-paths";
import { readOwnIntroductions } from "./applications-api";
import { readCounters } from "./introductions-api";
import { invitationsCounterOf } from "./invitations-view";
import { requestsCounterOf } from "./requests-view";

export function RelationsHub() {
  const { me } = useMember();
  if (me.role !== "advertiser") {
    notFound();
  }
  return <Hub />;
}

function Hub() {
  const t = useTranslations("introductions.relations");
  const locale = useLocale();
  const { signedOut } = useMember();
  // The counter is a convenience: a failed read draws none, the link is there all the same.
  const [waiting, setWaiting] = useState(0);
  const [invited, setInvited] = useState(0);

  useEffect(() => {
    let current = true;
    void readCounters().then((result) => {
      if (!current) {
        return;
      }
      if (result.kind === "unauthenticated") {
        signedOut(null);
        return;
      }
      if (result.kind === "ok") {
        setWaiting(requestsCounterOf(result.data)?.used ?? 0);
      }
    });
    void readOwnIntroductions().then((result) => {
      if (current && result.kind === "ok") {
        setInvited(invitationsCounterOf(result.data.introductions));
      }
    });
    return () => {
      current = false;
    };
  }, [signedOut]);

  return (
    <PageFrame variant="narrow">
      <PageHeader titleSize="section" title={t("title")} />
      <RowList
        variant="hub"
        label={t("title")}
        items={RELATIONS_PAGES.map((page) => ({
          id: page,
          href: memberPagePath(page, locale as "fr" | "en"),
          title: t(`items.${page}.title`),
          sub: t(`items.${page}.sub`),
          // The conversations carry no counter here: their unread numbers are the API's, one per space, on their page.
          end:
            page === "advertiserRequests" ? (
              <CounterBadge
                count={waiting}
                label={t("waiting", { count: waiting })}
              />
            ) : page === "introductionInvitations" ? (
              <CounterBadge
                count={invited}
                label={t("waitingInvitations", { count: invited })}
              />
            ) : undefined,
        }))}
      />
    </PageFrame>
  );
}
