"use client";

// The frame of every screen of the journey (docs/mvp/17 §3.1 to §3.6): the layout C50 with the brand, the
// language of the page and the offline notice (RUE-A §5), and the head of a step: its meta line, its h1 that takes
// the focus when the step changes, and the sentence under it.
import { useLocale, useTranslations } from "next-intl";
import {
  useEffect,
  useId,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { AnnouncerProvider } from "@/components/member/ui/Announcer";
import {
  AuthLayout,
  type AuthLayoutProps,
} from "@/components/member/ui/AuthLayout";
import { routing } from "@/i18n/routing";
import { memberPagePath, type MemberPage } from "@/lib/member-paths";
import {
  ENTRY_LEAD_CLASSES,
  ENTRY_META_CLASSES,
  ENTRY_META_GROUP_CLASSES,
  ENTRY_META_SEPARATOR_CLASSES,
  ENTRY_TITLE_CLASSES,
  ENTRY_TOP_CLASSES,
} from "./auth-classes";

/** The journey has three screens (05 RG2): address, code, information. */
const STEP_COUNT = 3;

/** The mark between two groups of the meta line: drawn by the code, never part of a text (E11-Q11). */
const META_SEPARATOR = "·";

function subscribeToNothing(): () => void {
  return () => undefined;
}

/** The query of the page (UTM parameters, 05 RG120), carried over to the other language. */
function useSearch(): string {
  return useSyncExternalStore(
    subscribeToNothing,
    () => window.location.search,
    () => "",
  );
}

/**
 * `languagePage`: the page to offer in the other language, or none (the notices). The link is a plain `<a>` to the
 * page of the other language, which the delegated listener of the member group takes as a client navigation
 * (ClientLinks): the page of the other language takes the journey over from journey-memory.ts, so that nothing
 * typed is lost (D66; 17 §3.5, RG111, RG130). `frame` is the width and the card of the step on screen.
 */
export function AuthScreen({
  languagePage,
  online,
  frame,
  below,
  children,
}: {
  languagePage: MemberPage | null;
  online: boolean;
  frame: Pick<AuthLayoutProps, "width" | "card">;
  /** What sits under the card, outside it. */
  below?: ReactNode;
  children: ReactNode;
}) {
  const t = useTranslations("auth");
  const locale = useLocale();
  const search = useSearch();
  const otherLocales = routing.locales.filter((other) => other !== locale);

  // The one live region of the journey (C29, RUE-A §5, EC-02-1): the countdown of the code and the report recorded.
  return (
    <AnnouncerProvider>
      <AuthLayout
        width={frame.width}
        card={frame.card}
        brand={{ label: t("brand"), href: `/${locale}` }}
        langSwitch={
          languagePage === null
            ? null
            : otherLocales.map((other) => ({
                label: t(`language.${other}`),
                href: `${memberPagePath(languagePage, other)}${search}`,
                lang: other,
              }))
        }
        offline={online ? undefined : t("offline")}
        below={below}
      >
        {children}
      </AuthLayout>
    </AnnouncerProvider>
  );
}

/**
 * The head of a step (E11a §2, `.a-top`): the meta line (« Step 1 of 3 · Brand sign-up », then an action), the
 * `h1` focused when it appears (17 §3.6), the sentence under it. The h1 cites the step alone by `aria-describedby`
 * (RUE-B E11-Q3): the action (« Change ») is never read with the title. No meta line is drawn when it holds nothing
 * (E11-Q11); under 640 px one group a line, from there on one line, the « · » drawn by the code (E11-Q25).
 */
export function StepTitle({
  step,
  context,
  action,
  lead,
  children,
}: {
  step: number | null;
  /** The role of the sign-up, written once here (« Brand sign-up »). */
  context?: string;
  /** What the person can do about the meta (« Change »), after it. */
  action?: ReactNode;
  lead?: ReactNode;
  children: ReactNode;
}) {
  const t = useTranslations("auth");
  const titleRef = useRef<HTMLHeadingElement>(null);
  const stepId = useId();

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  const hasMeta =
    step !== null || context !== undefined || action !== undefined;
  return (
    <div className={ENTRY_TOP_CLASSES}>
      {hasMeta ? (
        <p className={ENTRY_META_CLASSES}>
          {step === null ? null : (
            <span id={stepId} className={ENTRY_META_GROUP_CLASSES}>
              {t("progress", { current: step, total: STEP_COUNT })}
            </span>
          )}
          {context === undefined ? null : (
            <span className={ENTRY_META_GROUP_CLASSES}>
              {step === null ? null : (
                <span
                  aria-hidden="true"
                  className={ENTRY_META_SEPARATOR_CLASSES}
                >
                  {META_SEPARATOR}{" "}
                </span>
              )}
              {context}
            </span>
          )}
          {action}
        </p>
      ) : null}
      <h1
        ref={titleRef}
        tabIndex={-1}
        aria-describedby={step === null ? undefined : stepId}
        className={ENTRY_TITLE_CLASSES}
      >
        {children}
      </h1>
      {lead === undefined ? null : <p className={ENTRY_LEAD_CLASSES}>{lead}</p>}
    </div>
  );
}

/** The mark of a required field, explained by `signup.requiredLegend`; hidden from screen readers,
 * which hear `required` on the control itself. */
export function RequiredMark() {
  const t = useTranslations("auth");
  return <span aria-hidden="true">{t("requiredMark")}</span>;
}
