"use client";

// The home of a creator (docs/mvp/17 §2.4, §5.1; 22-refonte-ux-ui/ecrans/E01b §2 to §6, « createur-neuf » and
// « createur »; jalons/rue, commit 06). Three views by the state of the profile the shell holds (RUE-P E01-Q11): until
// the profile is published, one card « Bien démarrer » of five tasks (C43) then the latest open campaigns; once
// published, what is left to do on the networks, the campaigns and the profile; suspended, one notice and nothing to do.
// What the cards say is decided in `creator-home-view.ts`, what is read in `use-creator-home.ts`; this file draws. No
// amount, rate, net, tariff or delay: the profile is read by a commercial INFLUXX, never for how long (D48, D78, RU-29),
// and the completeness is the creator's own (07 RG90). The sign-out and the address live in the column only (L2AU-4).
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import {
  formatCivilLineDate,
  formatDatedFact,
  formatLineDate,
} from "@/components/member/member-home-view";
import { useAttentionRowItems } from "@/components/member/AttentionRows";
import { attentionLinesOfState } from "@/components/member/attention-view";
import { useMember } from "@/components/member/member-context";
import { ActionLink } from "@/components/member/ui/ActionLink";
import {
  ActivationChecklist,
  type ActivationChecklistItem,
} from "@/components/member/ui/ActivationChecklist";
import {
  CHECKLIST_BAR_CLASSES,
  CHECKLIST_BAR_FILL_CLASSES,
} from "@/components/member/ui/activation-checklist-classes";
import { Button } from "@/components/member/ui/Button";
import { EmptyState } from "@/components/member/ui/EmptyState";
import { LogoPlate } from "@/components/member/ui/LogoPlate";
import { Notice } from "@/components/member/ui/Notice";
import { PageFrame } from "@/components/member/ui/PageFrame";
import { PageHeader } from "@/components/member/ui/PageHeader";
import { RowList } from "@/components/member/ui/RowList";
import { Section } from "@/components/member/ui/Section";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { StatusBadge } from "@/components/member/ui/StatusBadge";
import { VerifiedBadge } from "@/components/member/ui/VerifiedBadge";
import {
  CircleCheckIcon,
  ChevronRightIcon,
  ClockIcon,
  EyeIcon,
} from "@/components/ui/icons";
import {
  CAMPAIGN_PAGE,
  CAMPAIGNS_PAGE,
  NETWORK_QUERY_PARAMETER,
  memberPagePath,
  memberStepPath,
} from "@/lib/member-paths";
import type { AppLocale } from "@/i18n/routing";
import {
  HOME_ALIAS_CLASSES,
  HOME_BRAND_LINE_CLASSES,
  HOME_COMPLETENESS_CLASSES,
  HOME_COMPLETENESS_ROW_CLASSES,
  HOME_COMPLETENESS_VALUE_CLASSES,
  HOME_DEADLINE_CLASSES,
  HOME_DEADLINE_ICON_CLASSES,
  HOME_GO_ICON_CLASSES,
  HOME_GO_LABEL_CLASSES,
  HOME_GRID_CLASSES,
  HOME_LEFT_LINKS_CLASSES,
  HOME_LEFT_TEXT_CLASSES,
  HOME_LINK_ICON_CLASSES,
  HOME_MEASURE_CLASSES,
  HOME_NARROW_CLASSES,
  HOME_PROFILE_BODY_CLASSES,
  HOME_PROFILE_LINE_CLASSES,
  HOME_PROFILE_LINKS_CLASSES,
  HOME_ROW_SUB_CLASSES,
  HOME_SIDE_CLASSES,
} from "./creator-home-classes";
import {
  CREATOR_HOME_TOTAL,
  creatorDoneCountOf,
  creatorHomeModeOf,
  creatorTasksOf,
  creatorTodoOf,
  type CreatorTask,
  type CreatorTaskAction,
  type CreatorTodoLine,
} from "./creator-home-view";
import { stepOfSection } from "./creator-profile-steps";
import type { CreatorProfileSummary, SectionId } from "./creator-profile-view";
import { useCreatorHome, type CreatorHomeData } from "./use-creator-home";

/**
 * Where a section of the summary is filled in: its step of the wizard (`?step=n`, RU-32), or « Mes vérifications »
 * for the trust block (E03-Q7, E14.1).
 */
function sectionHrefOf(section: SectionId, locale: AppLocale): string {
  const step = stepOfSection(section);
  return step === null
    ? memberPagePath("accountVerifications", locale)
    : memberStepPath("accountProfile", locale, step);
}

export function CreatorHome() {
  const t = useTranslations("member.home");
  const tAuth = useTranslations("auth");
  const tProfile = useTranslations("creatorProfile");
  const { creatorProfile } = useMember();
  const { state } = creatorProfile;
  const mode =
    state.kind === "ready" ? creatorHomeModeOf(state.summary.status) : null;
  const home = useCreatorHome(mode);

  // One frame and one header for every state: the `h1` stays the same element while the profile is read, so the focus
  // the shell gave it straight from the journey (arrival.ts) is not lost when the page draws its content.
  return (
    <PageFrame variant={mode === "active" ? "wide" : "narrow"} gap="stack">
      <PageHeader
        title={t("title")}
        lead={mode === "active" ? t("creator.lead") : undefined}
      />
      {state.kind !== "ready" ? (
        state.kind === "unavailable" ? (
          <EmptyState
            kind="error"
            title={tAuth("home.unavailable")}
            action={
              <Button variant="secondary" onClick={creatorProfile.reload}>
                {tProfile("page.retry")}
              </Button>
            }
          />
        ) : (
          <Skeleton shape="card" label={tAuth("home.loading")} />
        )
      ) : mode === "suspended" ? (
        <Notice tone="warning" announce={false}>
          {tProfile("frozen.suspended")}
        </Notice>
      ) : mode === "active" ? (
        <ActiveHome summary={state.summary} home={home} />
      ) : (
        <FirstVisit summary={state.summary} home={home} />
      )}
    </PageFrame>
  );
}

// --- A creator whose profile is not published ----------------------------------------------------------------------------

function FirstVisit({
  summary,
  home,
}: {
  summary: CreatorProfileSummary;
  home: CreatorHomeData;
}) {
  const t = useTranslations("member.home");
  const locale = useLocale();
  return (
    <>
      <Section variant="page" title={t("welcome")}>
        <p className={HOME_MEASURE_CLASSES}>{t("creator.welcome")}</p>
      </Section>
      <Checklist summary={summary} />
      {/* A section of its own, so that the hairline between sections is not drawn above it (the mockup has none). */}
      <div>
        <Section variant="page" title={t("creator.campaigns.title")}>
          <CampaignRows home={home} />
          <ActionLink
            variant="go"
            href={memberPagePath(CAMPAIGNS_PAGE, locale)}
          >
            {t("creator.campaigns.seeAll")}
          </ActionLink>
        </Section>
      </div>
    </>
  );
}

function Checklist({ summary }: { summary: CreatorProfileSummary }) {
  const t = useTranslations("member.home");
  const tProfile = useTranslations("creatorProfile");
  const tState = useTranslations("member.shell.accountState");
  const locale = useLocale();
  const tasks = creatorTasksOf(summary);
  const done = creatorDoneCountOf(tasks);
  const profilePath = memberPagePath("accountProfile", locale);

  function actionOf(action: CreatorTaskAction): ReactNode {
    switch (action.kind) {
      case "completeProfile":
        return <Button href={profilePath}>{tProfile("home.complete")}</Button>;
      case "submitProfile":
        return <Button href={profilePath}>{tState("submit")}</Button>;
      case "fixProfile":
        return action.emphasis === "primary" ? (
          <Button href={profilePath}>{t("creator.publish.fix")}</Button>
        ) : (
          <ActionLink variant="go" href={profilePath}>
            {t("creator.publish.fix")}
          </ActionLink>
        );
      case "openPreview":
        return (
          <ActionLink
            variant="go"
            href={memberPagePath("accountProfile", locale)}
          >
            {t("creator.preview.open")}
          </ActionLink>
        );
      case "browseCampaigns":
        return (
          <ActionLink
            variant="go"
            href={memberPagePath(CAMPAIGNS_PAGE, locale)}
          >
            {t("creator.browse.go")}
          </ActionLink>
        );
    }
  }

  function textOf(task: CreatorTask): ReactNode {
    const { detail } = task;
    switch (detail.kind) {
      case "none":
        return undefined;
      case "missing":
        return (
          <>
            <span className={HOME_LEFT_TEXT_CLASSES}>
              {t("creator.profile.text", {
                percent: detail.percent,
                count: detail.count,
              })}
            </span>
            <span className={HOME_LEFT_LINKS_CLASSES}>
              {detail.sections.map(({ section, count }) => (
                <ActionLink
                  key={section}
                  dense
                  href={sectionHrefOf(section, locale)}
                >
                  {tProfile("home.leftIn", {
                    section: tProfile(`sections.${section}`),
                    count,
                  })}
                </ActionLink>
              ))}
            </span>
          </>
        );
      case "preview":
        return detail.alias === null
          ? t("creator.preview.textNoAlias")
          : t("creator.preview.text", {
              alias: tProfile("alias.name", { alias: detail.alias }),
            });
      case "text": {
        const sentence = t(`creator.${detail.key}`);
        if (detail.reason === null) {
          return sentence;
        }
        const reason = [
          tProfile(
            `rejection.${detail.reason.reasonCode}` as "rejection.other",
          ),
          detail.reason.memberMessage,
        ]
          .filter((part) => part !== null && part.trim() !== "")
          .join(" ");
        return `${sentence} ${reason}`;
      }
    }
  }

  const titles = {
    account: t("guide.account"),
    profile: t("creator.profile.title"),
    preview: t("creator.preview.title"),
    publish: t("creator.publish.title"),
    browse: t("creator.browse.title"),
  } as const;
  const items: ActivationChecklistItem[] = tasks.map((task) => ({
    id: task.id,
    state: task.state,
    title: titles[task.id],
    detail: textOf(task),
    action: task.action === null ? undefined : actionOf(task.action),
  }));
  return (
    <ActivationChecklist
      title={t("guide.title")}
      done={done}
      total={CREATOR_HOME_TOTAL}
      progress={t("guide.progress", { done, total: CREATOR_HOME_TOTAL })}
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

// --- The latest open campaigns, as lines ---------------------------------------------------------------------------------

/** The name of a network in the language of the page (the reference list's), its code when the list has none. */
function useNetworkNames(): (code: string) => string {
  const tBrand = useTranslations("brandProfile");
  return (code) => {
    const key = `reference.network.${code}`;
    return tBrand.has(key as Parameters<typeof tBrand>[0])
      ? tBrand(key as Parameters<typeof tBrand>[0])
      : code;
  };
}

function CampaignRows({ home }: { home: CreatorHomeData }) {
  const tCampaign = useTranslations("campaign");
  const tBrand = useTranslations("brandProfile");
  const locale = useLocale();
  const [now] = useState(() => new Date());
  const { feed, rows, logos } = home;
  if (feed.kind === "loading") {
    return <Skeleton shape="row" count={3} label={tCampaign("feed.loading")} />;
  }
  if (feed.kind === "failed") {
    const text =
      feed.failure === "forbidden"
        ? tCampaign("feed.forbidden")
        : feed.failure === "rate_limited"
          ? tCampaign("feed.rateLimited")
          : tCampaign("feed.unavailable");
    return (
      <EmptyState
        kind="error"
        title={text}
        action={
          feed.failure === "forbidden" ? undefined : (
            <Button variant="secondary" size="sm" onClick={home.reloadFeed}>
              {tCampaign("feed.retry")}
            </Button>
          )
        }
      />
    );
  }
  if (rows.length === 0) {
    return (
      <EmptyState
        kind="empty"
        title={tCampaign("feed.empty.title")}
        body={tCampaign("feed.empty.text")}
      />
    );
  }
  return (
    <RowList
      variant="feed"
      label={tCampaign("feed.title")}
      items={rows.map((row) => ({
        id: row.id,
        href: memberPagePath(CAMPAIGN_PAGE, locale, row.id),
        media: (
          <span aria-hidden="true">
            <LogoPlate
              src={logos[row.id]}
              name={row.brandName}
              size={40}
              shape="plate"
            />
          </span>
        ),
        title: row.title ?? tCampaign("list.untitled"),
        // The brand and the deadline under the title: C06 has no line above it (its twin of the backoffice is
        // delivered and equal, so the module is not changed for it; EC-RUE-06-3).
        sub: (
          <span className={HOME_ROW_SUB_CLASSES}>
            <span className={HOME_BRAND_LINE_CLASSES}>
              <span>{row.brandName}</span>
              {row.badgeSince === null ? null : (
                <VerifiedBadge
                  text={tBrand("badge.label", {
                    date: formatDatedFact(row.badgeSince, locale),
                  })}
                />
              )}
            </span>
            {row.deadline === null ? null : (
              <span className={HOME_DEADLINE_CLASSES}>
                <ClockIcon
                  aria-hidden="true"
                  className={HOME_DEADLINE_ICON_CLASSES}
                />
                {tCampaign("feed.card.deadline", {
                  date: formatCivilLineDate(row.deadline, locale, now),
                })}
              </span>
            )}
          </span>
        ),
      }))}
    />
  );
}

// --- A creator whose profile is published --------------------------------------------------------------------------------

function ActiveHome({
  summary,
  home,
}: {
  summary: CreatorProfileSummary;
  home: CreatorHomeData;
}) {
  const t = useTranslations("member.home");
  const locale = useLocale();
  return (
    <>
      <TodoSection home={home} />
      <div className={HOME_GRID_CLASSES}>
        <Section
          variant="page"
          title={t("creator.campaigns.title")}
          actions={
            <Button
              variant="secondary"
              href={memberPagePath(CAMPAIGNS_PAGE, locale)}
            >
              {t("creator.campaigns.seeAll")}
            </Button>
          }
        >
          <CampaignRows home={home} />
        </Section>
        <div className={HOME_SIDE_CLASSES}>
          <ProfileSection summary={summary} />
        </div>
      </div>
    </>
  );
}

/**
 * « À faire » (C1, 17 §5.1; L4K line 05): what waits for an answer from the creator (the introductions to accept, the
 * conversations with an unread message, from the shared source), then the networks to verify and the figures to renew.
 * No block when there is nothing and everything is read; a zone still being read shows two skeletons, one that could
 * not be read a sentence and « Réessayer » for it, the lines of the other staying where they are.
 */
function TodoSection({ home }: { home: CreatorHomeData }) {
  const t = useTranslations("member.home");
  const tCampaign = useTranslations("campaign");
  const tAuth = useTranslations("auth");
  const tAttention = useTranslations("member.attention");
  const locale = useLocale();
  const networkName = useNetworkNames();
  const [now] = useState(() => new Date());
  const { attention } = useMember();
  const { todo } = home;
  const answered = useAttentionRowItems(
    attentionLinesOfState(attention.state, "creatorHome"),
  );
  const lines =
    todo.kind === "ready"
      ? creatorTodoOf(todo.source.networks, todo.source.verification, now)
      : [];
  const loading = todo.kind === "loading" || attention.state.kind === "loading";
  if (
    !loading &&
    todo.kind === "ready" &&
    attention.state.kind === "ready" &&
    answered.length === 0 &&
    lines.length === 0
  ) {
    return null;
  }
  const rowOf = (line: CreatorTodoLine) => {
    const network = networkName(line.networkCode);
    const go = (label: string) => (
      <span className={HOME_GO_LABEL_CLASSES}>
        {label}
        <ChevronRightIcon aria-hidden="true" className={HOME_GO_ICON_CLASSES} />
      </span>
    );
    return line.kind === "verify"
      ? {
          id: `verify-${line.networkCode}`,
          href: `${memberPagePath("accountVerificationOwnership", locale)}?${NETWORK_QUERY_PARAMETER}=${line.networkCode}`,
          title: t("creator.toDo.verify.title", { network }),
          sub: t("creator.toDo.verify.text"),
          meta: go(t("creator.toDo.verify.action")),
        }
      : {
          id: `stale-${line.networkCode}`,
          href: memberStepPath("accountProfile", locale, 3),
          title: t("creator.toDo.stale.title", {
            network,
            date: formatLineDate(line.measuredAt, locale, now),
          }),
          sub: t("creator.toDo.stale.text"),
          meta: go(t("creator.toDo.stale.action")),
        };
  };
  const items = [...answered, ...lines.map(rowOf)];
  return (
    <Section
      variant="overline"
      title={t("creator.toDo.title")}
      className={HOME_NARROW_CLASSES}
    >
      {items.length === 0 ? null : (
        <RowList
          variant="tasks"
          label={t("creator.toDo.title")}
          items={items}
        />
      )}
      {loading ? (
        <Skeleton shape="row" count={2} label={tAuth("home.loading")} />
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
      {todo.kind === "unavailable" ? (
        <EmptyState
          kind="error"
          title={tAuth("home.unavailable")}
          action={
            <Button variant="secondary" size="sm" onClick={home.reloadTodo}>
              {tCampaign("feed.retry")}
            </Button>
          }
        />
      ) : null}
    </Section>
  );
}

function ProfileSection({ summary }: { summary: CreatorProfileSummary }) {
  const t = useTranslations("creatorProfile");
  const locale = useLocale();
  const score = Math.min(100, Math.max(0, summary.score));
  return (
    <Section variant="page" title={t("page.title")}>
      <div className={HOME_PROFILE_BODY_CLASSES}>
        <div className={HOME_PROFILE_LINE_CLASSES}>
          <span className={HOME_ALIAS_CLASSES}>
            {summary.alias === null
              ? t("alias.none")
              : t("alias.name", { alias: summary.alias })}
          </span>
          <StatusBadge tone="success" icon={CircleCheckIcon}>
            {t("state.published")}
          </StatusBadge>
        </div>
        <div className={HOME_COMPLETENESS_CLASSES}>
          <div className={HOME_COMPLETENESS_ROW_CLASSES}>
            <span>{t("completeness.label")}</span>
            <span className={HOME_COMPLETENESS_VALUE_CLASSES}>
              {t("completeness.value", { score })}
            </span>
          </div>
          <svg
            aria-hidden="true"
            focusable="false"
            className={CHECKLIST_BAR_CLASSES}
          >
            <rect
              width={`${score}%`}
              height="100%"
              className={CHECKLIST_BAR_FILL_CLASSES}
            />
          </svg>
        </div>
      </div>
      <div className={HOME_PROFILE_LINKS_CLASSES}>
        <ActionLink
          variant="go"
          href={memberPagePath("accountProfile", locale)}
        >
          {t("home.review")}
        </ActionLink>
        <ActionLink
          variant="go"
          href={memberPagePath("accountProfile", locale)}
        >
          <EyeIcon aria-hidden="true" className={HOME_LINK_ICON_CLASSES} />
          {t("preview.title")}
        </ActionLink>
      </div>
    </Section>
  );
}
