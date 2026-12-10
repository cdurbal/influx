"use client";

// The line under the card of the entry (E11.1, E11.2, E11.3): « Already registered? Sign in » under the doors and the
// sign-up address, « No account yet? Join INFLUXX » under the sign-in address. A plain link to the other page, taken
// by the router (ClientLinks), static: the same before any typing and whatever the address (RUE-S §5, E11-Q2), never
// the address in the link (no `?email=`).
import { useLocale, useTranslations } from "next-intl";
import { memberPagePath } from "@/lib/member-paths";
import { ALTERNATIVE_CLASSES, SENTENCE_LINK_CLASSES } from "./auth-classes";

export function AlternativeLine({
  kind,
}: {
  kind: "haveAccount" | "noAccount";
}) {
  const t = useTranslations("auth");
  const locale = useLocale();
  return (
    <p className={ALTERNATIVE_CLASSES}>
      {kind === "haveAccount" ? (
        <>
          {t("door.haveAccount")}{" "}
          <a
            href={memberPagePath("signIn", locale)}
            className={SENTENCE_LINK_CLASSES}
          >
            {t("door.signIn")}
          </a>
        </>
      ) : (
        <>
          {t("signIn.noAccount")}{" "}
          <a
            href={memberPagePath("signupDoors", locale)}
            className={SENTENCE_LINK_CLASSES}
          >
            {t("signIn.join")}
          </a>
        </>
      )}
    </p>
  );
}
