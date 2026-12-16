// The 404 of the backoffice (18 T13; J9 commit 7): token classes only, under the root layout and
// its CSP, never Next.js's own page. Nothing of the request is shown. The state message of the
// charter (RUJ-B §8), its texts unchanged.
import Link from "next/link";
import {
  SCREEN_CLASSES,
  SECONDARY_BUTTON_CLASSES,
} from "@/components/auth-classes";
import { AuthState } from "@/components/AuthHeader";
import { SearchIcon } from "@/components/ui/icons";
import { messages } from "@/messages/fr";

export default function NotFound() {
  const t = messages.errorPages;
  return (
    <main id="main" className={SCREEN_CLASSES}>
      <AuthState
        icon={SearchIcon}
        title={t.notFoundTitle}
        body={t.notFoundBody}
      >
        <Link href="/accueil" className={SECONDARY_BUTTON_CLASSES}>
          {t.home}
        </Link>
      </AuthState>
    </main>
  );
}
