"use client";

// The parts the verification journeys share (docs/mvp/08 RG1, RG2, RG21 to RG24, RG28, RG60, RG95; jalons/l2e, commits
// 18 and 19): what a refused call means, written, and the name of a network; and, moved out of OwnershipScreen.tsx by
// jalons/ruh, line 12, for the page of a network on step 3: what the badge of the account states and does not state,
// what INFLUXX never asks, where to paste the code and the code itself. They draw; what a refusal is lies in
// verification-view.ts.
import type { OwnCode } from "@influx/contracts/verification";
import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";
import { CheckLists } from "@/components/member/ui/CheckLists";
import { CodeBox } from "@/components/member/ui/CodeBox";
import { Notice } from "@/components/member/ui/Notice";
import { MEMBER_FIELD_HELP_CLASSES } from "@/components/member/ui/field-classes";
import { ErrorNotice } from "@/components/ui/ErrorNotice";
import {
  formatDelay,
  formatVerificationDate,
  type Failure,
} from "./verification-view";

const SENTENCE_CLASSES = "text-sm text-text-primary";
const BLOCK_CLASSES = "flex flex-col gap-3";

/** What a refused call means, written; the delay left is the API's `Retry-After`, said in words (RG60). */
export function FailureNotice({
  failure,
  since,
}: {
  failure: Failure;
  /** The date the open request was sent, for « une demande est déjà en cours depuis le {date} » (RG14). */
  since: string | null;
}) {
  const t = useTranslations("verification");
  const locale = useLocale();
  let message: string;
  // After the cap the creator is told where to go: no date is promised, the team can be reached (L2EU-5).
  let next: string | null = null;
  switch (failure.key) {
    case "retryLater":
      if (failure.retryAfterSeconds === null) {
        message = t("failure.cap");
        next = t("refusal.next.contact");
      } else {
        message = t("failure.retryLater", {
          delay: formatDelay(failure.retryAfterSeconds, locale),
        });
      }
      break;
    case "expired":
      message = t("verif.request.expired");
      break;
    case "duplicate":
      message =
        since === null
          ? t("failure.notDraft")
          : t("verif.request.duplicate", { date: since });
      break;
    default:
      message = t(`failure.${failure.key}`);
  }
  return (
    <ErrorNotice>
      <span data-failure={failure.key}>{message}</span>
      {next === null ? null : <p data-failure-next="">{next}</p>}
    </ErrorNotice>
  );
}

/** The name of a network in the language of the page (the reference list's), its code when the list has none. */
export function useNetworkName(networkCode: string): string {
  const tBrand = useTranslations("brandProfile");
  const key = `reference.network.${networkCode}`;
  return tBrand.has(key as Parameters<typeof tBrand>[0])
    ? tBrand(key as Parameters<typeof tBrand>[0])
    : networkCode;
}

/** What the badge states and does not state, the four and all the negations, open (RG1, RG2; E14-Q3). */
export function OwnershipAffirmation({
  heading: Heading = "h2",
}: {
  /** Its hidden title, at the level of the page it sits in (`h5` in the zone of a network page, RUH-12). */
  heading?: "h2" | "h5";
}) {
  const t = useTranslations("verification");
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className={BLOCK_CLASSES}>
      <Heading id={headingId} className="sr-only">
        {t("ownership.affirm.title")}
      </Heading>
      <p className={SENTENCE_CLASSES}>{t("ownership.affirm.intro")}</p>
      <CheckLists
        columns={[
          {
            title: t("ownership.affirm.yesTitle"),
            tone: "yes",
            items: [
              t("ownership.affirm.items.fact"),
              t("ownership.affirm.items.evidence"),
              t("ownership.affirm.items.agent"),
              t("ownership.affirm.items.date"),
            ],
          },
          {
            title: t("ownership.affirm.not.title"),
            tone: "no",
            items: [
              t("ownership.affirm.not.authenticity"),
              t("ownership.affirm.not.stability"),
              t("ownership.affirm.not.performance"),
              t("ownership.affirm.not.quality"),
              t("ownership.affirm.not.commitments"),
            ],
          },
        ]}
      />
    </section>
  );
}

/** What INFLUXX never asks (RG28), always in view where a code is spoken of (E14.2-CA05). */
export function NeverAsk() {
  const t = useTranslations("verification");
  return (
    <Notice tone="info" announce={false}>
      {t("verif.ownership.neverAsk")}
    </Notice>
  );
}

/** Where to paste the code on this network, in the words of the network, `other` failing that (E14-Q6). */
export function useWhereToPaste(networkCode: string): string {
  const t = useTranslations("verification");
  const key = `ownership.code.where.${networkCode}`;
  return t.has(key as Parameters<typeof t>[0])
    ? t(key as Parameters<typeof t>[0])
    : t("ownership.code.where.other");
}

/** The code with « Copier » and until when it is valid (RG21 to RG24); a new code is a new box. */
export function OwnershipCode({ code }: { code: OwnCode }) {
  const t = useTranslations("verification");
  const locale = useLocale();
  return (
    <>
      <CodeBox
        key={code.code}
        variant="code"
        value={code.code}
        copyLabel={t("ownership.code.copy")}
        copiedLabel={t("ownership.code.copied")}
        failedLabel={t("ownership.code.copyFailed")}
        data-ownership-code=""
      />
      <p className={MEMBER_FIELD_HELP_CLASSES} data-code-validity="">
        {t("verif.ownership.codeExpiry", {
          date: formatVerificationDate(code.expiresAt, locale),
        })}
      </p>
    </>
  );
}
