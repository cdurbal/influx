"use client";

// The state of the brand profile, written (docs/mvp/06 RG3, RG9, RG10, RG84, RG85, CA20, CA47; 17 §4.2; jalons/ruf,
// commit 09, modele-ux.md §2): the badge C13 says the state, the notice C17 says the reason and the gesture, never a
// colour alone. The eight sentences of `noticeOf` (the draft, awaiting the decision, published, its changes waiting,
// its changes refused, refused with and without a reason, suspended) each keep their sentence; a refusal carries the
// message of its typed reason, as the API gives it in the account's language, never the internal comment. It displays;
// nothing is decided here. No amount, rate, net or price (D48, D78).
import type {
  BrandProfileResponse,
  PendingChangeField,
} from "@influx/contracts/brand-profile";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { formatDate } from "@/components/account/account-view";
import { Notice } from "@/components/member/ui/Notice";
import { StatusBadge } from "@/components/member/ui/StatusBadge";
import {
  CircleCheckIcon,
  HourglassIcon,
  LockIcon,
  TriangleAlertIcon,
} from "@/components/ui/icons";
import {
  noticeOf,
  type ProfileNotice,
  type ProfileNoticeSource,
} from "./brand-profile-view";
import { pendingFieldLabelKeyOf, pendingFieldsOf } from "./brand-review-view";

/** The badge of each state this page shows: text and icon, never the colour alone. */
const STATE_BADGES = {
  draft: { tone: "neutral", icon: undefined },
  pending_review: { tone: "info", icon: HourglassIcon },
  published: { tone: "success", icon: CircleCheckIcon },
  rejected: { tone: "warning", icon: TriangleAlertIcon },
  suspended: { tone: "neutral", icon: LockIcon },
} as const;

export function BrandStateBadge({
  status,
}: {
  status: BrandProfileResponse["status"];
}) {
  const t = useTranslations("brandProfile");
  const { tone, icon } = STATE_BADGES[status];
  return (
    <StatusBadge tone={tone} icon={icon}>
      {t(`state.${status}`)}
    </StatusBadge>
  );
}

type NoticedProfile = Pick<
  BrandProfileResponse,
  "status" | "submittedAt" | "refusal" | "pendingChanges"
>;

/** What `noticeOf` reads of a profile: the changes waiting make it « under review » (06 RG9). */
function sourceOf(profile: NoticedProfile): ProfileNoticeSource {
  return {
    status: profile.status,
    submittedAt: profile.submittedAt,
    refusal: profile.refusal,
    underReview: profile.pendingChanges.length > 0,
  };
}

type BrandTranslator = ReturnType<typeof useTranslations<"brandProfile">>;

/** The sentence of a notice, as `noticeOf` decides which one. */
export function noticeTextOf(
  t: BrandTranslator,
  notice: ProfileNotice,
  source: Pick<ProfileNoticeSource, "submittedAt">,
  locale: string,
): string {
  switch (notice.kind) {
    case "pendingSince":
      return `${t("status.pending")} ${t("statusText.pendingSince", {
        date:
          source.submittedAt === null
            ? ""
            : formatDate(source.submittedAt, locale === "en" ? "en" : "fr"),
      })}`;
    case "pendingWithPublished":
      return t("status.pendingWithPublished");
    case "revisionRefused":
      return t("status.revisionRefused", { reason: notice.reason });
    case "rejected":
      return `${t("status.rejected", { reason: notice.reason })} ${t("statusText.rejectedNext")}`;
    case "rejectedUnexplained":
      return t("status.rejected", { reason: t("statusText.rejectedReason") });
    default:
      return t(`statusText.${notice.kind}`);
  }
}

/** The tone of the notice of a state: refused and suspended warn, the waits inform. */
function toneOf(notice: ProfileNotice): "warning" | "info" {
  return notice.kind === "rejected" ||
    notice.kind === "rejectedUnexplained" ||
    notice.kind === "revisionRefused" ||
    notice.kind === "suspended"
    ? "warning"
    : "info";
}

/** The fields whose change waits for the review, named (« En cours de validation : nom, logo »). */
function pendingFieldsText(
  t: BrandTranslator,
  locale: string,
  fields: readonly PendingChangeField[],
): string {
  const names = fields.map((field) =>
    t(pendingFieldLabelKeyOf(field) as Parameters<BrandTranslator>[0]),
  );
  return t("status.pendingFields", {
    fields: new Intl.ListFormat(locale, {
      style: "long",
      type: "conjunction",
    }).format(names),
  });
}

/**
 * E10.6: the notice of the state under the identity. A published profile with nothing waiting and nothing refused has
 * none (E10.6-CA01): its one sentence is the rule of its changes, as a plain line. A profile awaiting its decision or
 * suspended says so; the changes waiting are named; a refusal says why and what follows.
 */
export function BrandStateNotice({
  profile,
  locale,
  action,
}: {
  profile: NoticedProfile;
  locale: string;
  /** The gesture of the notice, for a refusal: « Corriger mon profil » (modele-ux.md §1). */
  action?: ReactNode;
}) {
  const t = useTranslations("brandProfile");
  const notice = noticeOf(sourceOf(profile));
  if (notice.kind === "draft") {
    return null;
  }
  const text = noticeTextOf(t, notice, profile, locale);
  if (notice.kind === "published") {
    return <p className="text-sm text-text-secondary">{text}</p>;
  }
  return (
    <Notice
      tone={toneOf(notice)}
      announce={false}
      className="self-stretch"
      action={
        notice.kind === "rejected" || notice.kind === "rejectedUnexplained"
          ? action
          : undefined
      }
    >
      <div className="flex flex-col gap-1 text-sm" data-notice={notice.kind}>
        <p>{text}</p>
        {notice.kind === "pendingWithPublished" ? (
          <p>
            {pendingFieldsText(
              t,
              locale,
              pendingFieldsOf(profile.pendingChanges),
            )}
          </p>
        ) : null}
      </div>
    </Notice>
  );
}

/**
 * E10.7: the state and its sentence under the title of the frame, a published profile never called a draft (E10-Q15).
 * The changes waiting are named as on the page of the profile.
 */
export function BrandStateLine({
  profile,
  locale,
}: {
  profile: NoticedProfile;
  locale: string;
}) {
  const t = useTranslations("brandProfile");
  const notice = noticeOf(sourceOf(profile));
  const sentence = [
    noticeTextOf(t, notice, profile, locale),
    notice.kind === "pendingWithPublished"
      ? pendingFieldsText(t, locale, pendingFieldsOf(profile.pendingChanges))
      : "",
  ]
    .filter((part) => part !== "")
    .join(" ");
  return (
    <p className="flex flex-wrap items-center gap-2 text-sm text-text-secondary">
      <BrandStateBadge status={profile.status} />
      <span>{sentence}</span>
    </p>
  );
}
