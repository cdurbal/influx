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

/**
 * RUL-01 (docs/mvp/jalons/rul/01.md; 22-refonte-ux-ui/02b §4, G-RU): the left-hand names of the table of the doubles
 * and the one place each may stay. A name that is gone lists no file; a name kept (its row says why) lists the module
 * that holds it. Read as the copies in reprieve are (`findTransitionalCopies`): a file outside the list that holds the
 * name, or a listed file that lost it, is a finding. Row by row of `02b` §4:
 * - `MEMBER_CARD_CLASSES` is the base of the card C04 (`card-classes.ts`), of the card of the profile of a brand and of
 *   the frame of the state board; no section is drawn with it any more (C03 `Section`, RUB-02);
 * - the three `SaveStatus` are one (C25); the four lists of what is missing are C20; the three cards of the home, of the
 *   publication and of the trust of a creator are gone (C06 `tasks`, C43, C13);
 * - `AccountStateBlock` and `CreatorAccountStateBlock` stay, as the two readers of the state of a profile that hand
 *   their words to the one `AccountStateLines` (C13 words, C11 link); `TermsDialog` is the dialog C27; `AccountHub` is
 *   the list C06 `hub`;
 * - `ErrorNotice` stays for the error of an action; the one held without announce is a rule of the reprieves above.
 */
export const DUPLICATE_NAMES: readonly TransitionalCopyRule[] = [
  {
    name: "MEMBER_CARD_CLASSES outside the card, the card of a brand and the board",
    pattern: /\bMEMBER_CARD_CLASSES\b/,
    files: [
      "src/components/member/ui/card-classes.ts",
      "src/components/brand-profile/brand-profile-classes.ts",
      "src/app/[locale]/(member)/state-board/board-section.board.tsx",
    ],
  },
  {
    name: "a SaveStatus (C25)",
    pattern: /\bfunction SaveStatus\b/,
    files: [`${SCREENS}/member/ui/SaveStatus.tsx`],
  },
  {
    name: "a list of what is missing (C20)",
    pattern: /\bfunction (?:ErrorSummary|MissingList)\b/,
    files: [`${SCREENS}/member/ui/ErrorSummary.tsx`],
  },
  {
    name: "a card of the home, of the publication or of the trust of a creator",
    pattern: /\b(?:CreatorHomeCard|CreatorPublicationCard|CreatorTrustBlock)\b/,
    files: [],
  },
  {
    name: "a block of the state of an account",
    pattern: /\bfunction (?:Creator)?AccountStateBlock\b/,
    files: [
      `${SCREENS}/brand-profile/AccountStateBlock.tsx`,
      `${SCREENS}/creator-profile/CreatorAccountStateBlock.tsx`,
    ],
  },
  {
    name: "the lines of the state of an account",
    pattern: /\bfunction AccountStateLines\b/,
    files: [`${SCREENS}/member/AccountStateLines.tsx`],
  },
  {
    name: "the dialog of the terms (C27)",
    pattern: /\bfunction TermsDialog\b/,
    files: [`${SCREENS}/auth/TermsDialog.tsx`],
  },
  {
    name: "the page-menu of the account (C06 hub)",
    pattern: /\bfunction AccountHub\b/,
    files: [`${SCREENS}/account/AccountHub.tsx`],
  },
];

/**
 * RUL-T2: the groups of the web locale whose leaves are read by the value of an enum of the contracts
 * (`t(`${list}.${value}`)` in the option helpers): none of them has its key in a source, each has its value in one.
 */
export const VALUE_KEY_GROUPS: readonly string[] = [
  "brandProfile.companySize",
  "brandProfile.exclusivity",
  "brandProfile.rhythm",
  "brandProfile.contactRole",
  "brandProfile.workingLanguage",
  "campaign.campaign_type",
  "campaign.requested_item",
  "campaign.usage_right",
  "campaign.usage_duration",
  "campaign.usage_territory",
  "campaign.review_delay",
  "campaign.audience_band",
  "campaign.age_band",
  "campaign.audience_gender",
  "creatorProfile.experience",
  "creatorProfile.travel",
  "creatorProfile.offer.delivery",
  "creatorProfile.offer.availability",
];

/**
 * RUL-T2: the keys of the verification that no screen reads and that stay: the twenty-two texts of RG93 are pinned
 * word for word by tests/verification-view.test.ts (08 RG6, RG93), in French and in English. A text that the spec
 * writes is not retired by a refactoring; whether the screen should say it is a question of the product, not of RUL.
 */
export const PINNED_KEYS: readonly string[] = [
  "verification.verif.figures.observed",
  "verification.verif.figures.declared",
  "verification.verif.ownership.instructions",
  "verification.verif.evidence.instructions",
  "verification.ownership.confirm.back",
  // SAE-03: texts of sae/textes.md written before their readers (lines 04 to 07); remove each key once read.
  "creatorProfile.figures.source.official_api",
  "creatorProfile.figures.source.official_api_stale",
  "creatorProfile.audience.sharing.private",
  "creatorProfile.audience.sharing.other",
  "creatorProfile.audience.sharing.f6",
  "creatorProfile.audience.sharing.error",
  "verification.social.connect.cta",
  "verification.social.connect.reconnect",
  "verification.social.connect.never",
  "verification.social.connect.legal",
  "verification.social.scope.channel",
  "verification.social.scope.analytics",
  "verification.social.failed",
  "verification.social.loading",
  "verification.social.retry",
  "verification.social.detail.connected",
  "verification.social.detail.first",
  "verification.social.detail.failures",
  "verification.social.detail.partial",
  "verification.social.detail.reauth",
  "verification.social.detail.revoked",
  "verification.social.detail.unavailable",
  "verification.social.detail.suspended",
  "verification.social.detail.disconnected",
  "verification.social.refresh.cta",
  "verification.social.refresh.queued",
  "verification.social.refresh.next",
  "verification.social.disconnect.cta",
  "verification.social.disconnect.confirm",
  "verification.social.disconnect.keep",
  "verification.social.oauth.connected",
  "verification.social.oauth.share",
  "verification.social.oauth.partial",
  "verification.social.oauth.cancelled",
  "verification.social.oauth.linked",
  "verification.social.oauth.ineligible",
  "verification.social.oauth.limit",
  "verification.social.oauth.disabled",
  "verification.social.oauth.retry",
];
