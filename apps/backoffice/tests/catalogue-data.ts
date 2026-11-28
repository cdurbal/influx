// The data of the catalogue guards of apps/backoffice/src/components/ui (RUC, D88;
// docs/mvp/jalons/ruc/modele-archi.md §9, G-2): what the guards of tests/guards.test.ts decide nothing
// about. Each line of RUC edits it in its own commit: it adds the modules it creates and removes the
// entry of an `uncalled` module that a screen now imports.

/** The folder of the twins and of the pure components of the backoffice. */
export const CATALOGUE_DIRECTORY = "src/components/ui";

/** Every `.tsx` module of the folder, and none other. */
export const CATALOGUE_MODULES: readonly string[] = [
  "ActionLink.tsx",
  "Announcer.tsx",
  "Button.tsx",
  "CardActions.tsx",
  "ChipList.tsx",
  "CounterBadge.tsx",
  "EmptyState.tsx",
  "InnerPanel.tsx",
  "LayerBadge.tsx",
  "LogoPlate.tsx",
  "Notice.tsx",
  "PageFrame.tsx",
  "PageHeader.tsx",
  "PropertyList.tsx",
  "RoleBadge.tsx",
  "RowList.tsx",
  "Section.tsx",
  "Skeleton.tsx",
  "StatusBadge.tsx",
];

/** The modules no screen imports yet: the folder and the state board alone import them. */
export const UNCALLED_MODULES: readonly string[] = CATALOGUE_MODULES.map(
  (module) => module.replace(/\.tsx$/, ""),
);

/** The `*.board.*` files of the backoffice, and none other. */
export const STATE_BOARD_FILES: readonly string[] = [
  "src/app/state-board/board-section.board.tsx",
  "src/app/state-board/layout.board.tsx",
  "src/app/state-board/page.board.tsx",
  "src/app/state-board/primitives.board.tsx",
  "src/app/state-board/primitives/page.board.tsx",
];
