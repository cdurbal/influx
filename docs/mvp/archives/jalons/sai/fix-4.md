# SAI fix-4 — `test(api): prove the social alerts apply no automatic sanction` (SAIT-1)
Grille `testeur`. Constat : annexe § Revue, `SAIT-1`. Après `fix-3`, qui ajoute `SAI-T4.20`.
**Tranches :** `docs/mvp/jalons/sai/annexe.md#Revue` · `15@RG65` · `D125` · `apps/api/db-tests/backoffice-social.test.ts:900-1317`
**Code :** `backoffice-social.test.ts` (modèles `SAI-T4.15` à `SAI-T4.19`, fixtures du haut de fichier) ; `apps/api/tests/social-alerts.test.ts` (lecture) ; `db-tests/case-floors.ts`.
**Livrer :**
- Cas `SAI-T4.21` (invariant 3) : instantané des badges, `score_snapshots` et statuts des signaux du créateur ; levée de `AL66` à `AL72` (`AL69` ouvert compris) ; évaluation du worker rejouée deux fois ; instantané identique.
- Plancher de `backoffice-social.test.ts` relevé à 21.
**Ne pas toucher :** code de production, attendus des cas existants.
**Prouver :** `pnpm --filter @influx/api test:db -- db-tests/backoffice-social.test.ts --reporter=dot` ; `pnpm check:fast`.
**Arrêt si :** l'instantané change (une sanction automatique existe) : `ETAT: arret invariant`.
