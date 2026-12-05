"use client";

// What a decision or a wait tells the creator (docs/mvp/07 RG9, RG10, RG96; jalons/ruf, commit 07, modele-ux.md §2):
// the refusal of a submission or of a change (motif, message of the agent, what stays published, the step that
// follows), the changes of a published profile that wait, named. The reason comes from a closed list, the free message
// only for `other` (RG96). It displays; nothing is decided here.
import type { CreatorProfileResponse } from "@influx/contracts/creator-profile";
import { useLocale, useTranslations } from "next-intl";
import { Notice } from "@/components/member/ui/Notice";
import {
  hasPublicationNotices,
  pendingFieldsOf,
  publicationModeOf,
  refusalViewOf,
} from "./creator-publication-view";

/** The refusal, while it stands: its reason is the urgent thing. */
export function PublicationRefusal({
  profile,
}: {
  profile: Pick<CreatorProfileResponse, "status" | "refusal">;
}) {
  const t = useTranslations("creatorProfile");
  const refusal = refusalViewOf(profile);
  if (refusal === null) {
    return null;
  }
  return (
    <Notice tone="warning" announce={false} className="self-stretch">
      <div className="flex flex-col gap-2 text-sm">
        <p>
          {t(
            refusal.kind === "revision"
              ? "status.revisionRejected"
              : "status.rejected",
            { reason: t(refusal.reasonKey) },
          )}
        </p>
        {refusal.memberMessage === null ? null : <p>{refusal.memberMessage}</p>}
        {refusal.kind === "revision" ? <p>{t("status.revisionKept")}</p> : null}
        <p>{t(`refusal.${refusal.nextStep}`)}</p>
      </div>
    </Notice>
  );
}

/** The changes of a published profile that wait for a decision, the previous version staying shown (CA48). */
export function PendingChangesNotice({
  profile,
}: {
  profile: Pick<CreatorProfileResponse, "status" | "pendingRevisions">;
}) {
  const t = useTranslations("creatorProfile");
  const locale = useLocale();
  if (
    !hasPublicationNotices(profile) ||
    publicationModeOf(profile.status) !== "published"
  ) {
    return null;
  }
  const fields = new Intl.ListFormat(locale, {
    style: "long",
    type: "conjunction",
  }).format(
    pendingFieldsOf(profile.pendingRevisions).map((field) =>
      t(`revisionField.${field}`),
    ),
  );
  return (
    <Notice tone="info" announce={false} className="self-stretch">
      <div className="flex flex-col gap-1 text-sm">
        <p>{t("status.pendingWithPublished")}</p>
        <p>{t("status.pendingFields", { fields })}</p>
      </div>
    </Notice>
  );
}
