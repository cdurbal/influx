# SAE fix-2 — `test(e2e): serialize the social journeys and restore the YouTube provider` (SAET-1, SAET-2)
Grille `testeur`.
**Tranches :** `docs/mvp/jalons/sae/annexe.md#Revue` · `apps/web/playwright.config.ts:96-139` · `apps/web/e2e/support/social.ts:40-80` · `apps/web/e2e/support/screen-guards.ts:1-17` · `packages/test-kit/src/e2e-durations.ts:85-112` · `.github/workflows/ci.yml:400-430`
**Code :** `playwright.config.ts` (`projects`, modèle `charter-headings`) ; `e2e/support/social.ts` ; `e2e/social-{double,screens,consent-journey}.spec.ts` ; `e2e/support/screen-guards.ts` ; `src/config/youtube-connection.ts` (`YOUTUBE_LEGAL_LINKS`) ; `packages/test-kit/tests/e2e-durations.test.ts`.
**Défaut :** les trois fichiers sociaux partagent la doublure (port 4112) et la file de synchro ; avec `workers: 2`, `resetDouble`, `seedChannel` et `runSocialSyncTurn` se croisent : 3 runs rouges sur 3, verts en `--workers=1`. `enableYoutubeProvider` n'est jamais défait : `creator-profile.spec.ts` l. 1433 voit ensuite les 3 liens légaux.
**Livrer :**
- Les trois fichiers ne tournent jamais en même temps : projets chaînés par `dependencies`, après `chromium` (préféré), ou doublure et file isolées par worker.
- Chaque fichier social remet `is_enabled = false` en `afterAll` (aide `disableYoutubeProvider`).
- `expectNoTypedLink` ignore les seules adresses de `YOUTUBE_LEGAL_LINKS` (`06` §5.3), importées.
- Tenus : tranches CI (`--project=chromium`, TK3.1 en `--no-deps`), `sum-e2e-durations` (filtre `chromium`, l. 104, et son test), `charter-headings` (passes `axe` de `social-screens`), planchers exécutés (`e2e/case-floors.ts`).
**Ne pas toucher :** cas et attendus existants, `workers: 2` global, écrans, API, planchers.
**Prouver :** `pnpm test:e2e` vert deux fois de suite ; `playwright test e2e/social-screens.spec.ts` ne lance que ce fichier ; `pnpm check:fast`.
**Arrêt si :** il faut une dépendance ou refondre les tranches CI au-delà de la liste des projets : `ETAT: arret decision`.
