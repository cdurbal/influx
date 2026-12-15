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
  "Announcer",
  "Button",
  "ChoiceGroup",
  "DateField",
  "DecisionLayout",
  "DenseTable",
  "Dialog",
  "Disclosure",
  "Field",
  "FieldMessage",
  "FilterBar",
  "FiltersDialog",
  "IdentifiedView",
  "InnerPanel",
  "Notice",
  "PageHeader",
  "Pager",
  "PhotoCard",
  "PropertyList",
  "Section",
  "SmallScreenGuard",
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

/** The frames of decision still drawn by two screens beside the one frame (jalons/ruj/modele-archi.md §7). */
const DECISION_SCREENS = [
  "BrandReviewEntryScreen.tsx",
  "ClaimedEntryFrame.tsx",
  "VerificationEntryScreen.tsx",
].map(SCREEN);

/**
 * The copies of screen in reprieve of the backoffice (RUJ): the decision frames, the chaining of entries, the lists
 * of keys a screen draws itself and the state cell of the lists, until the commit that migrates each removes its
 * entry.
 */
export const TRANSITIONAL_COPIES: readonly TransitionalCopyRule[] = [
  {
    name: "a decision frame (<DecisionLayout>)",
    pattern: /<DecisionLayout\b/,
    files: [...DECISION_SCREENS, "src/app/state-board/decision.board.tsx"],
  },
  {
    name: "the chaining of entries",
    pattern: /ChainBanner|stashChainNotice|chainNoticeFor/,
    files: [
      ...DECISION_SCREENS,
      ...[
        "ReviewBanners.tsx",
        "queue-review-view.ts",
        "use-claimed-entry.ts",
        "use-review-entry.ts",
        "use-verification-entry.ts",
      ].map(SCREEN),
    ],
  },
  {
    name: "a list of keys of its own",
    pattern: /aria-controls="[a-z]+-shortcuts"/,
    files: [...DECISION_SCREENS, SCREEN("QueueTemplate.tsx")],
  },
  {
    name: "the state cell of a list (StateCell)",
    pattern: /\bStateCell\b/,
    files: [
      "BrandReviewQueueScreen.tsx",
      "CampaignQueueScreen.tsx",
      "CreatorQueueScreen.tsx",
      "DisputeQueueScreen.tsx",
      "IdentifiedResults.tsx",
      "IdentifierChangeQueueScreen.tsx",
      "PortfolioQueueScreen.tsx",
      "QueueCells.tsx",
      "TeamSelectionQueueScreen.tsx",
      "VerificationQueueScreens.tsx",
    ].map(SCREEN),
  },
];
