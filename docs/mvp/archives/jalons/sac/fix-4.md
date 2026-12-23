# SAC-fix-4 — `test(api): prove AL68 at the exact 30 percent threshold and on a second exit`
Grille `testeur`. Skill : `test-strategy`. Constat : `SACT-2` (jalon).
**Tranches :** `docs/mvp/jalons/sac/modele.md:23-27` · `supabase/migrations/0418_social_official_provenance.sql:476-521` · `apps/api/db-tests/social-schema.test.ts:2951-3010` · `apps/api/db-tests/social-youtube-connector.test.ts:1112-1177`
**Cause :** la règle est stricte (`abs(d − o) × 100 > p × greatest(o, 1)`, 0418 l. 490-515) mais aucun cas ne la prouve au seuil, ni le second événement après un retour sous le seuil.
**Code :** `db-tests/social-schema.test.ts` (après `SA-DB-34`, montage de `SA-DB-29`), `db-tests/social-youtube-connector.test.ts` (après `SAC-T7-10`), `db-tests/case-floors.ts`.
**Livrer :**
- `SA-DB-35` (abonnés) : déclaré = observé × 1,30 exactement → aucune entrée `social.declared_gap_detected` ; × 1,30 + 1 → une entrée, charge sans valeur ni poignée.
- `SA-DB-36` (commentaires seuls) : écart au-dessus du seuil → une entrée ; synchro suivante sous le seuil → aucune ; nouvelle sortie → second événement.
- `SAC-T7-20` (bout en bout, doublure) : × 1,30 → silence ; × 1,30 + 1 → une entrée.
- Planchers `social-schema` 34 → 36, `social-youtube-connector` 19 → 20.
**Ne pas toucher :** code applicatif, migrations, attendus existants (`SA-DB-29`, `SAC-T7-09`, `SAC-T7-10`).
**Prouver :** `pnpm check:fast` ; base en CI (Option A) : `note suite` SA-DB-35, 36, SAC-T7-20 à relever verts.
**Arrêt si :** la règle observée diffère du `>` strict de `modele` §3 : consigner, ne pas affaiblir le test (correctif = ligne `fix(db)`).
