# SAI fix-1 — `fix(backoffice): land alert links on the social block of the record and its signals` (SAIU-1)
Grille `dev-react-node`. Skill : `design-system-influx`. Constat : annexe § Revue, `SAIU-1`.
**Tranches :** `docs/mvp/jalons/sai/annexe.md#Revue` · `docs/mvp/jalons/sai/ecrans.md:20-29` · `apps/backoffice/src/components/AccountSocialBlock.tsx:267-300` · `apps/backoffice/src/components/AccountSocialSignals.tsx:129-170` · `apps/backoffice/src/components/ui/Section.tsx:13-64` · `apps/backoffice/src/components/alert-words.ts:55-80` · `apps/backoffice/src/components/contact-detections-view.ts:286-318` · `apps/backoffice/src/components/use-message-anchor.ts:51-65` · `apps/backoffice/tests/health-social-view.test.ts:185-225`
**Code :** ces fichiers et `account-social-view.ts` ; marge : `shell-classes.ts:40-50`, `:280-296`, `styles/tokens-backoffice.css:20-35` ; tests `account-social-view.test.ts` (rendu : `account-creator-view.test.ts:340-400`), `case-floors.ts` ; `sai/ecrans.md` l. 27.
**Livrer :**
- `id="social"` sur la `Section`, `id="social-signaux"` sur `[data-social-signals]` ; marge de défilement sous la bande de tête, par token.
- `SOCIAL_SIGNALS_ANCHOR = "#social-signaux"` : `AL69` y mène (`alertLink`, `alertDecisionLink`) ; `AL68`, `AL70`, `AL71` restent sur `#social`.
- Arrivée décidée par une fonction pure de `account-social-view.ts` (hash, état, signaux rendus → cible ou rien). Bloc passé de `loading` à `ok`/`error` sous une ancre : `scrollIntoView` puis focus, une fois ; `#social` : `h2` (`titleRef`) ; `#social-signaux` : `h3` des signaux (`tabIndex={-1}`, `preventScroll`), repli sur le `h2`.
- Attendus `AL69` de `health-social-view.test.ts` l. 189-219 passés à `#social-signaux` (demandé ici) ; cas ajoutés : arrivée (deux ancres, repli, autre hash, `loading`), `id="social"` au rendu ; planchers relevés.
- `ecrans.md` l. 27 : « fiche `#social-signaux` ».
**Ne pas toucher :** API, textes, autres blocs, `use-message-anchor.ts`.
**Prouver :** `pnpm --filter @influx/backoffice test -- tests/account-social-view.test.ts --reporter=dot`, puis `tests/health-social-view.test.ts` ; `pnpm check:fast`.
**Arrêt si :** aucun token ne donne la marge : `ETAT: arret decision`.
