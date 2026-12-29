"use client";

// The home of a brand (docs/mvp/17 §2.4, §4.1; 22-refonte-ux-ui/ecrans/E01a §2 to §6, « marque-neuve » and « marque »;
// jalons/rue, commit 05). Three views by the state of the profile the shell holds (RUE-P E01-Q1): until the profile
// is published, one card « Bien démarrer » of five tasks (C43), each done on a fact the API serves; once published,
// what needs correcting, the campaigns, the search and the lists, the profile; suspended, one notice and nothing to
// do. What the cards say is decided in `member/member-home-view.ts`, what is read in `use-brand-home.ts`; this file
// draws. No amount, rate, net, score or delay: the review is said by who does it, never how long it takes (D48,
// D78, RU-29), and the sign-out and the address live in the column only (L2AU-4).
import type { CampaignSummary } from "@influx/contracts/campaign";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { useAttentionRowItems } from "@/components/member/AttentionRows";
import {
  attentionLinesOfState,
  type AttentionLine,
} from "@/components/member/attention-view";
import { useMember } from "@/components/member/member-context";
import type { AttentionRead } from "@/components/member/use-attention";
import {
  BRAND_HOME_TOTAL,
  brandBadgeLineOf,
  brandHomeModeOf,
  brandTasksOf,
  campaignBadgeOf,
  campaignReasonOf,
  campaignsShownOf,
  campaignsToFixOf,
  doneCountOf,
  formatDatedFact,
  formatLineDate,
  shortlistsShownOf,
  type CampaignKnowledge,
  type CampaignBadge,
  type HomeTask,
  type HomeTaskAction,
} from "@/components/member/member-home-view";
import { ActionLink } from "@/components/member/ui/ActionLink";
import {
  ActivationChecklist,
  type ActivationChecklistItem,
} from "@/components/member/ui/ActivationChecklist";
import { Button } from "@/components/member/ui/Button";
import { EmptyState } from "@/components/member/ui/EmptyState";
import { Notice } from "@/components/member/ui/Notice";
import { PageFrame } from "@/components/member/ui/PageFrame";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { RowList } from "@/components/member/ui/RowList";
import { Section } from "@/components/member/ui/Section";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { StatusBadge } from "@/components/member/ui/StatusBadge";
import { VerifiedBadge } from "@/components/member/ui/VerifiedBadge";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import {
  CircleCheckIcon,
  HourglassIcon,
  PauseIcon,
  PlusIcon,
  SearchIcon,
  TriangleAlertIcon,
} from "@/components/ui/icons";
import { useRouter } from "@/i18n/navigation";
import { memberPageHref, memberPagePath } from "@/lib/member-paths";
import {
  HOME_ACTIONS_CLASSES,
  HOME_GRID_CLASSES,
  HOME_MEASURE_CLASSES,
  HOME_NARROW_CLASSES,
  HOME_PROFILE_LINE_CLASSES,
  HOME_SIDE_CLASSES,
} from "./brand-home-classes";
import { useBrandHome, type BrandHomeData, type Zone } from "./use-brand-home";

/** The joint of the groups of a line (« 4 créateurs · rattachée à… »), set by the code, hidden from readers. */
const LIST_SEPARATOR = " · ";

const BADGE_ICONS = {
  "triangle-alert": TriangleAlertIcon,
  "circle-check": CircleCheckIcon,
  hourglass: HourglassIcon,
  pause: PauseIcon,
};

function badgeIconOf(badge: CampaignBadge) {
  return badge.icon === null ? undefined : BADGE_ICONS[badge.icon];
}

export function BrandHome() {
  const t = useTranslations("member.home");
  const tAuth = useTranslations("auth");
  const tProfile = useTranslations("brandProfile");
  const { brandProfile } = useMember();
  const { state } = brandProfile;
  const mode =
    state.kind === "ready" ? brandHomeModeOf(state.summary.status) : null;
  const home = useBrandHome(mode);

  // One frame and one header for every state: the `h1` stays the same element while the profile is read, so the focus
  // the shell gave it straight from the journey (arrival.ts) is not lost when the page draws its content.
  return (
    <PageFrame variant={mode === "active" ? "wide" : "narrow"} gap="stack">
      <PageHeader title={t("title")} />
      {state.kind !== "ready" ? (
        state.kind === "unavailable" ? (
          <EmptyState
            kind="error"
            title={tAuth("home.unavailable")}
            action={
              <Button variant="secondary" onClick={brandProfile.reload}>
                {tProfile("page.retry")}
              </Button>
            }
          />
        ) : (
          <Skeleton shape="card" label={tAuth("home.loading")} />
        )
      ) : mode === "suspended" ? (
        <Notice tone="warning" announce={false}>
          {tProfile("statusText.suspended")}
        </Notice>
      ) : mode === "active" ? (
        <ActiveHome home={home} />
      ) : (
        <FirstVisit summary={state.summary} home={home} />
      )}
    </PageFrame>
  );
}

// --- A brand whose profile is not published ---------------------------------------------------------------------------

function FirstVisit({
  summary,
  home,
}: {
  summary: Parameters<typeof brandTasksOf>[0];
  home: BrandHomeData;
}) {
  const t = useTranslations("member.home");
  const locale = useLocale();
  const router = useRouter();
  const campaigns: CampaignKnowledge =
    home.campaigns.kind === "ready"
      ? { kind: "known", count: home.campaigns.data.length }
      : home.campaigns.kind === "loading"
        ? { kind: "loading" }
        : { kind: "unavailable" };
  const tasks = brandTasksOf(summary, campaigns);
  async function createDraft() {
    const id = await home.create();
    if (id !== null) {
      router.push(memberPageHref("advertiserCampaign", locale, id));
    }
  }
  return (
    <>
      {home.creating === "failed" ? <CreateFailed /> : null}
      <Section variant="page" title={t("welcome")}>
        <p className={HOME_MEASURE_CLASSES}>{t("brand.intro")}</p>
      </Section>
      <Checklist
        tasks={tasks}
        creating={home.creating === "busy"}
        onCreate={() => void createDraft()}
      />
    </>
  );
}

function CreateFailed() {
  const tCampaign = useTranslations("campaign");
  return <ErrorNotice>{tCampaign("list.createFailed")}</ErrorNotice>;
}

function Checklist({
  tasks,
  creating,
  onCreate,
}: {
  tasks: readonly HomeTask[];
  creating: boolean;
  onCreate: () => void;
}) {
  const t = useTranslations("member.home");
  const tProfile = useTranslations("brandProfile");
  const tState = useTranslations("member.shell.accountState");
  const locale = useLocale();
  const done = doneCountOf(tasks);
  const profilePath = memberPagePath("accountProfile", locale);

  function actionOf(action: HomeTaskAction): ReactNode {
    switch (action.kind) {
      case "completeProfile":
        return <Button href={profilePath}>{tState("complete")}</Button>;
      case "submitProfile":
        return <Button href={profilePath}>{tState("submit")}</Button>;
      case "fixProfile":
        return action.emphasis === "primary" ? (
          <Button href={profilePath}>{t("brand.review.fix")}</Button>
        ) : (
          <ActionLink variant="go" href={profilePath}>
            {t("brand.review.fix")}
          </ActionLink>
        );
      case "createDraft":
        return (
          <ActionLink
            variant="go"
            aria-disabled={creating || undefined}
            onClick={creating ? undefined : onCreate}
          >
            {t("brand.campaign.create")}
          </ActionLink>
        );
      case "seeCampaigns":
        return (
          <ActionLink
            variant="go"
            href={memberPagePath("advertiserCampaigns", locale)}
          >
            {t("brand.campaign.see")}
          </ActionLink>
        );
    }
  }

  function textOf(task: HomeTask): ReactNode {
    const { detail } = task;
    if (detail.kind === "none") {
      return undefined;
    }
    if (detail.kind === "missing") {
      return t("brand.profile.text", {
        count: detail.count,
        fields: detail.labelKeys
          .map((key) =>
            tProfile(
              `fields.${key}.label` as "fields.country.label",
            ).toLowerCase(),
          )
          .join(", "),
        rest: detail.rest,
      });
    }
    const sentence = t(`brand.${detail.key}`);
    return detail.reason === null ? sentence : `${sentence} ${detail.reason}`;
  }

  const items: ActivationChecklistItem[] = tasks.map((task) => ({
    id: task.id,
    state: task.state,
    title:
      task.id === "account"
        ? t("guide.account")
        : task.id === "profile"
          ? t("brand.profile.title")
          : task.id === "review"
            ? t("brand.review.title")
            : task.id === "campaign"
              ? t("brand.campaign.title")
              : tProfile("home.locked.search.title"),
    detail: textOf(task),
    action: task.action === null ? undefined : actionOf(task.action),
  }));
  return (
    <ActivationChecklist
      title={t("guide.title")}
      done={done}
      total={BRAND_HOME_TOTAL}
      progress={t("guide.progress", { done, total: BRAND_HOME_TOTAL })}
      stateLabels={{
        todo: t("guide.state.todo"),
        done: t("guide.state.done"),
        waiting: t("guide.state.waiting"),
        locked: t("guide.state.locked"),
      }}
      items={items}
    />
  );
}

// --- A brand whose profile is published -------------------------------------------------------------------------------

function ActiveHome({ home }: { home: BrandHomeData }) {
  const router = useRouter();
  const locale = useLocale();
  const { attention } = useMember();
  const toFix =
    home.campaigns.kind === "ready"
      ? campaignsToFixOf(home.campaigns.data)
      : [];
  async function createDraft() {
    const id = await home.create();
    if (id !== null) {
      router.push(memberPageHref("advertiserCampaign", locale, id));
    }
  }
  return (
    <>
      {home.creating === "failed" ? <CreateFailed /> : null}
      <ToFixSection campaigns={toFix} attention={attention} />
      <div className={HOME_GRID_CLASSES}>
        <CampaignsSection home={home} onCreate={() => void createDraft()} />
        <div className={HOME_SIDE_CLASSES}>
          <SearchSection home={home} />
          <ProfileSection badge={home.badge} />
        </div>
      </div>
    </>
  );
}

/**
 * « À traiter » (M1, 17 §4.1; L4K line 05): what waits for an answer from the brand, in the order of the source (the
 * introductions to accept, the conversations with an unread message, the changes declined), then its refused campaigns
 * with their title and reason, which the source does not double. Only actionable lines: the block is absent when there
 * is none and the source is read; while it is read, two skeletons; unreadable, a sentence and « Réessayer », the refused
 * campaigns staying where they are.
 */
function ToFixSection({
  campaigns,
  attention,
}: {
  campaigns: readonly CampaignSummary[];
  attention: AttentionRead;
}) {
  const t = useTranslations("member.home");
  const tAttention = useTranslations("member.attention");
  const tCampaign = useTranslations("campaign");
  const locale = useLocale();
  const lines: readonly AttentionLine[] = attentionLinesOfState(
    attention.state,
    "brandHome",
  );
  const rows = useAttentionRowItems(lines);
  if (
    attention.state.kind === "ready" &&
    lines.length === 0 &&
    campaigns.length === 0
  ) {
    return null;
  }
  return (
    <Section
      variant="overline"
      title={t("brand.toDo.title")}
      className={HOME_NARROW_CLASSES}
    >
      {rows.length === 0 ? null : (
        <RowList variant="tasks" label={t("brand.toDo.title")} items={rows} />
      )}
      {attention.state.kind === "loading" ? (
        <Skeleton shape="row" count={2} label={tAttention("loading")} />
      ) : null}
      {attention.state.kind === "unavailable" ? (
        <EmptyState
          kind="error"
          title={tAttention("unavailable")}
          action={
            <Button variant="secondary" size="sm" onClick={attention.reload}>
              {tAttention("retry")}
            </Button>
          }
        />
      ) : null}
      {campaigns.map((campaign) => {
        const title = campaign.title ?? tCampaign("list.untitled");
        const { code, message } = campaignReasonOf(campaign.refusal);
        return (
          <Notice
            key={campaign.id}
            tone="warning"
            size="strip"
            announce={false}
            title={t("brand.toDo.rejected", { title, reason: "" }).trim()}
            action={
              <Button
                href={memberPagePath("advertiserCampaign", locale, campaign.id)}
                aria-label={t("brand.toDo.fixNamed", { title })}
              >
                {t("brand.toDo.fix")}
              </Button>
            }
          >
            {[
              code === null
                ? null
                : tCampaign(`rejection.${code}` as "rejection.duplicate"),
              message,
            ]
              .filter((part) => part !== null)
              .join(" ")}
          </Notice>
        );
      })}
    </Section>
  );
}

/** The state of a zone that is not ready: a skeleton while it is read, a message and a retry when it cannot be. */
function ZoneState({
  zone,
  loading,
  failed,
  retry,
  retryLabel,
}: {
  zone: Zone<unknown>;
  loading: string;
  failed: string;
  retry: () => void;
  retryLabel: string;
}) {
  if (zone.kind === "ready") {
    return null;
  }
  return zone.kind === "loading" ? (
    <Skeleton shape="row" count={3} label={loading} />
  ) : (
    <EmptyState
      kind="error"
      title={failed}
      action={
        <Button variant="secondary" size="sm" onClick={retry}>
          {retryLabel}
        </Button>
      }
    />
  );
}

function CampaignsSection({
  home,
  onCreate,
}: {
  home: BrandHomeData;
  onCreate: () => void;
}) {
  const t = useTranslations("member.home");
  const tCampaign = useTranslations("campaign");
  const locale = useLocale();
  const [now] = useState(() => new Date());
  const { campaigns } = home;
  const creating = home.creating === "busy";
  const shown =
    campaigns.kind === "ready" ? campaignsShownOf(campaigns.data) : null;
  return (
    <Section
      variant="page"
      title={tCampaign("list.title")}
      actions={
        <Button
          variant="secondary"
          icon={<PlusIcon className="size-(--size-icon-md)" />}
          busy={creating}
          busyLabel={tCampaign("list.creating")}
          onClick={creating ? undefined : onCreate}
        >
          {tCampaign("list.create")}
        </Button>
      }
    >
      <ZoneState
        zone={campaigns}
        loading={tCampaign("list.loading")}
        failed={tCampaign("list.unavailable")}
        retry={home.reloadCampaigns}
        retryLabel={tCampaign("list.retry")}
      />
      {shown === null ? null : shown.total === 0 ? (
        <EmptyState
          kind="empty"
          title={tCampaign("list.empty.title")}
          body={tCampaign("list.empty.text")}
        />
      ) : (
        <>
          <RowList
            variant="campaign"
            label={tCampaign("list.title")}
            items={shown.shown.map((campaign) => {
              const badge = campaignBadgeOf(campaign.status);
              return {
                id: campaign.id,
                href: memberPagePath("advertiserCampaign", locale, campaign.id),
                title: campaign.title ?? tCampaign("list.untitled"),
                meta: (
                  <StatusBadge tone={badge.tone} icon={badgeIconOf(badge)}>
                    {tCampaign(`status.label.${campaign.status}`)}
                  </StatusBadge>
                ),
                end: tCampaign("list.updatedOn", {
                  date: formatLineDate(campaign.updatedAt, locale, now),
                }),
              };
            })}
          />
          {shown.hasMore ? (
            <ActionLink
              variant="go"
              href={memberPagePath("advertiserCampaigns", locale)}
            >
              {t("brand.campaigns.seeAll", { count: shown.total })}
            </ActionLink>
          ) : null}
        </>
      )}
    </Section>
  );
}

function SearchSection({ home }: { home: BrandHomeData }) {
  const t = useTranslations("member.home");
  const tSearch = useTranslations("creatorSearch");
  const tCampaign = useTranslations("campaign");
  const locale = useLocale();
  const { shortlists, campaigns } = home;
  const lists =
    shortlists.kind === "ready"
      ? shortlistsShownOf(
          shortlists.data,
          campaigns.kind === "ready" ? campaigns.data : [],
        )
      : null;
  return (
    <Section variant="page" title={t("brand.search.title")}>
      <p className="text-sm text-text-secondary">{t("brand.search.lead")}</p>
      <div className={HOME_ACTIONS_CLASSES}>
        <Button
          variant="secondary"
          href={memberPagePath("advertiserCreators", locale)}
          icon={<SearchIcon className="size-(--size-icon-md)" />}
        >
          {t("brand.search.go")}
        </Button>
        <ActionLink
          dense
          href={memberPagePath("advertiserSelectionRequest", locale)}
        >
          {tSearch("meta.request")}
        </ActionLink>
      </div>
      <ZoneState
        zone={shortlists}
        loading={tSearch("lists.loading")}
        failed={tSearch("lists.failed")}
        retry={home.reloadShortlists}
        retryLabel={tCampaign("list.retry")}
      />
      {lists === null || lists.rows.length === 0 ? null : (
        <Section as="h3" variant="overline" title={tSearch("meta.shortlists")}>
          <RowList
            variant="lists"
            label={tSearch("meta.shortlists")}
            items={lists.rows.map((row) => ({
              id: row.id,
              href: memberPagePath("advertiserShortlist", locale, row.id),
              title: row.name,
              sub: (
                <>
                  {t("brand.shortlists.count", { count: row.count })}
                  {row.attached.kind === "titled" ? (
                    <>
                      <span aria-hidden="true">{LIST_SEPARATOR}</span>
                      {t("brand.shortlists.attached", {
                        campaign: row.attached.title,
                      })}
                    </>
                  ) : null}
                </>
              ),
            }))}
          />
          {lists.hasMore ? (
            <ActionLink
              variant="go"
              dense
              href={memberPagePath("advertiserShortlists", locale)}
            >
              {t("brand.shortlists.seeAll")}
            </ActionLink>
          ) : null}
        </Section>
      )}
    </Section>
  );
}

function ProfileSection({ badge }: { badge: BrandHomeData["badge"] }) {
  const t = useTranslations("member.home");
  const tProfile = useTranslations("brandProfile");
  const locale = useLocale();
  const line = brandBadgeLineOf(badge);
  return (
    <Section variant="account" title={tProfile("page.title")}>
      <div className={HOME_PROFILE_LINE_CLASSES}>
        <StatusBadge tone="success" icon={CircleCheckIcon}>
          {tProfile("state.published")}
        </StatusBadge>
        {line === null ? null : (
          <VerifiedBadge
            text={tProfile(line.key, {
              date: formatDatedFact(line.grantedAt, locale),
            })}
          />
        )}
      </div>
      <ActionLink variant="go" href={memberPagePath("accountProfile", locale)}>
        {t("brand.profile.edit")}
      </ActionLink>
    </Section>
  );
}
