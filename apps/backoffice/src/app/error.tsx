"use client";

// The error screen of the backoffice (18 T13; J9 commit 7): a fixed text, never the error's
// message nor its digest. The state message of the charter (RUJ-B §8), its texts unchanged.
import {
  SCREEN_CLASSES,
  SECONDARY_BUTTON_CLASSES,
  TEXT_BUTTON_CLASSES,
} from "@/components/auth-classes";
import { AuthState } from "@/components/AuthHeader";
import { TriangleAlertIcon } from "@/components/ui/icons";
import { messages } from "@/messages/fr";

export default function BackofficeError({ reset }: { reset: () => void }) {
  const t = messages.errorPages;
  return (
    <main id="main" className={SCREEN_CLASSES}>
      <AuthState
        icon={TriangleAlertIcon}
        title={t.errorTitle}
        body={t.errorBody}
      >
        <button
          type="button"
          className={SECONDARY_BUTTON_CLASSES}
          onClick={reset}
        >
          {t.retry}
        </button>
        <a href="/accueil" className={TEXT_BUTTON_CLASSES}>
          {t.home}
        </a>
      </AuthState>
    </main>
  );
}
