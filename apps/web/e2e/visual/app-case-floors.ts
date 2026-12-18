// Floor of executed cases of the `app` project of the visual tool (RUB-X1; archives/jalons/rub/modele-archi.md
// §6; 18 §3 rule 2), read after a local run under E2E_VISUAL=app (playwright.config.ts):
// `node ../../packages/test-kit/scripts/check-case-floors.ts e2e/visual/app-case-floors.ts
// test-results/e2e-report.json`. A module of its own: the floor of the mockups (case-floors.ts) is
// read after a run with no stack, and `app.spec.ts` runs only against the servers of the ordinary
// mode, so neither run could meet the other's file. RUB line 11: one case per couple (the four states
// of the member shell, N1 to N3 in four windows), the deliberate difference of the application seen at
// each level, and the refusal of a request out of the front; RUI line 02: the four states of the verifications;
// RUI line 03: the four states of the audience; RUI line 04: the four states of the appeal; RUI line 05:
// the brand page under an open campaign; RUF lines 03 to 06: steps 1 to 5 of the wizard of a creator's profile;
// RUF line 07: its review, « Mon profil » and a step changed alone; RUF line 08: the four states of the wizard of a
// brand's profile; RUF line 09: its review (two states), the page sent once, « Mon profil de marque » and a step changed
// alone; RUG line 02: step 1 of the wizard of a campaign; RUG line 03: its steps 2 and 3; RUG line 04: its steps 4 and 5; RUG line 05:
// its review (three states) and the page sent once; RUG line 06: « Mes campagnes » in its four states; RUG line 07: the record of a campaign in its five states; RUG line 08: the feed of a creator, full and empty, and its record; RUJ line 01b: the dashboard, in the morning and calm; RUJ line 02: the list of queue 1, full, overdue only and empty; RUJ line 04: the list of the registered members, full and found by an address; RUJ line 05: the decision on a brand profile in its four states; RUJ line 05b: the submitted version of its page; RUJ line 10: the window too small; RUK lines 01 to 03: the brand record (full, calm, a correction unfolded) and the creator record; RUK line 04: the record of a campaign in its five states; RUK line 05: the identified creator search in its four states; RUK line 06: the queue of the synchronisation failures, its failures and its normal cases; RUK line 07: the actions awaiting a second administrator, the list and one action of a peer and alone; RUK line 08: the member invitations, listed and one created, and the internal accounts.
// RUK line 09: the Apollo settings; RUK line 10: the technical health; RUL line 02: the creator search (3 states), the anonymous
// profile (3), the selections (6) and the preview of the creator (4); RUL line 03: the two codes and the end of the change of
// address, « Mes données » and its deletion, four steps of a creator's profile and two of a brand's modified from « Mon profil », and the
// address of the sign-up through the creator's door.
// Raised, never lowered.
export const CASE_FLOORS: Readonly<Record<string, number>> = {
  "e2e/visual/app.spec.ts": 138,
};
