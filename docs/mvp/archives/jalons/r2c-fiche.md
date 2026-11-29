# Jalon R2C — Retrait de `@supabase/storage-js`, désactivation S3 Supabase (`L2BS-4`), CI et vidage `staging`
> Source : `lot3ter-plan.md` l. 26, `23-migration-cloudflare-r2.md` §2.3 (`C1`, `C3`), §4.2, §7.2–7.5, §8.2–8.3 · 2026-11-26, recalée le 2026-11-28 après `R2B` · Statut : clos le 2026-11-29 · Annexe : `r2c/annexe.md`

## Objectif et périmètre
Achever le décommissionnement de Supabase Storage : retirer `@supabase/storage-js` et l'inscrire dans `FORBIDDEN_PACKAGES`, désactiver le protocole S3 de Supabase Storage (`L2BS-4`) dans `supabase/config.toml` et sur `staging`, exclure `storage-api` des jobs CI après preuve locale, vider les objets résiduels de Supabase Storage sur `staging` en gardant les gardes SQL de `storage.buckets`, puis attester la revue `I-4` ; dernier jalon du Lot 3ter.
**Acquis :** `R2B` clos le 2026-11-28 ; `F1` du fondateur le 2026-11-28, mot pour mot : « oui aux 2. Je valide la recette » (autorise le vidage, `archives/jalons/r2b/annexe.md` l. 44-45).
**Ne change pas :** `apps/api/src/**` (adaptateur R2 de `R2B`), `supabase/migrations/**` (aucune migration), `packages/contracts/**`, `packages/web-platform/**`, `apps/web/**`, `apps/backoffice/**`, les variables Railway.
**Hors périmètre :** ouverture de `production` (Lot 6, `21` §5.8) ; constats R2B « avant production » (`R2BT-3` à `R2BT-5`, `21` §8 l. 268) ; compartiment `introduction-documents` (Lot 4, `D30`).

## Invariants
1. Un seul fil (F0 de RUC, Q1) : RUC reste arrêté à sa ligne `02` jusqu'à la clôture de R2C ; aucune session RUC sur le même dossier pendant R2C.
2. Aucune migration SQL ; les 3 lignes `public = false` de `storage.buckets` et les politiques `influx_no_member_access` restent (`23` §2.3 `C1`, `03` P10.6) ; les 5 suites Cat. B et leurs planchers ne baissent pas.
3. Hors `src/platform/supabase.ts` (`@supabase/auth-js`), aucun import `@supabase/*` dans `apps/api/src/` ; `src/platform/storage.ts` relève de la règle `SUPABASE` (tout `@supabase/*` interdit).
4. `01` : `@supabase/storage-js` absent de tout `package.json` et de `pnpm-lock.yaml`, rejeté par `forbiddenPackagesIn` et `forbiddenPackagesInLockfile` sur témoin ; planchers en hausse seule ; **suite complète** `pnpm check` (D76, dépendances).
5. `02` : `[storage.s3_protocol] enabled = false` commité **et** poussé sur `staging` (`supabase config push`) ; le diff affiché par la CLI ne porte que sur ce réglage, sinon arrêt ; un second passage n'affiche plus aucun diff.
6. `03` : `storage-api` n'entre dans `-x` qu'après preuve locale des commandes exactes de la CI (`supabase start -x …,storage-api`, `supabase db reset` avec seed, `db:role-passwords`, suite `test:db` complète) ; les deux étapes « Check that Storage answers » partent dans le même commit ; sinon repli `EC-R2C-1`, CI intacte.
7. `04` : vidage par la seule API REST Storage (jamais de `DELETE` SQL), sur le projet dont `staging:check` confirme le marqueur `influx_staging` ; fin : `storage.objects` = `0`, `storage.buckets` = les 3 compartiments `public = false`.
8. Aucune valeur de `apps/api/.env.local` ni clé d'objet dans une sortie, un document, un commit ou un journal (D70, D60).
9. `I-4` : `02` (section `[storage*]`) et `03` (`.github/workflows/`) déclenchent `check-security-review.ts` ; `05` porte la ligne simple `security-reviewed: <date>` **et** `security-reviewed: <date> covers <sha_02> <sha_03>` (D71).
10. Clôture : `lot3ter-plan.md`, `r2c-fiche.md` et `r2c/` vont dans `archives/jalons/` (`r2a`, `r2b` y sont déjà) ; `pnpm docs:index`.

## Lectures
Commun : cette fiche ; `23` §2.3 `C1`/`C3` (l. 130-132), §4.2 (l. 269-285).
| # | Tranches et fichiers exacts |
|---|---|
| 01 | `23` `RG12` (l. 530-533), `CA14` (l. 623) ; `apps/api/package.json` l. 31-32 ; `eslint.config.mjs` l. 26-41, 255-266 ; `test-kit/src/static/forbidden-packages.ts` l. 1-12 ; `apps/api/tests/supabase-guards.test.ts` (107 l.) ; `test-witnesses/j3b/package.json.txt`, `test-witnesses/README.md` l. 14 ; `apps/api/tests/case-floors.ts` l. 74 ; `21` l. 80 |
| 02 | `23` `RG16`, `RG17` (l. 552-560), `CA18` (l. 627) ; `supabase/config.toml` l. 124-160 ; `check-security-review.ts` l. 14-22, 82-88 ; `runbooks/staging.md` §0, §1 (l. 33-77) ; L2BS-4 : `archives/jalons/l2b-fiche.md` l. 216 |
| 03 | `23` `RG25` (l. 602-604), `CA25` (l. 634) ; `.github/workflows/ci.yml` l. 224-253 (`db`), 349-392 (`e2e`) ; `21` l. 61 |
| 04 | `23` `RG21` (l. 580-583), `CA23` (l. 632), §8.3 (l. 668-679) ; `runbooks/staging.md` §0, §1, §10 (l. 291-308) ; `runbooks/production.md` §1 (l. 118-167), §7 (l. 391-419), §8 (l. 420-445) ; `21` §8 l. 176 |
| 05 | `03` I-4 (l. 1925) ; `decisions-detail.md` `Grep "^## D71 "` ; `check-security-review.ts` l. 24-46 ; `r2c/annexe.md` § Revue |

## Commits
| # | Titre imposé | Contenu |
|---|---|---|
| 01 | `chore(api): remove @supabase/storage-js and forbid it in static guards` | Paquet retiré (`package.json`, lockfile), ajouté à `FORBIDDEN_PACKAGES` et au témoin `j3b`, règle `SUPABASE_BUT_STORAGE` supprimée, `supabase-guards.test.ts` réécrit (plancher 9 → 11 au moins), `21` l. 80 ; `pnpm check` complet. |
| 02 | `chore(supabase): disable Supabase Storage S3 protocol (L2BS-4)` | `[storage.s3_protocol] enabled = false` (`config.toml` l. 137-138), poussé sur `staging` et constaté, clés S3 constatées absentes — **`I-4`**. |
| 03 | `ci: exclude storage-api from local Supabase stack in database and browser jobs` | Preuve locale, puis `storage-api` ajouté aux 2 `supabase start -x` (l. 238-240, 352) et 2 étapes de contrôle Storage retirées (l. 242-245, 382-384) ; push `01`–`03`, 5 jobs verts — **`I-4`** (ou repli `EC-R2C-1`, commit `docs`). |
| 04 | `docs(mvp): record staging Supabase Storage object drain and close L2BS-4` | Vidage des 3 compartiments par l'API REST, comptes avant/après, `staging:check` vert ; `L2BS-4` soldé (`21` §8 l. 176) ; runbooks : `config push` pour `[storage*]`, retour arrière après `R2C`, constat S3 à l'ouverture de `production`. |
| R | revue | `testeur` + `expert-cybersecurite`, plage `<parent de 01>..HEAD`, `I-4` sur `02` et `03`. |
| 05 | `chore(security): attest the end-of-R2C review` | Commit vide portant les deux lignes de l'invariant 9, après revue soldée. |

Ordre : `01`, `02`, `03` (push du lot), `04`, `R`, `05`, `C`.
