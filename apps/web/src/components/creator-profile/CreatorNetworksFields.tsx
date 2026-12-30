"use client";

// Step 3 of "mon profil", « Vos réseaux et vos chiffres » (creator; E03.3, E03.9; docs/mvp/17 §5.3; 07 RG41 to RG50,
// RG111 to RG116, RG120 to RG139, CA10 to CA12, CA18, CA75 to CA94; D100, jalons/rur-reseaux-en-pages.md, RUH-11b): two
// faces of one block, which the address chooses (`?step=3` or `?step=3&network=<code>`, resolved by the screen). The
// LIST: one row per network (C44), a link to its page and nothing to type, the star of the main account said out loud
// when it moves (CA11), then the choice of a network to add. The PAGE of a network: its states and, in the row open
// of before, the handle and the link, the three priority metrics first (followers, posts of the last 30 days, average
// comments, in this order), the bands brands see under them on the main account alone (RG22), the source AND the date
// of the figures (RG49), "Confirmer mes chiffres" (RG116), the optional values in a fold, the state of the verification
// READ with the way to « Mes vérifications » (RG13), and the removal in two steps. The fields only display the draft
// and report a change: the patch, the checks and the state of a line are creator-networks-view.ts and apps/api, the
// bands are the API's. No screenshot here (C3); no amount, rate, net or price (D78).
import type { CreatorNetworkLine } from "@influx/contracts/creator-profile";
import {
  CREATOR_HANDLE_MAX_LENGTH,
  CREATOR_PROFILE_URL_MAX_LENGTH,
  CREATOR_PSEUDONYM_MAX_LENGTH,
} from "@influx/contracts/creator-profile";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { Disclosure } from "@/components/member/ui/Disclosure";
import { EmptyState } from "@/components/member/ui/EmptyState";
import { FieldGrid } from "@/components/member/ui/Field";
import { FieldMessage } from "@/components/member/ui/FieldMessage";
import { LayerBadge } from "@/components/member/ui/LayerBadge";
import {
  NetworkList,
  NetworkStatuses,
  networkLinkId,
} from "@/components/member/ui/NetworkList";
import { NetworkIcon } from "@/components/member/ui/NetworkIcon";
import { Notice } from "@/components/member/ui/Notice";
import { SingleChoiceField } from "@/components/member/ui/SingleChoiceField";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { StatusBadge } from "@/components/member/ui/StatusBadge";
import { TextField } from "@/components/member/ui/TextField";
import { MEMBER_FIELD_HELP_CLASSES } from "@/components/member/ui/field-classes";
import type { ChoiceOption } from "@/components/member/ui/choice-option";
import { cn } from "@/components/ui/class-names";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import {
  BadgeCheckIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  ClockIcon,
  HourglassIcon,
  LockIcon,
  StarIcon,
  TriangleAlertIcon,
} from "@/components/ui/icons";
import { SocialConnectionZone } from "@/components/social/SocialConnectionZone";
import { YOUTUBE_NETWORK_CODE } from "@/components/social/social-connection-view";
import { NetworkCheckZone } from "@/components/verification/NetworkCheckZone";
import { NetworkVerificationState } from "@/components/verification/NetworkVerificationState";
import type { CreatorVerificationState } from "@/components/verification/use-creator-verification";
import {
  badgeKeysOf,
  formatVerificationDate,
  lineOfNetwork,
} from "@/components/verification/verification-view";
import {
  hubOf,
  type HubRow,
} from "@/components/verification/verification-hub-view";
import {
  GROUP_TITLE_CLASSES,
  PRIMARY_MENTION_CLASSES,
} from "./creator-profile-classes";
import {
  areFiguresStale,
  formatFiguresDate,
  hasLineError,
  holdsEveryPriorityFigure,
  holdsPriorityFigure,
  lineControlIdOf,
  lineNameOf,
  networkHeadStatusesOf,
  networkLineStateOf,
  networkParamOf,
  pageHandleOf,
  type HeadLineState,
  type LineFieldKey,
  type NetworkHeadStatus,
  type NetworkRoute,
} from "./creator-networks-view";
import { NetworkCheckStatus } from "./NetworkCheckStatus";
import {
  checkZoneOf,
  networkCheckOf,
  type CheckZone,
} from "./network-check-view";
import type { CreatorNetworksState } from "./use-creator-networks";
import type { NetworkChecksState } from "./use-network-checks";

const ADD_ID = "creator-network-add";
const ROW_ICON_CLASSES =
  "mt-(--size-nudge-icon) size-(--size-icon-sm) shrink-0";
const SENTENCE_CLASSES = "flex items-start gap-2 text-sm text-text-secondary";
const FIGURES_CAPTION_CLASSES =
  "flex items-center gap-2 text-sm text-text-secondary";
// « Constaté par INFLUXX » and « déclaré par vous » never look alike (08 RG19, L2E commit 19): the observed
// caption carries the badge's own icon, a bold weight and the verified tint of the badge, the declared one
// the clock and the plain text. The words say the source on their own, the colour never does it alone.
const OBSERVED_CAPTION_CLASSES =
  "flex items-center gap-2 text-sm font-semibold text-verified-text";

/** The keyboard of each field: digits for a count, a decimal pad for the engagement, the default for a text. */
const INPUT_MODES: Readonly<
  Record<LineFieldKey, "numeric" | "decimal" | undefined>
> = {
  handle: undefined,
  profileUrl: undefined,
  pseudonym: undefined,
  followers: "numeric",
  posts: "numeric",
  comments: "numeric",
  reach: "numeric",
  engagement: "decimal",
};

/** The band a brand sees for each of the three metrics, as a group of the reference lists (07 RG22, RG114, RG115). */
const METRIC_BAND: Readonly<
  Record<
    "followers" | "posts" | "comments",
    {
      group: "audience_band" | "publication_frequency" | "comment_band";
      of: (bands: NonNullable<CreatorNetworkLine["bands"]>) => string | null;
    }
  >
> = {
  followers: { group: "audience_band", of: (bands) => bands.audienceBand },
  posts: {
    group: "publication_frequency",
    of: (bands) => bands.publicationFrequency,
  },
  comments: { group: "comment_band", of: (bands) => bands.commentBand },
};

type BlockProps = {
  state: CreatorNetworksState;
  networks: readonly ChoiceOption[];
  labelOf: (networkCode: string) => string;
  bandLabelOf: (group: string, code: string) => string;
  /**
   * The state of the verification of every line: one read for the screen, held above the steps so that a step reads
   * nothing of its own (08 RG13; ruf/modele-archi.md §1).
   */
  verification: CreatorVerificationState;
  /** The label of the step (« visible after an introduction »), which describes every field of a page. */
  stepLayerId: string;
  /** The face the address asks for (`networkAddressOf`): the list, the page of a line, or nothing while the lines load. */
  route: NetworkRoute;
  /** The address of a page (`?step=3&network=<code>`) or, for `null`, of the list (`?step=3`): the links of the rows. */
  hrefOf: (param: string | null) => string;
  /** A frozen profile: the rows still lead, nothing in them changes. */
  readOnly: boolean;
  /**
   * The gestures that prepare the verifications sent with the profile (RUH-12), for a draft or a refused profile; null
   * for any other, whose verifications are asked on « Mes vérifications » (the state is then read only).
   */
  checks: NetworkChecksState | null;
};

/**
 * Step 3: the list, then the choice of a network to add; or the page of one network (RG120, RG126). Both keep the
 * announcements of the block, which are said once whatever face is shown (RG135).
 */
export function NetworksFields({
  state,
  networks,
  labelOf,
  bandLabelOf,
  verification,
  stepLayerId,
  route,
  hrefOf,
  readOnly,
  checks,
}: BlockProps) {
  const t = useTranslations("creatorProfile");
  const announce = useAnnouncer();
  const [now] = useState(() => new Date());
  const primaryLayerId = useId();
  const addLayerId = useId();

  const nameOf = (line: CreatorNetworkLine) =>
    lineNameOf(line, state.lines, labelOf(line.networkCode));
  const stateOf = (line: CreatorNetworkLine) =>
    networkLineStateOf(
      line,
      state.errors[line.id] ?? {},
      state.toConfirm.has(line.id),
      now,
    );

  // The main account that moved is said once (CA11), never again when the step is visited later.
  const toldMove = useRef(state.primaryMove);
  useEffect(() => {
    const move = state.primaryMove;
    if (move !== null && move !== toldMove.current) {
      announce(
        t("networks.primary.moved", {
          to: labelOf(move.to),
          from: labelOf(move.from),
        }),
      );
    }
    toldMove.current = move;
  }, [state.primaryMove, announce, t, labelOf]);

  // A line that becomes complete is told once, never one that already was when the step arrived and never again at the
  // return to the list nor at the reopening of its page (RG135): the block keeps its memory from one face to the other.
  const completeIds = state.lines
    .filter((line) => stateOf(line) === "complete")
    .map((line) => line.id)
    .join(" ");
  const toldComplete = useRef<string | null>(null);
  useEffect(() => {
    if (state.phase !== "ready") {
      return;
    }
    const before = toldComplete.current?.split(" ");
    toldComplete.current = completeIds;
    if (before === undefined) {
      return;
    }
    const line = state.lines.find(
      (candidate) =>
        completeIds.split(" ").includes(candidate.id) &&
        !before.includes(candidate.id),
    );
    if (line !== undefined) {
      announce(
        t("networks.state.completed", { network: labelOf(line.networkCode) }),
      );
    }
  }, [completeIds, state.phase, state.lines, announce, t, labelOf]);

  // A removal confirmed is told once the line is gone, and the focus goes to the row that took its place, else to the
  // addition (RG132): the page is left for the list by the address, which no longer names the line.
  const removal = useRef<{ id: string; index: number; name: string } | null>(
    null,
  );
  useEffect(() => {
    const asked = removal.current;
    if (asked === null || state.lines.some((line) => line.id === asked.id)) {
      return;
    }
    removal.current = null;
    announce(t("networks.removed", { network: asked.name }));
    const next = state.lines[asked.index];
    document
      .getElementById(next === undefined ? ADD_ID : networkLinkId(next.id))
      ?.focus();
  }, [state.lines, announce, t]);

  // Back from a page to the list (the link, the step of the column, the button of the browser): the focus returns to
  // the row of the network left, which is brought into view by it (RG129). A line that no longer exists has no row to
  // return to: the removal above or the title of the step.
  const openId = route.kind === "page" ? route.lineId : null;
  const lastOpen = useRef<string | null>(null);
  useEffect(() => {
    const left = lastOpen.current;
    lastOpen.current = openId;
    if (
      left === null ||
      route.kind !== "list" ||
      removal.current?.id === left
    ) {
      return;
    }
    document.getElementById(networkLinkId(left))?.focus();
  }, [openId, route.kind]);

  if (state.phase === "loading" || route.kind === "waiting") {
    return <Skeleton shape="row" count={3} label={t("networks.loading")} />;
  }
  if (state.phase !== "ready") {
    return (
      <EmptyState
        kind="error"
        title={t("networks.unavailable")}
        action={
          <Button variant="secondary" onClick={state.reload}>
            {t("page.retry")}
          </Button>
        }
      />
    );
  }

  // What each network holds of its verification, as « Mes vérifications » reads it; the line that speaks for a
  // network held twice carries it.
  const sections =
    verification.phase === "ready"
      ? hubOf(state.lines, verification.lines, verification.disputes).sections
      : [];
  const verificationOf = (
    line: CreatorNetworkLine,
  ): readonly HubRow[] | null => {
    const host =
      state.lines.find(
        (other) => other.networkCode === line.networkCode && other.isPrimary,
      ) ?? state.lines.find((other) => other.networkCode === line.networkCode);
    return host?.id !== line.id
      ? null
      : (sections.find((section) => section.networkCode === line.networkCode)
          ?.rows ?? []);
  };
  /**
   * The zone of verification of a line that speaks for its network on a profile sent by the one button (RUH-12), once
   * the verifications are read; null otherwise.
   */
  const zoneOf = (line: CreatorNetworkLine): CheckZone | null => {
    const rows = verificationOf(line);
    // A removed badge is followed on the hub, where its gestures live (RG120).
    const revoked =
      rows?.some(
        (row) => row.level === "account_verified" && row.revocation !== null,
      ) ?? false;
    return checks === null || verification.phase !== "ready" || rows === null
      ? null
      : checkZoneOf(
          lineOfNetwork(verification.lines, line.networkCode),
          line,
          now,
          revoked,
        );
  };
  /** What a row or a page says of its line, in order: the state, then at most one thing per verification (RG121). */
  const statusesOf = (line: CreatorNetworkLine) => {
    const rows = verificationOf(line);
    const zone = zoneOf(line);
    // The verifications are said once they are read, for the line that speaks for its network.
    return networkHeadStatusesOf(
      stateOf(line),
      verification.phase === "ready" ? rows : null,
      zone === null || checks === null
        ? null
        : networkCheckOf(zone, checks.failedNetworks.has(line.networkCode)),
    ).map((status) => ({
      id: statusIdOf(status),
      celebrates: status.kind === "line" && status.state === "complete",
      content: (
        <HeadStatus status={status} line={line} network={nameOf(line)} />
      ),
    }));
  };

  const makePrimary = (id: string) => {
    const line = state.lines.find((candidate) => candidate.id === id);
    if (line?.isPrimary) {
      announce(
        t("networks.primary.already", { network: labelOf(line.networkCode) }),
      );
    } else {
      state.makePrimary(id);
    }
  };
  const remove = (line: CreatorNetworkLine) => {
    removal.current = {
      id: line.id,
      index: state.lines.findIndex((other) => other.id === line.id),
      name: nameOf(line),
    };
    state.remove(line.id);
  };

  const page =
    route.kind === "page"
      ? state.lines.find((line) => line.id === route.lineId)
      : undefined;
  if (page !== undefined) {
    const rows = verificationOf(page);
    const zone = zoneOf(page);
    return (
      <>
        <div className="flex flex-col gap-3" data-network-states="">
          <NetworkStatuses statuses={statusesOf(page)} />
          {page.isPrimary ? (
            <p className={PRIMARY_MENTION_CLASSES} data-primary-mention="">
              <StarIcon
                aria-hidden="true"
                className="size-(--size-icon-sm) shrink-0 fill-current text-network-primary"
              />
              {t("networks.primary.label")}
            </p>
          ) : null}
        </div>
        <p className={SENTENCE_CLASSES}>
          <LockIcon
            aria-hidden="true"
            className={cn(ROW_ICON_CLASSES, "text-text-brand-strong")}
          />
          <span>{t("networks.intro")}</span>
        </p>
        <LayerBadge
          id={stepLayerId}
          layer="revealed"
          label={t("layer.revealed")}
          wrap
        />
        <div
          data-network-line={page.networkCode}
          className="flex flex-col gap-5"
        >
          <NetworkPanel
            line={page}
            state={state}
            network={nameOf(page)}
            verification={rows === null ? null : verification}
            rows={rows ?? []}
            now={now}
            bandLabelOf={bandLabelOf}
            stepLayerId={stepLayerId}
            readOnly={readOnly}
            onRemove={() => remove(page)}
            check={zone === null || checks === null ? null : { zone, checks }}
          />
        </div>
        {state.actionFailed ? (
          <ErrorNotice>{t("networks.failed")}</ErrorNotice>
        ) : null}
      </>
    );
  }

  return (
    <>
      <p className={SENTENCE_CLASSES}>
        <LockIcon
          aria-hidden="true"
          className={cn(ROW_ICON_CLASSES, "text-text-brand-strong")}
        />
        <span>{t("networks.intro")}</span>
      </p>
      {state.lines.length === 0 ? (
        <Notice tone="info" announce={false}>
          {t("networks.empty")}
        </Notice>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            <p className={SENTENCE_CLASSES} data-primary-legend="">
              <StarIcon
                aria-hidden="true"
                className={cn(
                  ROW_ICON_CLASSES,
                  "fill-current text-network-primary",
                )}
              />
              <span>{t("networks.primary.help")}</span>
            </p>
            <LayerBadge
              id={primaryLayerId}
              layer="public"
              label={t("layer.public")}
              wrap
            />
          </div>
          <NetworkList
            labels={{
              primary: (network) => t("networks.primary.current", { network }),
              makePrimary: (network) => t("networks.primary.make", { network }),
            }}
            primaryDescribedBy={primaryLayerId}
            readOnly={readOnly}
            onPrimary={makePrimary}
            networks={state.lines.map((line) => ({
              id: line.id,
              name: labelOf(line.networkCode),
              starName: nameOf(line),
              href: hrefOf(networkParamOf(line, state.lines)),
              linkLabel: t("networks.row.open", { network: nameOf(line) }),
              primary: line.isPrimary,
              icon: <NetworkIcon code={line.networkCode} />,
              handle: pageHandleOf(state.drafts[line.id]) ?? undefined,
              statuses: statusesOf(line),
              error: hasLineError(state.errors[line.id]),
              attributes: { "data-network-line": line.networkCode },
            }))}
          />
        </>
      )}
      {state.actionFailed ? (
        <ErrorNotice>{t("networks.failed")}</ErrorNotice>
      ) : null}
      <div className="flex flex-col gap-2">
        <SingleChoiceField
          id={ADD_ID}
          name={ADD_ID}
          width="md"
          options={networks}
          value={null}
          onChange={state.add}
          disabled={readOnly}
          placeholder={t("networks.add.placeholder")}
          label={t("networks.add.label")}
          help={t("networks.add.help")}
          aria-describedby={addLayerId}
        />
        <LayerBadge
          id={addLayerId}
          layer="public"
          label={t("layer.public")}
          wrap
        />
      </div>
    </>
  );
}

function statusIdOf(status: NetworkHeadStatus): string {
  return status.kind === "line" || status.kind === "check"
    ? status.kind
    : `${status.kind}-${status.level}`;
}

/**
 * One thing the head of a row says: its form (a check, a triangle, a clock, a badge, an hourglass, a circle of alert)
 * AND its words, the colour only reinforcing them (1.4.1; maquette profil-definitif §4, §6). The words of a badge are
 * the frozen ones of the verification (`verif.badge.*`); the two of a request are new (jurist, D34).
 */
function HeadStatus({
  status,
  line,
  network,
}: {
  status: NetworkHeadStatus;
  line: CreatorNetworkLine;
  network: string;
}) {
  const t = useTranslations("creatorProfile");
  const tVerification = useTranslations("verification");
  const locale = useLocale();
  switch (status.kind) {
    case "line":
      return <LineStatus state={status.state} line={line} />;
    case "badge": {
      const keys = badgeKeysOf(status.badge);
      if (keys === null) {
        return null;
      }
      return (
        <StatusBadge
          tone={keys.needsAction ? "warning" : "verified"}
          variant="text"
          icon={keys.needsAction ? ClockIcon : BadgeCheckIcon}
        >
          {tVerification(keys.label, {
            network,
            date: formatVerificationDate(status.badge.grantedAt, locale),
          })}
        </StatusBadge>
      );
    }
    case "requested":
      return (
        <StatusBadge tone="info" variant="text" icon={HourglassIcon}>
          {t("networks.verif.requested", {
            level: status.level,
            date: formatVerificationDate(status.since, locale),
          })}
        </StatusBadge>
      );
    case "resume":
      return (
        <StatusBadge tone="warning" variant="text" icon={CircleAlertIcon}>
          {t("networks.verif.resume", { level: status.level })}
        </StatusBadge>
      );
    case "check":
      return <NetworkCheckStatus check={status.check} />;
  }
}

/** The state of the line, the first of the head. */
function LineStatus({
  state,
  line,
}: {
  state: HeadLineState;
  line: CreatorNetworkLine;
}) {
  const t = useTranslations("creatorProfile");
  const locale = useLocale();
  if (state === "complete") {
    return (
      <StatusBadge tone="success" variant="text" icon={CircleCheckIcon}>
        {t("summary.complete")}
      </StatusBadge>
    );
  }
  if (state === "stale") {
    return (
      <StatusBadge tone="warning" variant="text" icon={ClockIcon}>
        {t("networks.state.stale", {
          date: formatFiguresDate(line.figuresMeasuredAt ?? "", locale),
        })}
      </StatusBadge>
    );
  }
  return (
    <StatusBadge tone="warning" variant="text" icon={TriangleAlertIcon}>
      {state === "wrongLink"
        ? t("networks.state.wrongLink")
        : t("summary.incomplete")}
    </StatusBadge>
  );
}

/** What the page of a network holds: the fields of a line, the state of its verification, its removal. */
function NetworkPanel({
  line,
  state,
  network,
  verification,
  rows,
  now,
  bandLabelOf,
  stepLayerId,
  readOnly,
  onRemove,
  check,
}: {
  line: CreatorNetworkLine;
  state: CreatorNetworksState;
  network: string;
  /** The verification of the network, on the line that speaks for it; null on the others. */
  verification: CreatorVerificationState | null;
  rows: readonly HubRow[];
  now: Date;
  bandLabelOf: (group: string, code: string) => string;
  stepLayerId: string;
  readOnly: boolean;
  onRemove: () => void;
  /** The zone that prepares the verifications sent with the profile (RUH-12), else the state read only. */
  check: { zone: CheckZone; checks: NetworkChecksState } | null;
}) {
  const t = useTranslations("creatorProfile");
  const locale = useLocale();
  const draft = state.drafts[line.id];
  const errors = state.errors[line.id] ?? {};
  if (draft === undefined) {
    return null;
  }

  /** The help of a field: the hint of the writing for the two counts that have one, its own text otherwise. */
  const helpOf = (key: LineFieldKey): string => {
    if (key === "posts") {
      return t("posts30d.hint");
    }
    if (key === "comments") {
      return t("comments.hint");
    }
    return t(`networks.fields.${key}.help`);
  };

  /**
   * One field of the row, its help and what goes with it UNDER the control, so that the controls of a grid stay on
   * one line whatever each help says. A short visible label keeps the whole one as its accessible name (E03-Q11).
   */
  const field = (
    key: LineFieldKey,
    limit: number,
    extra: { band?: string | null; note?: string } = {},
  ) => {
    const error = errors[key];
    const id = lineControlIdOf(line.id, key);
    const helpId = `${id}-hint`;
    const bandId = extra.band === undefined ? null : `${id}-band`;
    const noteId = extra.note === undefined ? null : `${id}-note`;
    const short = key === "posts" || key === "comments" || key === "engagement";
    return (
      <div className="flex min-w-0 flex-col gap-2">
        <TextField
          id={id}
          name={`${line.id}-${key}`}
          value={draft[key]}
          maxLength={limit}
          onChange={(value) => state.change(line.id, key, value)}
          type={key === "profileUrl" ? "url" : "text"}
          inputMode={INPUT_MODES[key]}
          width={INPUT_MODES[key] === undefined ? undefined : "number"}
          suffix={key === "engagement" ? "%" : undefined}
          label={
            short
              ? t(`networks.fields.${key}.short`)
              : t(`networks.fields.${key}.label`)
          }
          aria-label={short ? t(`networks.fields.${key}.label`) : undefined}
          requiredLabel={
            line.isPrimary &&
            (key === "handle" || key === "profileUrl" || key === "followers")
              ? t("field.required")
              : undefined
          }
          describedBy={stepLayerId}
          aria-describedby={cn(bandId, helpId, noteId)}
          error={error === undefined ? undefined : t(`issues.${error}`)}
        />
        {bandId === null ? null : (
          <FieldMessage kind="seen" id={bandId} data-band-of={key}>
            {extra.band === null || extra.band === undefined
              ? t("networks.bands.notYet")
              : t("networks.bands.seen", { band: extra.band })}
          </FieldMessage>
        )}
        <p id={helpId} className={MEMBER_FIELD_HELP_CLASSES}>
          {helpOf(key)}
        </p>
        {noteId === null ? null : (
          <p id={noteId} className={MEMBER_FIELD_HELP_CLASSES}>
            {extra.note}
          </p>
        )}
      </div>
    );
  };

  /**
   * A priority metric and, under it on the main account, what a brand sees of it (L2DU-7): the band the system
   * derived, read as the API says it; the other lines give none (RG22).
   */
  const metric = (key: "followers" | "posts" | "comments", limit: number) => {
    if (!line.isPrimary) {
      return field(key, limit);
    }
    const code = line.bands === null ? null : METRIC_BAND[key].of(line.bands);
    return field(key, limit, {
      band: code === null ? null : bandLabelOf(METRIC_BAND[key].group, code),
    });
  };

  const stale = areFiguresStale(line.figuresMeasuredAt, now);
  const source =
    line.figuresSource === "agent_observed"
      ? t("figures.source.agent_observed")
      : t("figures.source.declared");
  const caption =
    line.figuresMeasuredAt === null
      ? t("figures.undated", { source })
      : t("figures.dated", {
          source,
          date: formatFiguresDate(line.figuresMeasuredAt, locale),
        });
  const metricsId = `${lineControlIdOf(line.id, "followers")}-group`;

  return (
    <>
      <fieldset disabled={readOnly} className="flex min-w-0 flex-col gap-5">
        <FieldGrid columns={2} className="items-start">
          {field("handle", CREATOR_HANDLE_MAX_LENGTH)}
          {field("profileUrl", CREATOR_PROFILE_URL_MAX_LENGTH)}
        </FieldGrid>
        <div
          role="group"
          aria-labelledby={metricsId}
          className="flex flex-col gap-3"
        >
          <h4 id={metricsId} className={GROUP_TITLE_CLASSES}>
            {t("networks.metrics.title")}
          </h4>
          <p className={MEMBER_FIELD_HELP_CLASSES}>
            {t("priorityMetrics.explain")}
          </p>
          <FieldGrid columns={3} className="items-start">
            {metric("followers", 15)}
            {metric("posts", 10)}
            {metric("comments", 15)}
          </FieldGrid>
          <p
            className={
              line.figuresSource === "agent_observed"
                ? OBSERVED_CAPTION_CLASSES
                : FIGURES_CAPTION_CLASSES
            }
            data-figures-source={line.figuresSource}
          >
            {line.figuresSource === "agent_observed" ? (
              <BadgeCheckIcon
                aria-hidden="true"
                className="size-(--size-icon-sm) shrink-0"
              />
            ) : (
              <ClockIcon
                aria-hidden="true"
                className="size-(--size-icon-sm) shrink-0"
              />
            )}
            <span data-figures-caption="">{caption}</span>
          </p>
          {stale && line.figuresMeasuredAt !== null ? (
            <Notice tone="warning">
              {t("figures.stale", {
                date: formatFiguresDate(line.figuresMeasuredAt, locale),
              })}
            </Notice>
          ) : null}
          {state.toConfirm.has(line.id) ? (
            <Notice tone="info">
              {holdsEveryPriorityFigure(line)
                ? t("figures.confirmAll")
                : t("figures.confirmSome")}
            </Notice>
          ) : null}
          {holdsPriorityFigure(line) || state.toConfirm.has(line.id) ? (
            <div>
              <Button
                variant="secondary"
                onClick={() => state.confirm(line.id)}
              >
                {t("figures.confirm")}
              </Button>
            </div>
          ) : null}
        </div>
        <Disclosure
          variant="optional"
          summary={t("wizard.fold", { count: 3 })}
          forceOpen={
            errors.pseudonym !== undefined ||
            errors.reach !== undefined ||
            errors.engagement !== undefined
          }
          data-fold=""
        >
          <div className="flex flex-col gap-5">
            {field("pseudonym", CREATOR_PSEUDONYM_MAX_LENGTH)}
            <FieldGrid columns={2} className="items-start">
              {field("reach", 15)}
              {field(
                "engagement",
                6,
                line.figuresSource === "agent_observed"
                  ? {}
                  : { note: t("engagement.unverified") },
              )}
            </FieldGrid>
          </div>
        </Disclosure>
      </fieldset>
      {verification === null ? null : check === null ? (
        <NetworkVerificationState
          line={line}
          network={network}
          verification={verification}
          rows={rows}
        />
      ) : (
        <NetworkCheckZone
          line={line}
          network={network}
          zone={check.zone}
          verification={verification}
          rows={rows}
          checks={check.checks}
        />
      )}
      {line.networkCode === YOUTUBE_NETWORK_CODE ? (
        <SocialConnectionZone
          lineId={line.id}
          networkCode={line.networkCode}
          networkParam={networkParamOf(line, state.lines)}
        />
      ) : null}
      <Removal
        id={line.id}
        network={network}
        disabled={readOnly}
        onRemove={onRemove}
      />
    </>
  );
}

/** L2DU-10: a removal is asked in the row itself, before the call; the focus follows the choice. */
function Removal({
  id,
  network,
  disabled,
  onRemove,
}: {
  id: string;
  network: string;
  /** A frozen profile still shows the gesture: it asks nothing. */
  disabled: boolean;
  onRemove: () => void;
}) {
  const t = useTranslations("creatorProfile");
  const [confirming, setConfirming] = useState(false);
  const removeButton = useRef<HTMLButtonElement>(null);
  const keepButton: RefObject<HTMLButtonElement | null> = useRef(null);
  const answered = useRef(false);
  useEffect(() => {
    // The button that was pressed is gone: the focus goes to "Garder" (the safe answer), or back to
    // "Retirer" once the removal is given up.
    if (confirming) {
      keepButton.current?.focus();
    } else if (answered.current) {
      removeButton.current?.focus();
    }
  }, [confirming]);
  const questionId = `${id}-remove-question`;
  return confirming ? (
    <div
      role="group"
      aria-labelledby={questionId}
      className="flex flex-wrap items-center gap-x-3 gap-y-1"
    >
      <p id={questionId} className="text-md font-semibold text-text-primary">
        {t("networks.removeConfirm", { network })}
      </p>
      <Button
        variant="danger"
        onClick={onRemove}
        aria-label={t("networks.removeNow", { network })}
      >
        {t("networks.remove")}
      </Button>
      <Button
        ref={keepButton}
        variant="secondary"
        onClick={() => {
          answered.current = true;
          setConfirming(false);
        }}
        aria-label={t("networks.removeKeepNamed", { network })}
      >
        {t("networks.removeKeep")}
      </Button>
    </div>
  ) : (
    <div>
      <Button
        ref={removeButton}
        variant="text"
        disabled={disabled}
        onClick={() => setConfirming(true)}
        aria-label={t("networks.removeNamed", { network })}
      >
        {t("networks.remove")}
      </Button>
    </div>
  );
}
