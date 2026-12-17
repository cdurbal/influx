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
 * RUK (jalons/ruk/modele-archi.md §6): the screens still on the classes of the v0 backoffice (K1 to K3) and the
 * provisional view of the failures (K4), each file leaving its list with the line that migrates it (01 to 10); those
 * that stay after RUK are named there.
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
    files: [
      "AccountBadgesBlock.tsx",
      "AccountCampaignsBlock.tsx",
      "AccountCreatorBlocks.tsx",
      "AccountOpeningBlock.tsx",
      "AccountRareGestures.tsx",
      "ApolloSettingsScreen.tsx",
      "CampaignPhotosBlock.tsx",
      "CampaignRecordActions.tsx",
      "CampaignRecordBlocks.tsx",
      "CampaignRecordPanels.tsx",
      "CampaignRecordScreen.tsx",
      "CampaignReviewBlocks.tsx",
      "DualControlScreens.tsx",
      "HealthParts.tsx",
      "InternalAccountsScreen.tsx",
      "MemberInvitationsScreen.tsx",
      "RegistrySourceAdder.tsx",
      "RegistrySourceEditor.tsx",
      "RegistrySourcesScreen.tsx",
      "ReplayPanel.tsx",
      "ReviewBanners.tsx",
      "SearchSettingsScreen.tsx",
    ].map(SCREEN),
  },
  {
    name: "the title classes of auth-classes (K2)",
    pattern:
      /import\s*\{[^}]*\bTITLE_CLASSES\b[^}]*\}\s*from\s*"\.\/auth-classes"/,
    files: [
      "ApolloSettingsScreen.tsx",
      "CampaignRecordScreen.tsx",
      "ClaimedEntryFrame.tsx",
      "DualControlScreens.tsx",
      "HealthScreen.tsx",
      "IdentifiedSearchScreen.tsx",
      "InternalAccountsScreen.tsx",
      "MemberInvitationsScreen.tsx",
      "RegistrySourcesScreen.tsx",
      "SearchSettingsScreen.tsx",
    ].map(SCREEN),
  },
  {
    name: "the table classes of bo-classes (K3)",
    pattern:
      /import\s*\{[^}]*\bTABLE_CLASSES\b[^}]*\}\s*from\s*"\.\/bo-classes"/,
    files: [
      "AccountBadgesBlock.tsx",
      "AccountCreatorBlocks.tsx",
      "AccountOpeningBlock.tsx",
      "DualControlScreens.tsx",
      "HealthErrors.tsx",
      "HealthProcesses.tsx",
      "HealthStatus.tsx",
      "HealthTraffic.tsx",
      "InternalAccountsScreen.tsx",
      "MemberInvitationsScreen.tsx",
      "PortfolioReviewBlocks.tsx",
      "RegistrySourceAdder.tsx",
      "RegistrySourceEditor.tsx",
      "RegistrySourcesScreen.tsx",
      "SearchSettingsScreen.tsx",
      "VerificationDossierBlocks.tsx",
      "VerificationRecordBlock.tsx",
    ].map(SCREEN),
  },
  {
    name: "the provisional view of the sync failures (K4)",
    pattern: /\buseSyncFailures\b/,
    files: ["accounts-failures.tsx", "AccountsScreen.tsx"].map(SCREEN),
  },
];
