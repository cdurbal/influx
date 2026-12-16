"use client";

// The last error screen (18 T13; J9 commit 7): an error of the root layout itself. It replaces
// that layout, so it brings its own document and styles; a fixed text, never the error's message
// nor its digest. The state message of the charter (RUJ-B §8), its texts unchanged.
import { SCREEN_CLASSES, TEXT_BUTTON_CLASSES } from "@/components/auth-classes";
import { AuthState } from "@/components/AuthHeader";
import { TriangleAlertIcon } from "@/components/ui/icons";
import { messages } from "@/messages/fr";
import "./globals.css";

export default function GlobalError() {
  const t = messages.errorPages;
  return (
    <html lang="fr">
      <body>
        <main id="main" className={SCREEN_CLASSES}>
          <AuthState
            icon={TriangleAlertIcon}
            title={t.errorTitle}
            body={t.errorBody}
          >
            <a href="/accueil" className={TEXT_BUTTON_CLASSES}>
              {t.home}
            </a>
          </AuthState>
        </main>
      </body>
    </html>
  );
}
