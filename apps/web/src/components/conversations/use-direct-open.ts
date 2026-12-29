"use client";

// The memory of « Écrire à INFLUXX » (docs/mvp/12 RG148 to RG150; l4j/modele.md §8, EC-L4J-A-3), outside the components
// (CLAUDE.md §5): the subject being typed, the problem it shows once asked, the opening in flight and the refusal of the
// API. Only the base says whether an exchange is born or the one not closed is returned: either way the screen goes to it.
// The subject is kept in this memory alone: not in the address, not in a storage, not in a log.
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useState } from "react";
import { useAnnouncer } from "@/components/member/ui/Announcer";
import { useMember } from "@/components/member/member-context";
import { useRouter } from "@/i18n/navigation";
import type { AppLocale } from "@/i18n/routing";
import { memberPageHref } from "@/lib/member-paths";
import { openDirectExchange } from "./conversations-api";
import {
  openRefusalOf,
  openRefusalText,
  subjectProblemOf,
  subjectProblemText,
} from "./direct-view";
import type { Say } from "./thread-view";

export type DirectOpen = {
  open: boolean;
  subject: string;
  /** The sentence that names the constraint or the refusal, null while there is none. */
  error: string | null;
  busy: boolean;
  /** The exchange not closed that the API returned instead of a new one; the dialog then offers it, never leaves by itself. */
  existingId: string | null;
  show: () => void;
  close: () => void;
  edit: (subject: string) => void;
  submit: () => void;
  /** Goes to the exchange already open (J1): only then is the subject typed let go. */
  openExisting: () => void;
};

export function useDirectOpen(): DirectOpen {
  const t = useTranslations("conversations.thread");
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const announce = useAnnouncer();
  const { signedOut } = useMember();
  const [open, setOpen] = useState(false);
  const [subject, setSubject] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [existingId, setExistingId] = useState<string | null>(null);
  const say: Say = useCallback(
    (key, values) => t(key as Parameters<typeof t>[0], values),
    [t],
  );

  const submit = useCallback(() => {
    if (busy) {
      return;
    }
    const problem = subjectProblemOf(subject);
    if (problem !== null) {
      setError(subjectProblemText(problem, say));
      return;
    }
    setBusy(true);
    setError(null);
    void openDirectExchange(subject).then((result) => {
      setBusy(false);
      if (result.kind === "unauthenticated") {
        signedOut(null);
      } else if (result.kind === "ok") {
        if (!result.data.created) {
          // The member typed a subject for a new exchange: say, in the dialog, why it opens another one (J1).
          announce(say("direct.existing"));
          setExistingId(result.data.conversationId);
          return;
        }
        setOpen(false);
        setSubject("");
        router.push(
          memberPageHref(
            "introductionConversationPrivate",
            locale,
            result.data.conversationId,
          ),
        );
      } else {
        setError(openRefusalText(openRefusalOf(result), say));
      }
    });
  }, [busy, subject, say, announce, signedOut, router, locale]);

  const openExisting = useCallback(() => {
    if (existingId === null) {
      return;
    }
    setOpen(false);
    setExistingId(null);
    setSubject("");
    router.push(
      memberPageHref("introductionConversationPrivate", locale, existingId),
    );
  }, [existingId, router, locale]);

  return {
    open,
    subject,
    error,
    busy,
    existingId,
    show: () => setOpen(true),
    close: () => {
      if (!busy) {
        setOpen(false);
        setError(null);
        setExistingId(null);
      }
    },
    edit: (next) => {
      setSubject(next);
      setError(null);
    },
    submit,
    openExisting,
  };
}
