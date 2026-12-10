"use client";

// "Mes campagnes" (E12.1; docs/mvp/17 §2.6, §4.3, §4.9; 09 RG3, RG10, RG90, RG108, CA2, CA2-bis, CA10, CA74; D86;
// jalons/rug, commit 06, modele-po.md E12-Q2 to Q5, Q9, modele-ux.md §4, rug/textes.md): the brand's campaigns in three
// groups (to do, running, finished), each row a C06 whose whole line leads to the campaign (a draft is taken up where
// it was left, the review at « Corriger ») with its state in C13 and its precision under it, the reason of a refusal
// and its next step under the row. « Créer une campagne » is always there (D86: a draft before the profile, only the
// sending waits for it, CA2) and, as long as the profile is not published, a notice says so, with the way to the profile
// for a draft or a refused one. Loading, empty, unavailable are written. The list is the API's: nothing here ranks,
// counts what is missing or computes. No amount (CLAUDE.md §2), no delay (RU-29, D94). A creator finds a page that
// does not exist (T14.3).
// RUG-fix-6 (F1 return 2, D99): a draft, a refused or a submitted campaign carries « Supprimer » under its title (the
// grid of a campaign row has no column for an action, EC-RUG-fix-6-1); a confirmation C27 says what leaves and that it
// is final; once deleted, the row leaves, the announcer says so and the focus goes to the title of the page.
import type { CampaignSummary } from "@influx/contracts/campaign";
import { notFound } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentType,
} from "react";
import { useMember } from "@/components/member/member-context";
import {
  campaignBadgeOf,
  formatCivilLineDate,
  formatLineDate,
} from "@/components/member/member-home-view";
import { ActionLink } from "@/components/member/ui/ActionLink";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { Card } from "@/components/member/ui/Card";
import { Dialog } from "@/components/member/ui/Dialog";
import { Disclosure } from "@/components/member/ui/Disclosure";
import { EmptyState } from "@/components/member/ui/EmptyState";
import { Notice } from "@/components/member/ui/Notice";
import { PageFrame } from "@/components/member/ui/PageFrame";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { RowList, type RowListItem } from "@/components/member/ui/RowList";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { StatusBadge } from "@/components/member/ui/StatusBadge";
import { CARD_TITLE } from "@/components/member/ui/heading-classes";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import {
  CircleCheckIcon,
  ClockIcon,
  HourglassIcon,
  PlusIcon,
  TriangleAlertIcon,
} from "@/components/ui/icons";
import { useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import {
  CAMPAIGN_PAGE,
  memberPageHref,
  memberPagePath,
  memberStepPath,
} from "@/lib/member-paths";
import { createCampaignDraft, readCampaignList } from "./campaign-api";
import {
  CAMPAIGN_FIRST_STEPS_CLASSES,
  CAMPAIGN_GROUP_CLASSES,
  CAMPAIGN_GROUP_COUNT_CLASSES,
  CAMPAIGN_GROUP_TITLE_CLASSES,
  CAMPAIGN_ROW_ACTION_CLASSES,
  CAMPAIGN_ROW_NOTE_CLASSES,
  CAMPAIGN_ROW_REASON_CLASSES,
  CAMPAIGN_ROW_STATE_CLASSES,
  CAMPAIGN_ROW_SUB_CLASSES,
  CAMPAIGN_ROW_WITHDRAW_CLASSES,
} from "./campaign-classes";
import {
  campaignGroupsOf,
  campaignMinutesOf,
  campaignRowNoteOf,
  campaignRowSubOf,
  campaignWithdrawalOf,
  draftHintShownOf,
  type CampaignListGroup,
} from "./campaign-list-view";
import { reviewProfileNoticeOf } from "./campaign-review-view";
import { STATUS_TONES } from "./campaign-view";
import {
  useCampaignWithdrawal,
  type CampaignWithdrawal,
} from "./use-campaign-withdrawal";

type ListState =
  | { kind: "loading" }
  | { kind: "ready"; campaigns: readonly CampaignSummary[] }
  | { kind: "unavailable" };

/** The icon of a state in the list: the clock of a pause here, as the mockup draws it (E12.1-S17). */
const STATE_ICONS: Readonly<
  Record<
    string,
    ComponentType<{ className?: string; "aria-hidden"?: "true" }> | undefined
  >
> = {
  "triangle-alert": TriangleAlertIcon,
  "circle-check": CircleCheckIcon,
  hourglass: HourglassIcon,
  pause: ClockIcon,
};

/** The page of a brand; any other role finds a page that does not exist (18 T14.3, T14.4). */
export function CampaignListScreen() {
  const { me } = useMember();
  if (me.role !== "advertiser") {
    notFound();
  }
  return <CampaignListView />;
}

function CampaignListView() {
  const t = useTranslations("campaign");
  const locale = useLocale();
  const router = useRouter();
  const { signedOut, brandProfile } = useMember();
  const [state, setState] = useState<ListState>({ kind: "loading" });
  const [creating, setCreating] = useState<"idle" | "busy" | "failed">("idle");
  const announce = useAnnouncer();
  const titleRef = useRef<HTMLHeadingElement>(null);
  // A deleted row leaves no opener to give the focus back to: the title of the page takes it, once drawn.
  const focusTitle = useRef(false);
  const withdrawal = useCampaignWithdrawal({
    onWithdrawn: (campaign) => {
      setState((current) =>
        current.kind === "ready"
          ? {
              kind: "ready",
              campaigns: current.campaigns.filter(
                ({ id }) => id !== campaign.id,
              ),
            }
          : current,
      );
      announce(
        t("list.withdraw.done", {
          title: campaign.title ?? t("list.untitled"),
        }),
      );
      focusTitle.current = true;
    },
  });

  useEffect(() => {
    if (focusTitle.current) {
      focusTitle.current = false;
      titleRef.current?.focus();
    }
  }, [state]);

  const load = useCallback(async () => {
    setState({ kind: "loading" });
    const result = await readCampaignList();
    if (result.kind === "ok") {
      setState({ kind: "ready", campaigns: result.data.campaigns });
    } else if (result.kind === "unauthenticated") {
      signedOut(null);
    } else {
      setState({ kind: "unavailable" });
    }
  }, [signedOut]);

  useEffect(() => {
    // The read starts once, at the mount; its answer is the state of the screen.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  async function create() {
    if (creating === "busy") {
      return;
    }
    setCreating("busy");
    const result = await createCampaignDraft();
    if (result.kind === "ok") {
      router.push(memberPageHref("advertiserCampaign", locale, result.data.id));
    } else if (result.kind === "unauthenticated") {
      signedOut(null);
    } else {
      setCreating("failed");
    }
  }

  // D86: the draft never waits for the profile; while the profile is read, nothing is said of it.
  const profile = brandProfile.state;
  const notice = reviewProfileNoticeOf(
    profile.kind === "ready" ? profile.summary.status : null,
  );

  return (
    <PageFrame variant="narrow" data-campaign-list="">
      <PageHeader
        title={t("list.title")}
        titleRef={titleRef}
        actions={
          <Button
            busy={creating === "busy"}
            busyLabel={t("list.creating")}
            icon={
              <PlusIcon aria-hidden="true" className="size-(--size-icon-md)" />
            }
            onClick={() => void create()}
          >
            {t("list.create")}
          </Button>
        }
      />
      {creating === "failed" ? (
        <ErrorNotice>{t("list.createFailed")}</ErrorNotice>
      ) : null}
      {notice === null ? null : (
        <ProfileNotice notice={notice} locale={locale} />
      )}
      {state.kind === "loading" ? (
        <Skeleton shape="row" count={3} label={t("list.loading")} />
      ) : state.kind === "unavailable" ? (
        <EmptyState
          kind="error"
          title={t("list.unavailable")}
          action={
            <Button variant="secondary" onClick={() => void load()}>
              {t("list.retry")}
            </Button>
          }
        />
      ) : state.campaigns.length === 0 ? (
        <FirstCampaign />
      ) : (
        <>
          {campaignGroupsOf(state.campaigns).map((group) => (
            <CampaignGroup
              key={group.key}
              group={group}
              locale={locale}
              ask={withdrawal.ask}
            />
          ))}
          {draftHintShownOf(state.campaigns) ? (
            <p data-list-draft-hint="" className="text-sm text-text-secondary">
              {t("list.draftHint")}
            </p>
          ) : null}
        </>
      )}
      <WithdrawalDialog withdrawal={withdrawal} />
    </PageFrame>
  );
}

/**
 * The confirmation of a deletion (C27): what leaves and that it is final, the review it leaves for a submitted one;
 * « Annuler » first and focused, « Supprimer » last. A refusal is told inside it and removes nothing.
 */
function WithdrawalDialog({ withdrawal }: { withdrawal: CampaignWithdrawal }) {
  const t = useTranslations("campaign");
  const cancelRef = useRef<HTMLButtonElement>(null);
  const { target, busy, failure } = withdrawal;
  const shown = target === null ? null : campaignWithdrawalOf(target);
  return (
    <Dialog
      open={target !== null}
      onClose={withdrawal.cancel}
      title={t("list.withdraw.title")}
      initialFocus={cancelRef}
      dismissible={!busy}
      data-list-withdraw-dialog=""
      actions={
        <>
          <Button
            ref={cancelRef}
            variant="secondary"
            aria-disabled={busy || undefined}
            onClick={withdrawal.cancel}
          >
            {t("list.withdraw.cancel")}
          </Button>
          <Button
            variant="danger"
            busy={busy}
            busyLabel={t("list.withdraw.busy")}
            onClick={() => void withdrawal.confirm()}
          >
            {t("list.withdraw.confirm")}
          </Button>
        </>
      }
    >
      {target === null ? undefined : (
        <div className="flex flex-col gap-3">
          <p>
            {t("list.withdraw.lead", {
              title: target.title ?? t("list.untitled"),
            })}
          </p>
          {shown?.leavesReview === true ? (
            <p>{t("list.withdraw.pending")}</p>
          ) : null}
          {failure === null ? null : (
            <ErrorNotice>
              {t(
                failure === "notAllowed"
                  ? "list.withdraw.notAllowed"
                  : "list.withdraw.failed",
              )}
            </ErrorNotice>
          )}
        </div>
      )}
    </Dialog>
  );
}

/**
 * What the brand is told while its profile is not published (E12-Q4, D86): it can prepare, and send once the profile is
 * published; the way to complete it for a draft or a refused profile, none while INFLUXX reads it or for a suspended one.
 */
function ProfileNotice({
  notice,
  locale,
}: {
  notice: NonNullable<ReturnType<typeof reviewProfileNoticeOf>>;
  locale: AppLocale;
}) {
  const t = useTranslations("campaign");
  if (notice === "unpublished") {
    return (
      <Notice tone="info" announce={false} data-list-profile={notice}>
        <div className="flex flex-col gap-2">
          <p>{t("list.profile.unpublished")}</p>
          <ActionLink
            variant="go"
            href={memberPagePath("accountProfile", locale)}
            dense
            className="self-start"
          >
            {t("list.profile.complete")}
          </ActionLink>
        </div>
      </Notice>
    );
  }
  return (
    <Notice tone="info" announce={false} data-list-profile={notice}>
      {notice === "pending"
        ? t("list.profile.pending")
        : t("list.profile.suspended")}
    </Notice>
  );
}

/** A brand with no campaign yet: what a campaign is, its three moments and what it takes (E12.1-S22). */
function FirstCampaign() {
  const t = useTranslations("campaign");
  const titleId = useId();
  return (
    <Card as="section" aria-labelledby={titleId} data-list-empty="">
      <h2 id={titleId} className={CARD_TITLE}>
        {t("list.empty.title")}
      </h2>
      <p className="text-sm text-text-secondary">{t("list.empty.text")}</p>
      <ol className={CAMPAIGN_FIRST_STEPS_CLASSES}>
        <li>{t("list.empty.offer")}</li>
        <li>{t("list.empty.audience")}</li>
        <li>{t("list.empty.calendar")}</li>
      </ol>
      <p className="text-sm text-text-secondary">
        {t("list.empty.duration", { minutes: campaignMinutesOf() })}
      </p>
    </Card>
  );
}

/** One group: its title and its count, then its rows; « Terminées » is a fold, closed (E12.1-CA04). */
function CampaignGroup({
  group,
  locale,
  ask,
}: {
  group: CampaignListGroup;
  locale: AppLocale;
  ask: CampaignWithdrawal["ask"];
}) {
  const t = useTranslations("campaign");
  const titleId = useId();
  const [now] = useState(() => new Date());
  const rows = (
    <RowList
      variant="campaign"
      label={t(`list.groups.${group.key}`)}
      items={group.campaigns.map((campaign) =>
        rowOf(campaign, { t, locale, now, ask }),
      )}
    />
  );
  if (group.key === "done") {
    return (
      <div data-list-group={group.key} className={CAMPAIGN_GROUP_CLASSES}>
        <Disclosure
          variant="group"
          summary={t(`list.groups.${group.key}`)}
          count={group.campaigns.length}
        >
          {rows}
        </Disclosure>
      </div>
    );
  }
  return (
    <section
      aria-labelledby={titleId}
      data-list-group={group.key}
      className={CAMPAIGN_GROUP_CLASSES}
    >
      <h2 id={titleId} className={CAMPAIGN_GROUP_TITLE_CLASSES}>
        {t(`list.groups.${group.key}`)}
        <span className={CAMPAIGN_GROUP_COUNT_CLASSES}>
          {group.campaigns.length}
        </span>
      </h2>
      {rows}
    </section>
  );
}

type RowContext = {
  t: ReturnType<typeof useTranslations<"campaign">>;
  locale: AppLocale;
  now: Date;
  ask: CampaignWithdrawal["ask"];
};

/**
 * One row (E12.1-S07 to S18): the title leads to the campaign, the state is a word and an icon with its precision
 * under it, the date is the short one (« Modifiée le » under 768 px), and a refused campaign says why under the row.
 */
function rowOf(
  campaign: CampaignSummary,
  { t, locale, now, ask }: RowContext,
): RowListItem {
  const title = campaign.title ?? t("list.untitled");
  const badge = campaignBadgeOf(campaign.status);
  const Icon = badge.icon === null ? undefined : STATE_ICONS[badge.icon];
  const sub = campaignRowSubOf(campaign);
  const date = formatLineDate(campaign.updatedAt, locale, now);
  const note = campaignRowNoteOf(campaign);
  const withdrawable = campaignWithdrawalOf(campaign) !== null;
  return {
    id: campaign.id,
    href: memberPagePath("advertiserCampaign", locale, campaign.id),
    title,
    meta: (
      <div className={CAMPAIGN_ROW_STATE_CLASSES}>
        <StatusBadge
          tone={STATUS_TONES[campaign.status]}
          icon={Icon}
          data-list-state=""
        >
          {t(`status.label.${campaign.status}`)}
        </StatusBadge>
        {sub === null ? null : (
          <span className={CAMPAIGN_ROW_SUB_CLASSES}>
            {sub.kind === "missing"
              ? t("list.row.missing", { count: sub.count })
              : sub.kind === "pending"
                ? t("list.row.pending")
                : sub.kind === "paused"
                  ? t("list.row.paused")
                  : t("list.row.until", {
                      date: formatCivilLineDate(sub.day, locale, now),
                    })}
          </span>
        )}
      </div>
    ),
    end: (
      <>
        <span className="md:hidden">{t("list.updatedOn", { date })}</span>
        <span className="max-md:hidden">{date}</span>
      </>
    ),
    sub:
      note === null && !withdrawable ? undefined : (
        <div className={CAMPAIGN_ROW_NOTE_CLASSES}>
          {note === null ? null : (
            <RefusalNote
              note={note}
              title={title}
              campaign={campaign}
              t={t}
              locale={locale}
            />
          )}
          {withdrawable ? (
            <Button
              variant="text"
              aria-label={t("list.withdraw.actionLabel", { title })}
              data-list-withdraw=""
              className={CAMPAIGN_ROW_WITHDRAW_CLASSES}
              onClick={() => ask(campaign)}
            >
              {t("list.withdraw.action")}
            </Button>
          ) : null}
        </div>
      ),
  };
}

/** Why a campaign was refused and what follows, under its title (RG90, E12-Q3, E12-Q5). */
function RefusalNote({
  note,
  title,
  campaign,
  t,
  locale,
}: {
  note: NonNullable<ReturnType<typeof campaignRowNoteOf>>;
  title: string;
  campaign: CampaignSummary;
  t: RowContext["t"];
  locale: AppLocale;
}) {
  return (
    <>
      <p className={CAMPAIGN_ROW_REASON_CLASSES}>
        {note.reasonCode === null ? null : (
          <span data-list-reason="">
            {t("list.row.reason", {
              reason: t(`rejection.${note.reasonCode}`),
            })}
          </span>
        )}
        {note.next === "fix" ? (
          <ActionLink
            href={memberStepPath(CAMPAIGN_PAGE, locale, "review", campaign.id)}
            dense
            data-list-fix=""
            aria-label={t("list.row.fixLabel", { title })}
            className={CAMPAIGN_ROW_ACTION_CLASSES}
          >
            {t("list.row.fix")}
          </ActionLink>
        ) : null}
      </p>
      {note.message === null ? null : <p>{note.message}</p>}
      {note.next === "contact" ? (
        <p className="text-text-secondary">{t("refusal.contact")}</p>
      ) : null}
    </>
  );
}
