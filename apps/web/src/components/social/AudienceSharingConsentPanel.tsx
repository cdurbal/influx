"use client";

// The four demographic display consents of one network line, on its page of step 4 (archives/jalons/sae, line 05; modele.md §3;
// docs/social-apis/04 RG-CONF04 to RG-CONF10, RG-CONF24, CL-C1, CL-C2; D107, D116): one `role="switch"` for the country,
// the age, the gender and the others, each « of your audience » with its state written, never by colour alone. Outside the
// form of the audience (RG-CONF07): a switch calls only the consents, never the connection nor the marketing consent
// (D63). It draws; what each switch says is audience-sharing-view.ts, the calls use-audience-sharing.ts. No amount,
// rate or demographic value (D78).
import type { AudienceSharingDimension } from "@influx/contracts/social";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { Button } from "@/components/member/ui/Button";
import {
  memberChoiceInputClasses,
  memberChoiceRowClasses,
  MEMBER_FIELD_HELP_CLASSES,
} from "@/components/member/ui/field-classes";
import { Notice } from "@/components/member/ui/Notice";
import { Skeleton } from "@/components/member/ui/Skeleton";
import { StatusBadge } from "@/components/member/ui/StatusBadge";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import {
  CircleCheckIcon,
  CircleDashedIcon,
  ClockIcon,
} from "@/components/ui/icons";
import {
  isF6NoticeShown,
  isPrivateImportNoticeShown,
  sharingRowsOf,
  type SharingRow,
  type SharingWord,
} from "./audience-sharing-view";
import { useAudienceSharing } from "./use-audience-sharing";

const GROUP_CLASSES = "flex min-w-0 flex-col gap-3";
// TK3.1: a title of the member screens is in Manrope (font-display), at a fixed KEO size.
const TITLE_CLASSES = "font-display text-md font-semibold text-text-primary";
const SENTENCE_CLASSES = "text-sm text-text-secondary";

type Translate = ReturnType<typeof useTranslations>;

/** The label of a switch: static keys, so that each text keeps a reader. */
function labelOf(t: Translate, word: SharingWord): string {
  switch (word) {
    case "country":
      return t("audience.sharing.country");
    case "age":
      return t("audience.sharing.age");
    case "gender":
      return t("audience.sharing.gender");
    case "other":
      return t("audience.sharing.other");
  }
}

function stateOf(t: Translate, state: SharingRow["state"]): string {
  switch (state) {
    case "on":
      return t("audience.sharing.state.on");
    case "off":
      return t("audience.sharing.state.off");
    case "pending":
      return t("audience.sharing.state.pending");
  }
}

const STATE_BADGES = {
  on: { tone: "success", icon: CircleCheckIcon },
  off: { tone: "neutral", icon: CircleDashedIcon },
  pending: { tone: "neutral", icon: ClockIcon },
} as const satisfies Record<SharingRow["state"], unknown>;

export function AudienceSharingConsentPanel({
  lineId,
  networkCode,
  isPrimary,
}: {
  /** The line of the profile: its identifier is the `socialAccountId` of the API, connected or not (D116). */
  lineId: string;
  networkCode: string;
  isPrimary: boolean;
}) {
  const t = useTranslations("creatorProfile");
  const announce = useAnnouncer();
  const titleId = useId();
  const state = useAudienceSharing(lineId);

  if (state.phase === "loading") {
    return (
      <div className={GROUP_CLASSES} data-audience-sharing-state="loading">
        <Skeleton shape="row" count={4} label={t("networks.loading")} />
      </div>
    );
  }
  if (state.phase === "unavailable") {
    return (
      <div className={GROUP_CLASSES} data-audience-sharing-state="unread">
        <Button variant="secondary" onClick={state.retry}>
          {t("page.retry")}
        </Button>
      </div>
    );
  }

  const rows = sharingRowsOf(state.consents, state.providers, networkCode);
  const onToggle = async (
    dimension: AudienceSharingDimension,
    word: SharingWord,
    shared: boolean,
  ) => {
    const saved = await state.toggle(dimension, shared);
    if (saved !== null) {
      // the label of the dimension and the word of its state, as the server now holds it
      announce(
        t("audience.sharing.announce", {
          label: labelOf(t, word),
          state: t(
            saved.isSharedWithBrands
              ? "audience.sharing.state.on"
              : "audience.sharing.state.off",
          ),
        }),
      );
    }
  };

  return (
    <section
      role="group"
      aria-labelledby={titleId}
      className={GROUP_CLASSES}
      data-audience-sharing={networkCode}
    >
      <h3 id={titleId} className={TITLE_CLASSES}>
        {t("audience.sharing.title")}
      </h3>
      <p className={SENTENCE_CLASSES}>{t("audience.sharing.intro")}</p>
      {isPrivateImportNoticeShown(state.consents) ? (
        <Notice tone="info" data-audience-sharing-notice="private">
          {t("audience.sharing.private")}
        </Notice>
      ) : null}
      <ul className="flex flex-col gap-2">
        {rows.map((row) => (
          <SharingSwitch
            key={row.dimension}
            row={row}
            busy={state.busy !== null}
            label={labelOf(t, row.word)}
            stateText={stateOf(t, row.state)}
            reasonText={
              row.reason === null
                ? null
                : row.reason === "permission"
                  ? t("audience.sharing.reason.permission")
                  : t("audience.sharing.reason.notOffered")
            }
            extra={
              row.dimension === "audience_country" &&
              isF6NoticeShown(isPrimary, rows)
                ? t("audience.sharing.f6")
                : null
            }
            onChange={(shared) =>
              void onToggle(row.dimension, row.word, shared)
            }
          />
        ))}
      </ul>
      {state.failed ? (
        <ErrorNotice>{t("audience.sharing.error")}</ErrorNotice>
      ) : null}
    </section>
  );
}

function SharingSwitch({
  row,
  busy,
  label,
  stateText,
  reasonText,
  extra,
  onChange,
}: {
  row: SharingRow;
  busy: boolean;
  label: string;
  stateText: string;
  reasonText: string | null;
  /** The effect on the search (RG-CONF09), under the switch of the country of the main line. */
  extra: string | null;
  onChange: (shared: boolean) => void;
}) {
  const id = useId();
  const stateId = `${id}-state`;
  const detailId = `${id}-detail`;
  const badge = STATE_BADGES[row.state];
  const detail = [reasonText, extra].filter((text) => text !== null);
  return (
    <li
      className="flex flex-col gap-1"
      data-audience-sharing-dimension={row.dimension}
      data-audience-sharing-value={row.state}
    >
      <label className={memberChoiceRowClasses(row.disabled)}>
        <input
          type="checkbox"
          role="switch"
          className={memberChoiceInputClasses(row.disabled)}
          checked={row.shared}
          disabled={row.disabled}
          aria-describedby={[stateId, detail.length === 0 ? null : detailId]
            .filter((part) => part !== null)
            .join(" ")}
          // `aria-disabled`, never `disabled`, while a gesture runs: the switch keeps its focus (one gesture at a time)
          aria-disabled={busy || undefined}
          onChange={(event) => {
            if (!busy) {
              onChange(event.target.checked);
            }
          }}
        />
        <span className="font-semibold text-text-primary">{label}</span>
      </label>
      <p id={stateId} className={SENTENCE_CLASSES}>
        <StatusBadge tone={badge.tone} variant="text" icon={badge.icon}>
          {stateText}
        </StatusBadge>
      </p>
      {detail.length === 0 ? null : (
        <div id={detailId} className="flex flex-col gap-1">
          {detail.map((text) => (
            <p key={text} className={MEMBER_FIELD_HELP_CLASSES}>
              {text}
            </p>
          ))}
        </div>
      )}
    </li>
  );
}
