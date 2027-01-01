# SAH fix-3 — `fix(web): put the score advice first and link my networks to my scores` (SAHU-3)
Grille `dev-react-node`. Skill : `design-system-influx`. Constat : annexe § Revue, `SAHU-3`.
**Tranches :** `docs/mvp/jalons/sah/annexe.md#Revue` · `docs/mvp/jalons/sah/modele.md:25-31` · `docs/mvp/jalons/sah/textes.md:117-121` · `apps/web/src/components/social/CreatorScoresSection.tsx:36-37` · `apps/web/src/components/social/CreatorScoresSection.tsx:118-153` · `apps/web/src/components/verification/VerificationHubScreen.tsx:266-326` · `apps/web/src/components/member/ui/action-link-classes.ts` · `apps/web/e2e/social-scores-journey.spec.ts:106-160`
**Code :** `CreatorScoresSection.tsx`, `VerificationHubScreen.tsx` ; `locales/{fr,en}/verification.json` (`hub`) ; `e2e/social-scores-journey.spec.ts` ; `sah/textes.md`, `sah/modele.md`.
**Livrer :**
- `NetworkCard` : le bloc des conseils juste après la paire Trust/Performance, avant « Détail par format » et les points ; liste vide : ni titre ni bloc (inchangé).
- « Mes réseaux » : lien « Voir mes scores » vers `#${SCORES_ANCHOR}` (constante importée, jamais recopiée), en tête de la branche où `page.sections.length > 0`, avant la première `NetworkSection` ; absent de l'état vide. Classes de `actionLinkClasses` (aucune valeur en dur).
- Clé `verification.hub.seeScores` : FR « Voir mes scores », EN « See my scores » ; ligne ajoutée à `textes.md` § `verification.json`.
- `modele.md` §3 : emplacement du lien, conseils après la paire.
- `SAH-E3`, cas créateur (aucun cas ajouté) : lien présent, `href` `#scores`, son clic mène au `h2` « Mes scores » ; `[data-scores-advice]` précède `[data-scores-formats]` dans le DOM. Budget `SAH-E3` ≤ 8 s.
**Ne pas toucher :** `creator-scores-view.ts`, `NetworkSection`, l'ordre de la page, API, autres specs.
**Prouver :** `pnpm check:fast` ; `pnpm --filter @influx/web exec playwright test e2e/social-scores-journey.spec.ts e2e/social-scores-screens.spec.ts e2e/verification-hub.spec.ts --project=social --reporter=line` (projet de `verification-hub` selon `playwright.config.ts`) ; `tests/frozen-keys.test.ts`.
**Arrêt si :** `verification-hub.spec.ts` attend un ordre ou un nombre de liens que le lien change : `ETAT: arret decision`.
