// The one main navigation of the member spaces (docs/mvp/17 §2.2, §2.3; 02 §21.5 point 3; D74,
// sn-fiche "Poste de travail"), drawn from what member-nav.ts decides: a bar at the bottom below
// lg, the list of the side column from lg, restyled by CSS alone. The sub-entries of the active
// rubric are a list nested in its item, right after its link (keyboard order), shown from lg only.
// One `aria-current` per page: the entry on its own page (page-menu included), else the sub-entry, else
// the step of a wizard the screen shows (D97 (2): a third level under « Mon profil », whose sub-entry is then an
// ancestor; RUG-A §3: under the entry « Campagnes », a rubric of a single page, which is then the ancestor).
// Pure: labels, addresses and the link component come as props, so that a test renders it without
// the router (tests/member-nav-ui.test.ts).
import type { ComponentType, ReactNode } from "react";
import {
  CircleCheckIcon,
  CircleDashedIcon,
  CircleDotIcon,
  FileCheckIcon,
  HandshakeIcon,
  HomeIcon,
  ListChecksIcon,
  MegaphoneIcon,
  TriangleAlertIcon,
  UserRoundIcon,
  UsersIcon,
} from "@/components/ui/icons";
import type { ActivePlace, NavEntry, WizardStepState } from "@/lib/member-nav";
import type { MemberPage } from "@/lib/member-paths";
import {
  NAV_CELL_CLASSES,
  NAV_CLASSES,
  NAV_ICON_CLASSES,
  NAV_LIST_CLASSES,
  STEP_NAV_LIST_CLASSES,
  STEP_NAV_TEXT_CLASSES,
  SUB_NAV_LIST_CLASSES,
  navLinkClasses,
  stepNavLinkClasses,
  stepNavShapeClasses,
  stepNavWordClasses,
  subNavLinkClasses,
  type NavLinkState,
  type StepNavTone,
} from "./shell-classes";

const ENTRY_ICONS: Partial<Record<NavEntry, typeof HomeIcon>> = {
  home: HomeIcon,
  campaigns: MegaphoneIcon,
  creators: UsersIcon,
  applications: FileCheckIcon,
  relations: HandshakeIcon,
  account: UserRoundIcon,
};

export type MemberNavSubEntry = {
  page: MemberPage;
  href: string;
  label: string;
};

export type MemberNavEntry = {
  entry: NavEntry;
  /** The page the entry opens: the steps a screen publishes for it hang below it when it has no sub-entry. */
  page?: MemberPage;
  href: string;
  label: string;
  /** The pages of the rubric (subEntriesOf), empty for a rubric of a single page. */
  subEntries: readonly MemberNavSubEntry[];
};

/** The shape of each state of a step (D97 (2)): check, triangle, dotted circle, dashed circle; the review, a list. */
const STEP_SHAPES: Record<StepNavTone, typeof HomeIcon> = {
  done: CircleCheckIcon,
  gap: TriangleAlertIcon,
  current: CircleDotIcon,
  todo: CircleDashedIcon,
  review: ListChecksIcon,
};

/**
 * A link of the third level, written by the screen: a step (its number, its label and the word of its state) or the
 * entry of the review (its label alone). `current`: the screen shows it, it alone carries `aria-current="page"`.
 */
export type MemberNavStep =
  | {
      kind: "step";
      href: string;
      number: number;
      label: string;
      state: WizardStepState;
      word: string;
    }
  | { kind: "review"; href: string; label: string; current: boolean };

/**
 * The steps of a wizard under the sub-entry of `page` (a profile), or under the entry of `page` when its rubric has a
 * single page (a campaign under « Campagnes », RUG-A §3), in a list named `label` (« Étapes »).
 */
export type MemberNavSteps = {
  page: MemberPage;
  label: string;
  links: readonly MemberNavStep[];
};

/** Between the number of a step and its label, as the mockup writes it: « 3 · Réseaux et chiffres ». */
const NUMBER_SEPARATOR = " · ";

/** Before the word of a step, read but not seen: « 3 · Réseaux et chiffres, En cours ». */
const WORD_SEPARATOR = ", ";

function isCurrentStep(link: MemberNavStep): boolean {
  return link.kind === "step" ? link.state === "current" : link.current;
}

/**
 * The steps, as plain links: a step is the same page with another query, which the shell's listener writes in the
 * history by `pushState` (`useSamePageLinks`), as the segments of C41. The accessible name is the visible text, the
 * comma before the word read but not seen (2.5.3).
 */
function StepList({ steps }: { steps: MemberNavSteps }) {
  return (
    <ul
      aria-label={steps.label}
      data-member-steps=""
      className={STEP_NAV_LIST_CLASSES}
    >
      {steps.links.map((link) => {
        const isCurrent = isCurrentStep(link);
        const tone: StepNavTone = link.kind === "step" ? link.state : "review";
        const Shape = STEP_SHAPES[tone];
        return (
          <li key={link.kind === "step" ? `step-${link.number}` : "review"}>
            <a
              href={link.href}
              aria-current={isCurrent ? "page" : undefined}
              data-step-state={link.kind === "step" ? link.state : undefined}
              data-step-review={link.kind === "review" ? "" : undefined}
              className={stepNavLinkClasses(isCurrent)}
            >
              <Shape aria-hidden="true" className={stepNavShapeClasses(tone)} />
              {link.kind === "step" ? (
                <span className={STEP_NAV_TEXT_CLASSES}>
                  <span>
                    {link.number}
                    {NUMBER_SEPARATOR}
                    {link.label}
                  </span>
                  <span className={stepNavWordClasses(tone)}>
                    <span className="sr-only">{WORD_SEPARATOR}</span>
                    {link.word}
                  </span>
                </span>
              ) : (
                <span className={STEP_NAV_TEXT_CLASSES}>{link.label}</span>
              )}
            </a>
          </li>
        );
      })}
    </ul>
  );
}

export type MemberNavLinkProps = {
  href: string;
  className: string;
  "aria-current"?: "page";
  children: ReactNode;
};

/** The state of an entry's link for the place of the current page. */
function entryState(entry: NavEntry, place: ActivePlace | null): NavLinkState {
  if (place?.entry !== entry) {
    return "idle";
  }
  return place.sub === null ? "current" : "ancestor";
}

export function MemberNav({
  label,
  entries,
  place,
  steps = null,
  LinkComponent,
}: {
  label: string;
  entries: readonly MemberNavEntry[];
  place: ActivePlace | null;
  /** The steps the profile screen publishes (D97 (2)); drawn on the page of their sub-entry only. */
  steps?: MemberNavSteps | null;
  LinkComponent: ComponentType<MemberNavLinkProps>;
}) {
  return (
    <nav aria-label={label} data-member-nav="" className={NAV_CLASSES}>
      <ul className={NAV_LIST_CLASSES}>
        {entries.map((item) => {
          const placed = entryState(item.entry, place);
          // The steps of a rubric of a single page hang below its entry, on its page alone (RUG-A §3).
          const entrySteps =
            placed !== "idle" &&
            item.subEntries.length === 0 &&
            steps !== null &&
            item.page !== undefined &&
            steps.page === item.page
              ? steps
              : null;
          // A step shown makes the entry an ancestor: one aria-current per page.
          const state: NavLinkState =
            entrySteps !== null && entrySteps.links.some(isCurrentStep)
              ? "ancestor"
              : placed;
          const Icon = ENTRY_ICONS[item.entry];
          return (
            <li key={item.entry} className={NAV_CELL_CLASSES}>
              <LinkComponent
                href={item.href}
                aria-current={state === "current" ? "page" : undefined}
                className={navLinkClasses(state)}
              >
                {Icon === undefined ? null : (
                  <Icon aria-hidden="true" className={NAV_ICON_CLASSES} />
                )}
                {item.label}
              </LinkComponent>
              {entrySteps === null ? null : (
                <div className={SUB_NAV_LIST_CLASSES}>
                  <StepList steps={entrySteps} />
                </div>
              )}
              {state === "idle" || item.subEntries.length === 0 ? null : (
                <ul className={SUB_NAV_LIST_CLASSES}>
                  {item.subEntries.map((sub) => {
                    const isPlace = sub.page === place?.sub;
                    const held =
                      isPlace && steps !== null && steps.page === sub.page
                        ? steps
                        : null;
                    // A step shown makes its sub-entry an ancestor: one aria-current per page.
                    const isAncestor =
                      held !== null && held.links.some(isCurrentStep);
                    const isCurrent = isPlace && !isAncestor;
                    return (
                      <li key={sub.page}>
                        <LinkComponent
                          href={sub.href}
                          aria-current={isCurrent ? "page" : undefined}
                          className={subNavLinkClasses(isCurrent, isAncestor)}
                        >
                          {sub.label}
                        </LinkComponent>
                        {held === null ? null : <StepList steps={held} />}
                      </li>
                    );
                  })}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
