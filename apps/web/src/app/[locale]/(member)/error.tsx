"use client";

// The error screen of the member pages (02 §21.2; 18 T13; RUE-B §6): the fixed text of ../error.tsx, never the error's
// message nor its digest, on the layout of the entry (C50, no card, no navigation) inside the KEO container of
// ./layout.tsx: the title, the sentence, « Réessayer » as a secondary button, the way home as an underlined link
// (L2AT-3). Its labels are bundled (this file only): an error screen cannot wait for a message from the server.
import { useParams } from "next/navigation";
import en from "@/locales/en/errors.json";
import fr from "@/locales/fr/errors.json";
import {
  ENTRY_LEAD_CLASSES,
  ENTRY_TITLE_CLASSES,
  ENTRY_TOP_CLASSES,
  TEXT_LINK_CLASSES,
} from "@/components/auth/auth-classes";
import { AuthLayout } from "@/components/member/ui/AuthLayout";
import { Button } from "@/components/member/ui/Button";

export default function MemberError({ reset }: { reset: () => void }) {
  const params = useParams<{ locale?: string }>();
  const locale = params?.locale === "en" ? "en" : "fr";
  const t = locale === "en" ? en : fr;
  return (
    <AuthLayout
      width="form"
      card={false}
      brand={{ label: t.brand, href: `/${locale}` }}
    >
      <div className={ENTRY_TOP_CLASSES}>
        <h1 className={ENTRY_TITLE_CLASSES}>{t.error.title}</h1>
        <p className={ENTRY_LEAD_CLASSES}>{t.error.body}</p>
      </div>
      <Button variant="secondary" className="self-start" onClick={reset}>
        {t.error.retry}
      </Button>
      <a href={`/${locale}`} className={TEXT_LINK_CLASSES}>
        {t.error.home}
      </a>
    </AuthLayout>
  );
}
