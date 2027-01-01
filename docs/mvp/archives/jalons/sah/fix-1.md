# SAH fix-1 — `fix(web): name the confidence level of a score reliability` (SAHU-1)
Grille `dev-react-node`. Constat : annexe § Revue, `SAHU-1`.
**Tranches :** `docs/mvp/jalons/sah/annexe.md#Revue` · `docs/mvp/jalons/sah/textes.md:20-29` · `docs/mvp/jalons/sah/textes.md:96-99` · `docs/mvp/jalons/sah/textes.md:123-124` · `docs/mvp/jalons/sah/modele.md:9` · `docs/mvp/jalons/sah/modele.md:29` · `apps/web/tests/score-keys.test.ts` · `apps/web/e2e/social-scores-journey.spec.ts:117-124` · `apps/web/e2e/social-scores-journey.spec.ts:191-199`
**Code :** `apps/web/src/locales/{fr,en}/creator-search.json` (l. 447-450), `fr/creator-profile.json` (l. 828) ; `score-display-view.ts` (commentaire l. 132) ; `tests/score-keys.test.ts`, `tests/case-floors.ts` ; `e2e/social-scores-journey.spec.ts` ; `tests/member-pass-through.test.ts` (l. 558, texte de fixture) ; `sah/textes.md`, `sah/modele.md`.
**Livrer :**
- `creatorSearch.scores.confidence.{high,medium,low}` : FR « Fiabilité élevée », « Fiabilité moyenne », « Fiabilité faible » ; EN « High reliability », « Medium reliability », « Low reliability ». `confidence.hint.*` inchangés.
- `creatorProfile.scores.points.title` FR « Détail du score de confiance » ; EN inchangé (« Trust Score detail », aligné sur `kind.trust`).
- `SAH-T3` : +1 cas, FR et EN, « aucun libellé de fiabilité ne contient « confiance » / « confidence » » ; plancher `score-keys` 5 → 6 (au compte exécuté).
- `SAH-E3` : `/Confiance (élevée|moyenne|faible)/` devient `/Fiabilité (élevée|moyenne|faible)/` (l. 122, 197), demandé par ce correctif.
- `sah/textes.md` (lignes des clés) et `modele.md` §1, §3 au nouveau texte ; § Porte juriste : `confidence.*` renommés (`SAHU-1`) et `points.title` listés.
**Ne pas toucher :** clés gelées, noms de clés (seuls les textes changent), `hint.*`, autres specs.
**Prouver :** `pnpm --filter @influx/web test -- tests/score-keys.test.ts --reporter=dot` puis `tests/frozen-keys.test.ts`, `tests/score-display-view.test.ts`, `tests/member-pass-through.test.ts` ; `pnpm check:fast` ; `pnpm --filter @influx/web exec playwright test e2e/social-scores-journey.spec.ts --project=social --reporter=line`.
**Arrêt si :** une clé renommée est gelée (`frozen-keys.test.ts`) : `ETAT: arret invariant`.
