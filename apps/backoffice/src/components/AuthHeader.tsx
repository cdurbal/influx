import type { ComponentType, ReactNode, Ref } from "react";
import { messages } from "@/messages/fr";
import { AUTH_HEAD_CLASSES, BRAND_CLASSES, HELP_CLASSES } from "./auth-classes";
import { BrandLogo } from "./BrandLogo";
import {
  EMPTY_STATE_BODY_CLASSES,
  EMPTY_STATE_ICON_CLASSES,
  emptyStateClasses,
} from "./ui/empty-state-classes";
import { SECTION_PAGE_TITLE_CLASSES } from "./ui/page-header-classes";

type AuthHeaderProps = {
  /** The one `h1` of the page; focused on arrival and at each step (17b §3.14). */
  title: ReactNode;
  titleRef?: Ref<HTMLHeadingElement>;
  /** "Step 2 of 3", above the title. */
  step?: ReactNode;
};

/**
 * The head of a standalone page (20 §11.8): INFLUXX, the single `h1` at the 20 px of the charter's
 * standalone pages (RUJ-B §8, RU-17). No navigation.
 */
export function AuthHeader({ title, titleRef, step }: AuthHeaderProps) {
  return (
    <header className={AUTH_HEAD_CLASSES}>
      <p className={BRAND_CLASSES}>
        <BrandLogo
          label={messages.brand}
          priority
          className="h-6 w-auto object-contain"
        />
      </p>
      {step === undefined ? null : <p className={HELP_CLASSES}>{step}</p>}
      <h1 ref={titleRef} tabIndex={-1} className={SECTION_PAGE_TITLE_CLASSES}>
        {title}
      </h1>
    </header>
  );
}

type AuthStateProps = {
  /** A decorative icon of `ui/icons.ts`. */
  icon: ComponentType<{ className?: string; "aria-hidden"?: "true" }>;
  /** The one `h1` of the page. */
  title: ReactNode;
  body: ReactNode;
  /** The ways out of the page. */
  children: ReactNode;
};

/**
 * A standalone page that has nothing to show (a 404, an error): INFLUXX, then the shape of the state
 * message of the charter (C08: icon, title, sentence, actions), whose title is the page's `h1`, which
 * C08's paragraph cannot be (RUJ-B §8).
 */
export function AuthState({
  icon: Icon,
  title,
  body,
  children,
}: AuthStateProps) {
  return (
    <>
      <header className={AUTH_HEAD_CLASSES}>
        <p className={BRAND_CLASSES}>
          <BrandLogo
            label={messages.brand}
            priority
            className="h-6 w-auto object-contain"
          />
        </p>
      </header>
      <div className={emptyStateClasses("error")}>
        <Icon aria-hidden="true" className={EMPTY_STATE_ICON_CLASSES} />
        <h1 tabIndex={-1} className={SECTION_PAGE_TITLE_CLASSES}>
          {title}
        </h1>
        <p className={EMPTY_STATE_BODY_CLASSES}>{body}</p>
        <div className="flex flex-wrap items-center gap-3">{children}</div>
      </div>
    </>
  );
}
