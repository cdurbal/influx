// The band of the views of a phone and its two pieces (D58, RUCS-4; docs/mvp/17b §1.7; jalons/l4k/vues-telephone.md §1):
// the reduced band (the environment and the product, who is signed in and as what, the sending mode outside production),
// the links of the views of a phone, and the same band at the head of a sheet, since the one of the page scrolls away.
// It only draws what the session says; a screen rule, never a security measure (P13).
import type { BackofficeMeResponse } from "@influx/contracts/backoffice-auth";
import Link from "next/link";
import { messages } from "@/messages/fr";
import { PHONE_VIEWS, type PhoneViewKey } from "./bo-nav";
import { PHONE_NAV_CLASSES, phoneLinkClasses } from "./phone-classes";
import {
  ENV_NAME_CLASSES,
  SMALL_IDENTITY_CLASSES,
  SMALL_MODE_CLASSES,
  smallEnvBarClasses,
} from "./shell-classes";

/** Who is signed in, as the band writes it: the first name of the session, its address when the account has none. */
export function signedInName(me: BackofficeMeResponse): string {
  return me.displayName ?? me.email;
}

/**
 * The band of the window too small (E19.1; RUCS-4): the environment and the product, who is signed in at their right,
 * then the sending mode outside production, on a line of its own.
 */
export function SmallEnvironmentBar({ me }: { me: BackofficeMeResponse }) {
  const { environment } = me;
  return (
    <div className={smallEnvBarClasses(environment.name === "production")}>
      <p>
        <span className={ENV_NAME_CLASSES}>
          {messages.shell.environment[environment.name]}
        </span>
        {messages.shell.afterEnvironment(
          `${messages.shell.name} ${messages.shell.product}`,
        )}
      </p>
      <p className={SMALL_IDENTITY_CLASSES}>
        {messages.shell.identity(signedInName(me), me.role)}
      </p>
      {environment.name === "production" ? null : (
        <p className={SMALL_MODE_CLASSES}>
          {messages.environmentBanner(environment.name, environment.brevoMode)}
        </p>
      )}
    </div>
  );
}

/** The links of the views a phone shows (44 px each), the current one told by `aria-current`; none without a view. */
export function PhoneViewLinks({
  current,
  className,
}: {
  current: PhoneViewKey | null;
  /** Replaces the classes of the row: the screen « poste de travail » draws them as a column. */
  className?: string;
}) {
  return (
    <nav
      aria-label={messages.phone.navLabel}
      className={className ?? PHONE_NAV_CLASSES}
    >
      {PHONE_VIEWS.map(({ key, href }) => (
        <Link
          key={key}
          href={href}
          prefetch={false}
          aria-current={current === key ? "page" : undefined}
          className={phoneLinkClasses(current === key)}
        >
          {messages.phone.views[key]}
        </Link>
      ))}
    </nav>
  );
}
