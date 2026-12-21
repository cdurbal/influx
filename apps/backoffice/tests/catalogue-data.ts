// The data of the catalogue guards of apps/backoffice/src/components/ui (RUC, D88;
// docs/mvp/archives/jalons/ruc/modele-archi.md §9, G-2): what the guards of tests/guards.test.ts decide nothing
// about. Each line of RUC edits it in its own commit: it adds the modules it creates and removes the
// entry of an `uncalled` module that a screen now imports.

import type { TransitionalCopyRule } from "@influx/test-kit/guards";

/** The folder of the twins and of the pure components of the backoffice. */
export const CATALOGUE_DIRECTORY = "src/components/ui";

/** Every `.tsx` module of the folder, and none other. */
export const CATALOGUE_MODULES: readonly string[] = [
  "ActionLink.tsx",
  "Announcer.tsx",
  "BatchBar.tsx",
  "BrandHero.tsx",
  "Button.tsx",
  "CardActions.tsx",
  "ChipList.tsx",
  "ChoiceGroup.tsx",
  "CounterBadge.tsx",
  "DateField.tsx",
  "DecisionLayout.tsx",
  "DenseTable.tsx",
  "Dialog.tsx",
  "Disclosure.tsx",
  "EmptyState.tsx",
  "Field.tsx",
  "FieldMessage.tsx",
  "FilterBar.tsx",
  "FiltersDialog.tsx",
  "IdentifiedView.tsx",
  "InnerPanel.tsx",
  "InternalZone.tsx",
  "KeyFigures.tsx",
  "LayerBadge.tsx",
  "LogoPlate.tsx",
  "MediaGallery.tsx",
  "Notice.tsx",
  "OtpField.tsx",
  "PageFrame.tsx",
  "PageHeader.tsx",
  "Pager.tsx",
  "PhotoCard.tsx",
  "PreviewFrame.tsx",
  "PropertyList.tsx",
  "ReadingLayout.tsx",
  "ReasonList.tsx",
  "RecordLayout.tsx",
  "ReviewChecks.tsx",
  "RoleBadge.tsx",
  "RowList.tsx",
  "Section.tsx",
  "SegmentedControl.tsx",
  "Skeleton.tsx",
  "SmallScreenGuard.tsx",
  "StatusBadge.tsx",
  "StickyAside.tsx",
  "TagPicker.tsx",
  "Timeline.tsx",
];

/** The modules a screen imports (E1 to E7 of archives/jalons/ruc/modele-archi.md §5). */
const CALLED_MODULES: readonly string[] = [
  "ActionLink",
  "Announcer",
  "BatchBar",
  "BrandHero",
  "Button",
  "ChipList",
  "ChoiceGroup",
  "DateField",
  "DecisionLayout",
  "DenseTable",
  "Dialog",
  "Disclosure",
  "EmptyState",
  "Field",
  "FieldMessage",
  "FilterBar",
  "FiltersDialog",
  "IdentifiedView",
  "InnerPanel",
  "KeyFigures",
  "LayerBadge",
  "LogoPlate",
  "Notice",
  "PageFrame",
  "PageHeader",
  "Pager",
  "PhotoCard",
  "PreviewFrame",
  "PropertyList",
  "RecordLayout",
  "ReviewChecks",
  "RoleBadge",
  "RowList",
  "Section",
  "SegmentedControl",
  "Skeleton",
  "SmallScreenGuard",
  "StatusBadge",
  "Timeline",
];

/** The modules no screen imports yet: the folder and the state board alone import them. */
export const UNCALLED_MODULES: readonly string[] = CATALOGUE_MODULES.map(
  (module) => module.replace(/\.tsx$/, ""),
).filter((module) => !CALLED_MODULES.includes(module));

/** The `*.board.*` files of the backoffice, and none other. */
export const STATE_BOARD_FILES: readonly string[] = [
  "src/app/state-board/board-section.board.tsx",
  "src/app/state-board/decision.board.tsx",
  "src/app/state-board/decision/page.board.tsx",
  "src/app/state-board/forms.board.tsx",
  "src/app/state-board/forms/page.board.tsx",
  "src/app/state-board/identified.board.tsx",
  "src/app/state-board/identified/page.board.tsx",
  "src/app/state-board/layout.board.tsx",
  "src/app/state-board/page.board.tsx",
  "src/app/state-board/primitives.board.tsx",
  "src/app/state-board/primitives/page.board.tsx",
  "src/app/state-board/record.board.tsx",
  "src/app/state-board/record/page.board.tsx",
  "src/app/state-board/table.board.tsx",
  "src/app/state-board/table/page.board.tsx",
];

const SCREEN = (name: string): string => `src/components/${name}`;

/** The one frame of decision, since RUJ-X1 drawn for the nine queues (jalons/ruj/modele-archi.md §7). */
const DECISION_SCREENS = ["ClaimedEntryFrame.tsx"].map(SCREEN);

/**
 * The copies of screen in reprieve of the backoffice (RUJ): the decision frames, until the commit that migrates each
 * removes its entry (RUJ-05 removed the chaining of entries and the lists of keys a screen drew itself).
 * RUK (jalons/ruk/modele-archi.md §6): the screens still on the classes of the v0 backoffice (K1 to K3), each file
 * left its list with the line that migrated it (01 to 10); those still listed stay after RUK, named there. The
 * provisional view of the failures (K4) left with RUK-06: tests/accounts-view.test.ts holds its absence (RUK-T6).
 */
export const TRANSITIONAL_COPIES: readonly TransitionalCopyRule[] = [
  {
    name: "a decision frame (<DecisionLayout>)",
    pattern: /<DecisionLayout\b/,
    files: [...DECISION_SCREENS, "src/app/state-board/decision.board.tsx"],
  },
  {
    name: "the section classes of bo-classes (K1)",
    pattern:
      /import\s*\{[^}]*\bSECTION_CLASSES\b[^}]*\}\s*from\s*"\.\/bo-classes"/,
    files: ["ReviewBanners.tsx"].map(SCREEN),
  },
  {
    name: "the title classes of auth-classes (K2)",
    pattern:
      /import\s*\{[^}]*\bTITLE_CLASSES\b[^}]*\}\s*from\s*"\.\/auth-classes"/,
    files: ["ClaimedEntryFrame.tsx"].map(SCREEN),
  },
  {
    name: "the table classes of bo-classes (K3)",
    pattern:
      /import\s*\{[^}]*\bTABLE_CLASSES\b[^}]*\}\s*from\s*"\.\/bo-classes"/,
    files: [
      "PortfolioReviewBlocks.tsx",
      "VerificationDossierBlocks.tsx",
      "VerificationRecordBlock.tsx",
    ].map(SCREEN),
  },
];

/**
 * RUL-01 (docs/mvp/jalons/rul/01.md; 22-refonte-ux-ui/02b §4, G-RU): the left-hand names of the table of the doubles
 * and the one place each may stay, read as the copies in reprieve are (`findTransitionalCopies`). Row by row:
 * - `SECTION_CLASSES` is the card of a form of a gesture (12 px between its lines, no variant of C03 or C04 draws it):
 *   `ReviewBanners.tsx` (the release of a claim, K1) and the frame of the state board keep it;
 * - `QueueTemplate` and `QueueFilterBar` stay, each once: the template is the page of queues 2 to 15 and is made of C58
 *   (`DenseTable`), C32 (`Pager`), C08 and C02; the filter bar is the one of C30's pills over a native list, whose
 *   state is the address's; `QueueSummary` is a type of the view model, never a component;
 * - the classes of a description list (`DL`, `DT`, `DD`) are gone: C07 `PropertyList` draws the lists of the
 *   review blocks; the five screens that still draw a `<dl>` of their own keep it, named here;
 * - the confirmation of identity of `ActionFeedback` stays an inline panel (C05), the dialog C27 being the screens of E21.
 */
export const DUPLICATE_NAMES: readonly TransitionalCopyRule[] = [
  {
    name: "SECTION_CLASSES outside the frame of a gesture",
    pattern: /\bSECTION_CLASSES\b/,
    files: [
      "src/components/bo-classes.ts",
      "src/components/ReviewBanners.tsx",
      "src/app/state-board/board-section.board.tsx",
    ],
  },
  {
    name: "a queue template",
    pattern: /\bfunction QueueTemplate\b/,
    files: ["QueueTemplate.tsx"].map(SCREEN),
  },
  {
    name: "a filter bar of a queue",
    pattern: /\bfunction QueueFilterBar\b/,
    files: ["QueueFilterBar.tsx"].map(SCREEN),
  },
  {
    name: "a summary of a queue drawn as a component",
    pattern: /\bfunction QueueSummary\b/,
    files: [],
  },
  {
    name: "the classes of a description list",
    pattern: /\b(?:DL|DT|DD)_CLASSES\b/,
    files: [],
  },
  {
    name: "a description list drawn by hand (C07)",
    pattern: /<dl\b/,
    files: [
      "AccountBrandBlocks.tsx",
      "AccountCreatorBlocks.tsx",
      "BoShortcuts.tsx",
      "HealthErrors.tsx",
      "HealthStatus.tsx",
      "ui/KeyFigures.tsx",
      "ui/PropertyList.tsx",
    ].map(SCREEN),
  },
];
