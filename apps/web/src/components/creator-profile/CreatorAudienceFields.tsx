"use client";

// Step 4 of "mon profil", « Votre audience » (creator; E03.4, E03.10; docs/mvp/17 §5.2; 07 RG55 to RG61, RG63, RG111,
// RG140 to RG151, CA26 to CA28, CA95 to CA103; jalons/ruf, commit 05; D107, RUH-R6c): the list of the network lines
// (C44, the star a mark), each row leading to the page of its network (`?step=4&network=<code>`, the codes of step 3),
// then, on that page, three groups under a rule: the countries (the main one and its share, four others at 10 % or more,
// « Ajouter un pays »), the age bands and the genders, as whole percentages. Under each group the total typed and the
// « others » the API says, never completed nor computed by the screen (RG57); an optional group is never counted as
// missing (RU-33). The visible labels are short, their accessible names the whole ones, and each group's title names
// the audience (RG55, CA28, E03-Q11). The shares are described by the label of the step (drawn by the page), the lists
// of countries by their own (visible to every brand, RG58). The fields only display the draft and report a change: the
// body, the checks, the totals and the state of a line are creator-audience-view.ts and apps/api. A frozen profile
// still shows each network. No amount, rate, net or price (D78).
import type { CreatorNetworkLine } from "@influx/contracts/creator-profile";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef } from "react";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import { EmptyState } from "@/components/member/ui/EmptyState";
import { FieldGrid } from "@/components/member/ui/Field";
import { describedByOf } from "@/components/member/ui/field-ids";
import { FieldMessage } from "@/components/member/ui/FieldMessage";
import { LayerBadge } from "@/components/member/ui/LayerBadge";
import { NetworkIcon } from "@/components/member/ui/NetworkIcon";
import {
  NetworkList,
  NetworkStatuses,
  networkLinkId,
  type NetworkStatus,
} from "@/components/member/ui/NetworkList";
import { SingleChoiceField } from "@/components/member/ui/SingleChoiceField";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { StatusBadge } from "@/components/member/ui/StatusBadge";
import { TextField } from "@/components/member/ui/TextField";
import { memberTextLinkClasses } from "@/components/member/ui/button-classes";
import type { ChoiceOption } from "@/components/member/ui/choice-option";
import { cn } from "@/components/ui/class-names";
import {
  CircleCheckIcon,
  CircleDashedIcon,
  InboxIcon,
  StarIcon,
  TriangleAlertIcon,
} from "@/components/ui/icons";
import { AudienceSharingConsentPanel } from "@/components/social/AudienceSharingConsentPanel";
import { getLocalizedCountryOptions } from "@/content/country-codes";
import type { AppLocale } from "@/i18n/routing";
import { memberStepPath } from "@/lib/member-paths";
import {
  GROUP_TITLE_CLASSES,
  PRIMARY_MENTION_CLASSES,
  SUBGROUP_RULE_CLASSES,
} from "./creator-profile-classes";
import {
  AUDIENCE_AGE_CODES,
  AUDIENCE_GENDER_CODES,
  OTHER_COUNTRIES_MAX,
  audienceControlIdOf,
  audienceLineStateOf,
  audienceTotalOf,
  remainderShownOf,
  type AudienceDimension,
  type AudienceDraft,
  type AudienceErrors,
  type AudienceRow,
} from "./creator-audience-view";
import {
  lineNameOf,
  networkParamOf,
  pageHandleOf,
  type NetworkRoute,
} from "./creator-networks-view";
import type { CreatorAudienceState } from "./use-creator-audience";
import type { CreatorNetworksState } from "./use-creator-networks";

const GROUP_CLASSES = "flex min-w-0 flex-col gap-3";
const SENTENCE_CLASSES = "text-sm text-text-secondary";
/** Between the total typed and the « others » (E03.4-S03). */
const SEPARATOR = " · ";

type BlockProps = {
  networks: CreatorNetworksState;
  audience: CreatorAudienceState;
  labelOf: (networkCode: string) => string;
  /** The label of the step (« visible after an introduction »), which describes every share; drawn by the page. */
  stepLayerId: string;
  /** The face the address asks for (`networkAddressOf`): the list, the page of a line, or nothing while the lines load. */
  route: NetworkRoute;
  /** The address of a page (`?step=4&network=<code>`) or, for `null`, of the list (`?step=4`): the links of the rows. */
  hrefOf: (param: string | null) => string;
  /** A frozen profile: each network is still shown, nothing of it changes. */
  readOnly: boolean;
};

/**
 * Step 4: the list of the lines, each leading to its page (RG140 to RG142); or the page of one network, its states,
 * the introduction of the audience, the label of the step and the form (RG145). Without a line, the way to step 3,
 * which holds them (RG149).
 */
export function AudienceFields({
  networks,
  audience,
  labelOf,
  stepLayerId,
  route,
  hrefOf,
  readOnly,
}: BlockProps) {
  const t = useTranslations("creatorProfile");
  const locale = useLocale() as AppLocale;
  const countries = useMemo<ChoiceOption[]>(
    () =>
      getLocalizedCountryOptions(locale).map(({ code, name }) => ({
        code,
        label: name,
      })),
    [locale],
  );

  // Back from a page to the list (the link, the step of the column, the button of the browser): the focus returns to
  // the row of the network left (RG147), as on step 3.
  const openId = route.kind === "page" ? route.lineId : null;
  const lastOpen = useRef<string | null>(null);
  useEffect(() => {
    const left = lastOpen.current;
    lastOpen.current = openId;
    if (left === null || route.kind !== "list") {
      return;
    }
    document.getElementById(networkLinkId(left))?.focus();
  }, [openId, route.kind]);

  if (networks.phase === "loading" || route.kind === "waiting") {
    return <Skeleton shape="row" count={3} label={t("networks.loading")} />;
  }
  if (networks.phase !== "ready") {
    return (
      <EmptyState
        kind="error"
        title={t("networks.unavailable")}
        action={
          <Button variant="secondary" onClick={networks.reload}>
            {t("page.retry")}
          </Button>
        }
      />
    );
  }
  const lines = networks.lines;
  if (lines.length === 0) {
    return (
      <div className="flex flex-col items-start gap-1">
        <EmptyState
          kind="inline"
          icon={InboxIcon}
          title={t("audience.noLines")}
        />
        <a
          href={memberStepPath("accountProfile", locale, 3)}
          className={memberTextLinkClasses()}
        >
          {t("audience.noLinesLink")}
        </a>
      </div>
    );
  }
  const nameOf = (line: CreatorNetworkLine) =>
    lineNameOf(line, lines, labelOf(line.networkCode));
  /** What a row or a page says of its line (RG141): the state of its audience, then « Compte principal ». */
  const statusesOf = (line: CreatorNetworkLine): NetworkStatus[] => [
    {
      id: "audience",
      content: <AudienceState state={audienceLineStateOf(line)} />,
    },
    ...(line.isPrimary
      ? [
          {
            id: "primary",
            content: (
              <StatusBadge tone="neutral" variant="text">
                {t("networks.primary.label")}
              </StatusBadge>
            ),
          },
        ]
      : []),
  ];

  const page =
    route.kind === "page"
      ? lines.find((line) => line.id === route.lineId)
      : undefined;
  if (page !== undefined) {
    return (
      <>
        <div className="flex flex-col gap-3" data-network-states="">
          <NetworkStatuses statuses={statusesOf(page).slice(0, 1)} />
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
        <p className={SENTENCE_CLASSES}>{t("audience.intro")}</p>
        <LayerBadge
          id={stepLayerId}
          layer="revealed"
          label={t("layer.revealed")}
          wrap
        />
        {/* One form per line: what is typed stays in the draft the hook holds (E03.4-CA01). */}
        <AudienceLine
          key={page.id}
          line={page}
          audience={audience}
          countries={countries}
          stepLayerId={stepLayerId}
          readOnly={readOnly}
        />
        {/* Outside the form of the audience (RG-CONF07): the consents are their own calls, a frozen profile keeps them. */}
        <AudienceSharingConsentPanel
          key={`sharing-${page.id}`}
          lineId={page.id}
          networkCode={page.networkCode}
          isPrimary={page.isPrimary}
        />
      </>
    );
  }

  return (
    <NetworkList
      star="mark"
      readOnly={readOnly}
      networks={lines.map((line) => ({
        id: line.id,
        name: labelOf(line.networkCode),
        href: hrefOf(networkParamOf(line, lines)),
        linkLabel: t("audience.row.open", { network: nameOf(line) }),
        primary: line.isPrimary,
        icon: <NetworkIcon code={line.networkCode} />,
        handle: pageHandleOf(networks.drafts[line.id]) ?? undefined,
        statuses: statusesOf(line),
        attributes: { "data-audience-row": line.networkCode },
      }))}
    />
  );
}

/** The state of an audience in words, with its own form (1.4.1): complete, to complete, or not filled in. */
function AudienceState({
  state,
}: {
  state: ReturnType<typeof audienceLineStateOf>;
}) {
  const t = useTranslations("creatorProfile");
  switch (state) {
    case "complete":
      return (
        <StatusBadge tone="success" variant="text" icon={CircleCheckIcon}>
          {t("summary.complete")}
        </StatusBadge>
      );
    case "incomplete":
      return (
        <StatusBadge tone="warning" variant="text" icon={TriangleAlertIcon}>
          {t("summary.incomplete")}
        </StatusBadge>
      );
    case "empty":
      return (
        <StatusBadge tone="neutral" variant="text" icon={CircleDashedIcon}>
          {t("audience.state.empty")}
        </StatusBadge>
      );
  }
}

/** A refusal about a whole group is said once as it appears: its message (C19) does not speak by itself. */
function useAnnouncedErrors(messages: readonly (string | undefined)[]) {
  const announce = useAnnouncer();
  const told = useRef<ReadonlySet<string>>(new Set());
  const shown = messages.filter((message) => message !== undefined).join("\n");
  useEffect(() => {
    const now = new Set(shown === "" ? [] : shown.split("\n"));
    for (const message of now) {
      if (!told.current.has(message)) {
        announce(message);
      }
    }
    told.current = now;
  }, [shown, announce]);
}

function AudienceLine({
  line,
  audience,
  countries,
  stepLayerId,
  readOnly,
}: {
  line: CreatorNetworkLine;
  audience: CreatorAudienceState;
  countries: readonly ChoiceOption[];
  stepLayerId: string;
  readOnly: boolean;
}) {
  const t = useTranslations("creatorProfile");
  const draft = audience.draftOf(line);
  const errors: AudienceErrors = audience.errorsOf(line.id);
  const update = (change: (current: AudienceDraft) => AudienceDraft) =>
    audience.change(line, change);
  const issue = (key: keyof AudienceErrors) => {
    const found = errors[key];
    if (found === undefined) {
      return undefined;
    }
    // The total of a dimension is told when it is over 100 (L2DU-11): the same sum the plan refuses on.
    let sum = 0;
    if (key === "countries" || key === "ages" || key === "genders") {
      sum = audienceTotalOf(draft, key);
    } else if (key === "form") {
      sum = Math.max(
        audienceTotalOf(draft, "countries"),
        audienceTotalOf(draft, "ages"),
        audienceTotalOf(draft, "genders"),
      );
    }
    return t(`issues.${found}`, { sum });
  };
  useAnnouncedErrors(
    (["others", "countries", "ages", "genders", "form"] as const).map(issue),
  );
  const id = (field: string) => audienceControlIdOf(line.id, field);
  const required = line.isPrimary ? t("field.required") : undefined;
  // A short visible label keeps the whole one as its accessible name, the requirement included (E03-Q11).
  const nameOf = (label: string) =>
    required === undefined ? label : `${label} (${required})`;

  // L2DU-5: the focus follows the row added (its country) or the row removed (the button to add one).
  const pendingFocus = useRef<{
    kind: "added" | "removed";
    index: number;
  } | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const othersCount = draft.others.length;
  const lineId = line.id;
  useEffect(() => {
    const wanted = pendingFocus.current;
    pendingFocus.current = null;
    if (wanted === null) {
      return;
    }
    if (wanted.kind === "added") {
      document
        .getElementById(audienceControlIdOf(lineId, `otherCode${wanted.index}`))
        ?.focus();
    } else {
      addButton.current?.focus();
    }
  }, [othersCount, lineId]);

  const setOther = (index: number, row: Partial<AudienceRow>) =>
    update((current) => ({
      ...current,
      others: current.others.map((other, position) =>
        position === index ? { ...other, ...row } : other,
      ),
    }));

  /** One share: 128 px and « % », described by the label of the step and by the refusal of its group. */
  const share = (options: {
    field: string;
    value: string;
    label: string;
    name?: string;
    requiredLabel?: string;
    error?: string;
    groupErrorId?: string;
    onChange: (value: string) => void;
  }) => (
    <TextField
      id={id(options.field)}
      name={id(options.field)}
      value={options.value}
      maxLength={3}
      inputMode="numeric"
      width="number"
      suffix="%"
      onChange={options.onChange}
      label={options.label}
      aria-label={options.name}
      requiredLabel={options.requiredLabel}
      describedBy={stepLayerId}
      aria-describedby={options.groupErrorId}
      error={options.error}
    />
  );

  /** A list of countries, followed by its own layer: who sees a country is not who sees its share. */
  const country = (options: {
    field: string;
    value: string;
    label: string;
    name?: string;
    requiredLabel?: string;
    error?: string;
    onChange: (code: string) => void;
  }) => {
    const layerId = `${id(options.field)}-layer-public`;
    return (
      <div className="flex min-w-0 flex-col gap-2">
        <SingleChoiceField
          id={id(options.field)}
          name={id(options.field)}
          options={countries}
          value={options.value === "" ? null : options.value}
          placeholder={t("field.choose")}
          onChange={options.onChange}
          label={options.label}
          aria-label={options.name}
          requiredLabel={options.requiredLabel}
          aria-describedby={layerId}
          error={options.error}
        />
        <LayerBadge
          id={layerId}
          layer="public"
          label={t("layer.public")}
          wrap
        />
      </div>
    );
  };

  const totals = (dimension: AudienceDimension) => {
    const remainder = remainderShownOf(line, draft, dimension);
    const error = issue(dimension);
    return (
      <div className="flex flex-col gap-1">
        <p className={cn(SENTENCE_CLASSES, "tabular-nums")}>
          <span data-total={dimension}>
            {t("audience.total", {
              sum: audienceTotalOf(draft, dimension),
            })}
          </span>
          {remainder === null ? null : (
            <>
              {SEPARATOR}
              <span data-remainder={dimension}>
                {t("audience.remainder", { share: remainder })}
              </span>
            </>
          )}
        </p>
        {error === undefined ? null : (
          <FieldMessage kind="error" id={id(`${dimension}-error`)}>
            {error}
          </FieldMessage>
        )}
      </div>
    );
  };
  const errorIdOf = (dimension: AudienceDimension) =>
    errors[dimension] === undefined ? undefined : id(`${dimension}-error`);
  const othersErrorId =
    errors.others === undefined ? undefined : id("others-error");

  return (
    <fieldset
      disabled={readOnly}
      className="flex min-w-0 flex-col gap-5"
      data-audience-line={line.networkCode}
    >
      <div
        role="group"
        aria-labelledby={id("countries")}
        className={GROUP_CLASSES}
      >
        <h3 id={id("countries")} className={GROUP_TITLE_CLASSES}>
          {t("audience.countries.legend")}
        </h3>
        <FieldGrid columns={2} className="items-start">
          {country({
            field: "mainCode",
            value: draft.main.code,
            label: t("audience.countries.mainShort"),
            name: nameOf(t("audience.countries.main")),
            requiredLabel: required,
            error: issue("mainCountry"),
            onChange: (code) =>
              update((current) => ({
                ...current,
                main: { ...current.main, code },
              })),
          })}
          {share({
            field: "mainShare",
            value: draft.main.share,
            label: t("audience.countries.mainShareShort"),
            name: nameOf(t("audience.countries.mainShare")),
            requiredLabel: required,
            error: issue("mainShare"),
            groupErrorId: errorIdOf("countries"),
            onChange: (value) =>
              update((current) => ({
                ...current,
                main: { ...current.main, share: value },
              })),
          })}
        </FieldGrid>
        {draft.others.map((row, index) => (
          <div
            key={index}
            className={cn("flex flex-col gap-3", SUBGROUP_RULE_CLASSES)}
          >
            {country({
              field: `otherCode${index}`,
              value: row.code,
              label: t("audience.countries.other", { index: index + 1 }),
              onChange: (code) => setOther(index, { code }),
            })}
            {share({
              field: `otherShare${index}`,
              value: row.share,
              label: t("audience.countries.otherShare", { index: index + 1 }),
              groupErrorId: describedByOf(
                othersErrorId,
                errorIdOf("countries"),
              ),
              onChange: (value) => setOther(index, { share: value }),
            })}
            <div>
              <Button
                variant="text"
                onClick={() => {
                  pendingFocus.current = { kind: "removed", index };
                  update((current) => ({
                    ...current,
                    others: current.others.filter(
                      (_, position) => position !== index,
                    ),
                  }));
                }}
                aria-label={t("audience.countries.removeOther", {
                  index: index + 1,
                })}
              >
                {t("networks.remove")}
              </Button>
            </div>
          </div>
        ))}
        {errors.others === undefined ? null : (
          <FieldMessage kind="error" id={othersErrorId}>
            {issue("others")}
          </FieldMessage>
        )}
        {draft.others.length < OTHER_COUNTRIES_MAX ? (
          <div>
            <Button
              ref={addButton}
              variant="secondary"
              onClick={() => {
                pendingFocus.current = { kind: "added", index: othersCount };
                update((current) => ({
                  ...current,
                  others: [...current.others, { code: "", share: "" }],
                }));
              }}
            >
              {t("audience.countries.add")}
            </Button>
          </div>
        ) : (
          <p className={SENTENCE_CLASSES}>{t("audience.countries.full")}</p>
        )}
        {totals("countries")}
      </div>

      <div
        role="group"
        aria-labelledby={id("ages")}
        className={cn(GROUP_CLASSES, SUBGROUP_RULE_CLASSES)}
      >
        <h3 id={id("ages")} className={GROUP_TITLE_CLASSES}>
          {t("audience.ages.legend")}
        </h3>
        <FieldGrid columns={4} className="items-end">
          {AUDIENCE_AGE_CODES.map((code) => (
            <div key={code} className="min-w-0">
              {share({
                field: `age${code}`,
                value: draft.ages[code] ?? "",
                label: t(`audience.ages.short.${code}`),
                name: t(`audience.ages.band.${code}`),
                groupErrorId: errorIdOf("ages"),
                onChange: (value) =>
                  update((current) => ({
                    ...current,
                    ages: { ...current.ages, [code]: value },
                  })),
              })}
            </div>
          ))}
        </FieldGrid>
        {totals("ages")}
      </div>

      <div
        role="group"
        aria-labelledby={id("genders")}
        className={cn(GROUP_CLASSES, SUBGROUP_RULE_CLASSES)}
      >
        <h3 id={id("genders")} className={GROUP_TITLE_CLASSES}>
          {t("audience.genders.legend")}
        </h3>
        <FieldGrid columns={3} className="items-end">
          {AUDIENCE_GENDER_CODES.map((code) => (
            <div key={code} className="min-w-0">
              {share({
                field: `gender${code}`,
                value: draft.genders[code] ?? "",
                label: t(`preview.gender.${code}`),
                name: t(`audience.genders.share.${code}`),
                groupErrorId: errorIdOf("genders"),
                onChange: (value) =>
                  update((current) => ({
                    ...current,
                    genders: { ...current.genders, [code]: value },
                  })),
              })}
            </div>
          ))}
        </FieldGrid>
        {totals("genders")}
      </div>

      {errors.form === undefined ? null : (
        <FieldMessage kind="error">{issue("form")}</FieldMessage>
      )}
    </fieldset>
  );
}
