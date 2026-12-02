"use client";

// The terms panel of screen 3 (docs/mvp/17 §3.4, "Lire les CGU"; 05 RG25, RG27, RG111): the dialog of the spaces (C27,
// RUE-A §4, RUE-B §6), inside the journey, so that nothing typed is lost: `Échap`, the backdrop and both « Close »
// buttons (one at the head, U54, one at the foot) close it without touching a box or an answer, and the focus goes back
// to the link that opened it. It shows EXACTLY the version whose `id` the acceptance sends (RG24), in the language
// actually served (RG25).
import type { CurrentTermsResponse } from "@influx/contracts/terms";
import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { LegalMarkdown } from "@/components/legal/LegalMarkdown";
import { Button } from "@/components/member/ui/Button";
import { Dialog } from "@/components/member/ui/Dialog";
import { Notice } from "@/components/member/ui/Notice";
import { parseLegalMarkdown } from "@/lib/legal-markdown";
import { HELP_CLASSES } from "./auth-classes";

export function TermsDialog({
  terms,
  open,
  onClose,
}: {
  terms: CurrentTermsResponse;
  open: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("auth.signup.terms");
  const blocks = useMemo(() => parseLegalMarkdown(terms.content), [terms]);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={t("title")}
      size="wide"
      actions={
        <Button variant="secondary" onClick={onClose}>
          {t("close")}
        </Button>
      }
    >
      <Button variant="text" size="sm" className="self-end" onClick={onClose}>
        {t("close")}
      </Button>
      <p className={HELP_CLASSES}>
        {t("version", { label: terms.versionLabel })}
      </p>
      {terms.isFallback ? (
        <Notice tone="info" announce={false}>
          {t("fallback")}
        </Notice>
      ) : null}
      <article lang={terms.locale}>
        <LegalMarkdown blocks={blocks} variant="keo" />
      </article>
    </Dialog>
  );
}
