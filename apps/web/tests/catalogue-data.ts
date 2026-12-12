// The data of the catalogue guards of the member components (RUB, D89; docs/mvp/archives/jalons/rub/
// modele-archi.md §1, §2, §7): what the guards of tests/guards.test.ts decide nothing about. Each line
// of RUB edits it in its own commit: it adds the modules it creates, drops the name a rename retires,
// and removes the entry of a screen that it migrates (a stale entry fails the guard).
import type { TransitionalCopyRule } from "@influx/test-kit/guards";

/** The folder of the components, relative to the root of the front. */
export const CATALOGUE_DIRECTORY = "src/components/member/ui";

/**
 * Every `.tsx` module of the folder, and none other: the catalogue of RUB, the controls of C18 and
 * the dated exception `VerifiedBadge` (RUB-A §1; `ScoreGauge` left with its last caller, RUF-08). An old name that comes back
 * (`MemberButton.tsx`, renamed by line 02) is outside the list.
 */
export const CATALOGUE_MODULES: readonly string[] = [
  "ActionLink.tsx",
  "ActivationChecklist.tsx",
  "Announcer.tsx",
  "AuthLayout.tsx",
  "BrandHero.tsx",
  "Button.tsx",
  "Card.tsx",
  "CardActions.tsx",
  "CheckLists.tsx",
  "ChipList.tsx",
  "ChoiceGroup.tsx",
  "CodeBox.tsx",
  "ComparisonTable.tsx",
  "CounterBadge.tsx",
  "DateField.tsx",
  "DatePicker.tsx",
  "DeliverablesPicker.tsx",
  "Dialog.tsx",
  "Disclosure.tsx",
  "DomainField.tsx",
  "EmptyState.tsx",
  "ErrorSummary.tsx",
  "FeedCard.tsx",
  "Field.tsx",
  "FieldMessage.tsx",
  "FileUploadList.tsx",
  "FilterBar.tsx",
  "FiltersDialog.tsx",
  "InfoTip.tsx",
  "InlineEdit.tsx",
  "InnerPanel.tsx",
  "InternalZone.tsx",
  "KeyFigures.tsx",
  "LayerBadge.tsx",
  "LogoPlate.tsx",
  "MediaGallery.tsx",
  "NetworkIcon.tsx",
  "NetworkList.tsx",
  "Notice.tsx",
  "NumberedSteps.tsx",
  "OtpField.tsx",
  "PageFrame.tsx",
  "PageHeader.tsx",
  "Pager.tsx",
  "PhotoCard.tsx",
  "PortfolioGrid.tsx",
  "PreviewFrame.tsx",
  "PropertyList.tsx",
  "RangeBar.tsx",
  "ReadingLayout.tsx",
  "ReasonList.tsx",
  "Recap.tsx",
  "RoleBadge.tsx",
  "RowList.tsx",
  "SaveStatus.tsx",
  "Section.tsx",
  "SegmentedControl.tsx",
  "SingleChoiceField.tsx",
  "Skeleton.tsx",
  "StatusBadge.tsx",
  "StickyAside.tsx",
  "TagPicker.tsx",
  "TextAreaField.tsx",
  "TextField.tsx",
  "Timeline.tsx",
  "VerifiedBadge.tsx",
  "Wizard.tsx",
];

/** The modules of RUB with no caller before RUE (RUB-A §7); the screen that wires one removes it. */
export const UNCALLED_MODULES: readonly string[] = ["CardActions"];

const SCREENS = "src/components";

/**
 * The copies of screen in reprieve (RUB-A §2): the live regions, the save statuses, the notices of
 * error without an announcement, the folds and the dialog that a screen still writes itself, until
 * the commit that migrates it onto the component of RUB removes its entry.
 */
export const TRANSITIONAL_COPIES: readonly TransitionalCopyRule[] = [
  {
    name: 'a live region (role="status" or aria-live)',
    pattern: /role="status"|aria-live/,
    files: [
      "auth/AuthFlow",
      "auth/SignupDetailsStep",
      "brand-profile/BrandProfileScreen",
      // the form's left with RUG-05 (the loading in C09, the success in E07.7), the list's with RUG-06, the feed's and
      // the record's with RUG-08, the preview's with RUG-09; « Mon profil »'s with RUH-09 (the loading of its preview by C09)
      "creator-profile/CreatorProfileScreen",
      // the search's left with RUH-03 (the tranche, the heart and the refusals said by C29, the loading by C09), the
      // profile's with RUH-04 (its loading by C09), « Mes sélections »' with RUH-06 (its loading by C09, a list made said
      // by C29), the list's with RUH-07 (its loading by C09, its gestures said by C29)
      "legal/LegalDocumentView",
      "member/ui/Announcer",
      "member/ui/ChoiceGroup",
      // the month of the calendar of a date speaks inside its modal dialog, where the page's announcer is not read
      // (RUG-fix-3)
      "member/ui/DatePicker",
      "member/ui/TagPicker",
    ].map((file) => `${SCREENS}/${file}.tsx`),
  },
  {
    name: "a copy of SaveStatus",
    pattern: /\bfunction SaveStatus\b/,
    // the campaign's copy left with RUG-02 (C25 in the frame C41)
    files: ["member/ui/SaveStatus"].map((file) => `${SCREENS}/${file}.tsx`),
  },
  {
    name: "an ErrorNotice that is not announced",
    pattern: /<ErrorNotice\b[^>]*?\bannounce=\{false\}/,
    // the campaign's left with RUG-05 (the review E07.6: the error of the box of RG85 in C19)
    files: ["verification/BrandRequestState", "verification/RequestState"].map(
      (file) => `${SCREENS}/${file}.tsx`,
    ),
  },
  {
    name: "a <details> fold",
    pattern: /<details\b/,
    // the search's left with RUH-03 (the explanation of the sort in C26)
    files: ["member/ui/Disclosure"].map((file) => `${SCREENS}/${file}.tsx`),
  },
  {
    name: "a <dialog>",
    pattern: /<dialog\b/,
    files: [
      "member/ui/Dialog",
      "member/ui/FiltersDialog",
      // the whole screen of the gallery, on the base of C27 as C28 (RUB-09b)
      "member/ui/MediaGallery",
    ].map((file) => `${SCREENS}/${file}.tsx`),
  },
];
