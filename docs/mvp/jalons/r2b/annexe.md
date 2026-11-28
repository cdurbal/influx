# Jalon R2B — annexe

## Tests
Identifiant dans le titre du `describe` ou du cas ; planchers relevés dans `apps/api/tests/case-floors.ts`, `apps/api/db-tests/case-floors.ts` et `apps/web/e2e/case-floors.ts`.
| Id | Niveau | Fichier | Prouve | Plancher mini | Ligne |
|---|---|---|---|---|---|
| R2B-T1 | unitaire | `apps/api/tests/storage-r2.test.ts` | `CA8`, `CA9`, `CA10`, `CA11`, `CA17` (`RG22`) : vecteur officiel AWS SigV4 au caractère près, `PUT`/`GET`/`DELETE` contre `startS3Double()`, `invalid_key` sans appel réseau, `412 PreconditionFailed` sur `If-None-Match: "*"`, annulation immédiate de flux > `1 Mio` / `8 Mio` avec et sans `Content-Length`, timeout `unavailable`, parseur `<Code>` borné à 8 Kio et `valuesFoundIn` = `[]` sur secrets/clés/URL | 14 | 01 |
| R2B-T2 | base + HTTP | `apps/api/db-tests/tm1-storage-purge.test.ts` | `CA7` (`L2GT-13`) : `storage_purge` sur `startS3Double()` couvrant les **3 compartiments** (`brand-logo`, `verification-evidence`, `portfolio`), idempotence sur `404`, rejeu sur `500` (`storage.remove_failed`), conservation des objets actifs | +3 | 02 |
| R2B-T3 | base + HTTP | `apps/api/db-tests/{profiles-brand-logo-route,profiles-portfolio-route,verification-evidence,verification-evidence-route}.test.ts` | `CA1`, `CA2`, `CA3`, `CA4`, `CA5`, `CA6`, `CA17` : dépôt/lecture/remplacement/suppression WebP sans EXIF (`T9.5`), réessai sur `503` (`CA4`), objet R2 manquant → `{ logo: null }` ou `404` sans `500` (`CA5`), `503 decision_blocked` en file 4/5 (`CA6`), `valuesFoundIn` (`D60`) | +6 (cumulé) | 02 |
| R2B-T4 | base + sécu | `apps/api/db-tests/t9-evidence-unreachable.test.ts` | `CA2`, `CA17` (`T9.2`, `T9.6`, `L2GT-12`) : inaccessibilité totale d'une pièce pour les marques, absence de `supabase`, `r2.cloudflarestorage.com`, `r2.dev` et `x-amz-` dans toutes les réponses membre et backoffice ; 5 suites SQL Cat. B intactes | +2 | 02 |
| R2B-T5 | unitaire | `apps/api/tests/staging-dataset-guards.test.ts` | `CA22` (`RG20`) : `stagingR2()` refuse `production`, `.eu.` et tout préfixe ≠ `influx-staging-` ; `--reupload-images` n'émet aucun appel GoTrue/DELETE compte et traite `412` en `skipped` | +5 | 03 |
| R2B-T6 | e2e | `apps/web/e2e/brand-profile.spec.ts` (+ 7 autres specs d'images et `recette-loaders.spec.ts`) | `CA1`–`CA5`, `CA24` (`RG24`) : objets écrits dans `s3-double:4111` sous préfixe `e2e-`, repli propre `LogoPlate` / carte lorsque l'objet est retiré de `s3-double` (`CA5`), zéro hôte R2 dans le DOM/réseau, 3 passes consécutives vertes | +2 | 04 |

**Budget e2e** (mesuré en CI) : **`+3 s` au plus** pour `04` (cumul lot ≤ `+5 s`). **Budget db** : chaque éclat `db` ≤ `7 min 30` (gain attendu sur l'éclat 2 grâce au remplacement des appels réseau Kong/`storage-api` par `startS3Double()` en mémoire).

## Critère de fin
- [ ] `R2B-T1` à `R2B-T6` verts ; aucun plancher `case-floors.ts` abaissé (`CA8`–`CA11`, `CA17`, `CA24`)
- [ ] `package.json` et `pnpm-lock.yaml` intacts (`@supabase/storage-js` encore présent pour rollback, aucun `@aws-sdk/*` ajouté)
- [x] Déploiement Railway `staging` (`api` et `worker`) vert et `staging:check` 100 % vert
  - 2026-11-28 : `api` et `worker` `SUCCESS` sur `0bd2493e` (12:55 UTC) ; `staging:check` : 16 contrôles `OK`.
- [x] Sur `staging`, `db:staging-fake-profiles -- --pool=<dir> --reupload-images` exécuté **2 fois de suite** : 1er passage peuple les logos des 50 marques et visuels des 100 créateurs sans croissance d'`outbox_events` ; 2e passage affiche `100 % skipped` (`412 PreconditionFailed` réel sur R2, `CA22`)
  - Un passage réel antérieur au correctif (16:52–16:58 UTC d'après `updated_at`, sortie non conservée) avait écrit 547 objets (`EC-R2B-3`).
  - Avec `934c09a5` : dry-run 589 `written`, 0 `failed` ; passage de 18:45 UTC : 42 `written`, 547 `skipped`, 0 `failed` ; passage de 19:02–19:18 UTC : **0 `written`, 589 `skipped`**, 0 `failed`.
  - Après les deux passages : les 50 logos et 539 visuels `approved` sont dans R2, conformes à la base (taille ; checksum pour les visuels) ; `outbox_events` : 117 avant et après.
- [ ] Sur `staging`, lecture/écriture/suppression vérifiées sur les 3 compartiments (`brand-logo`, `portfolio`, `verification-evidence` en file 4 avec `verification.evidence_viewed`) + exécution `storage_purge` (`remove_failed = 0`, `CA1`–`CA7`)
  - Constaté, poste opérateur (jeton `api` de `.env.local`, clés aléatoires retirées ensuite), sur chacun des 3 compartiments : écriture, second `PUT` en `412`, lecture à l'octet près, suppression, absence, seconde suppression sans erreur.
  - Constaté, `worker` déployé (son jeton) : ligne `brand_logo_objects` synthétique en `purging` sur une marque du seed, posée à 19:20 UTC ; passage `storage_purge` de 20:00:33 UTC : `claimed` 1, `removed` 1, `remove_failed` 0 ; ligne supprimée, objet absent de R2. 7 passages antérieurs depuis la bascule : `succeeded`, `claimed` 0.
  - Journaux Railway sur 8 h (`api` 1 136 lignes, `worker` 1 143) : aucun hôte R2, aucune signature SigV4, aucune clé d'objet, aucune valeur `R2_*`.
  - Les 8 visuels et 3 logos absents de R2 sont ceux de comptes hors seed, tous antérieurs au 2026-11-13 (`EC-R2B-2`).
  - **Reste à constater par les écrans** (session membre et backoffice, `23` §8.2 points 3 et 4) : lecture d'un logo et d'un visuel, pièce en file 4 avec `verification.evidence_viewed`, dépôt, remplacement et suppression d'un logo.
  - Relevé du 2026-11-28 à 20:29 UTC, après la réponse `F1` (recette déclarée validée) : depuis la bascule (12:55 UTC), 0 `verification.evidence_viewed`, aucune ligne de logo, de pièce ni de visuel créée ou mise en purge (hors ligne synthétique, supprimée) ; journaux d'`api` lus de 13:02 à 20:29 UTC (deux déploiements, `0bd2493e` puis `f6132554`) : hors `/health`, une seule requête, `GET /v1/bo/me` en `401`. Les points 3 et 4 n'ont donc aucune trace serveur sur `staging`.
  - Test par les écrans choisi ensuite par le fondateur (« C'est validé A »), sur `f6132554`, 20:30–20:39 UTC (journaux d'`api`, audit, base, R2) :
    - logo, compte de test hors seed : dépôt (`PUT` 200), suppression (`DELETE` 200, objet absent de R2, ligne en `purging`), nouveau dépôt (`PUT` 200, ligne `in_review`, objet dans R2), lu en file 1 (`200`, `queue.logo_read`) ;
    - son ancien logo actif du 2026-11-03, présent dans Supabase Storage et absent de R2 (`EC-R2B-2`) : espace marque `200` sans logo (`profiles.logo.object_missing`, 3 fois), file 1 `404` (`queue.logo.object_missing`), aucune `500` (`CA5`) ;
    - visuel : dépôt (`portfolio.deposited`, objet dans R2), lu dans l'espace créateur (`200`, 3 fois) ;
    - file 4 : une demande « Compte vérifié » par code, accordée ; **aucune pièce déposée** (0 ligne `evidence_files`, 0 `verification.evidence_viewed`) ;
    - non observés : pièce d'audience en file 4, visuel dans la recherche marque, visuel ouvert en file 2 ou 3, logo sur une campagne ouverte côté créateur ; purge de la ligne `purging` au passage horaire suivant.
- [x] Objets historiques de Supabase Storage sur `staging` vérifiés intacts (`CA23` : retour arrière vers `R2A` garanti sans perte)
  - `storage.objects` : 604 avant et après (`brand-logo` 53, `portfolio` 550, `verification-evidence` 1).
- [x] Validation `F1` du fondateur consignée dans `r2b/run.md`
  - 2026-11-28, mot pour mot : « oui aux 2. Je valide la recette » (les 2 questions : validation de R2, qui autorise `R2C` à vider les objets Supabase Storage de `staging` ; redépôt à la main des images des comptes hors seed).
- [ ] Diff vide sur `supabase/`, `packages/contracts/`, `packages/web-platform/`, `apps/web/src/`, `apps/backoffice/src/`
- [ ] Revue `R` (`testeur` + `expert-cybersecurite`) soldée ; `pnpm check` et `pnpm test:e2e` verts

## Écarts, décisions ouvertes, risques
- **EC-R2B-1 (`supabase-guards.test.ts:92` pendant la fenêtre de réversibilité)** : `supabase-guards.test.ts` assertait simultanément la présence de `@supabase/storage-js` dans `package.json` (`l. 80`) et son import par `src/platform/storage.ts` (`l. 93`). En `R2B-01`, l'assertion d'import passe à `[]` tandis que le paquet reste dans `package.json` jusqu'à `R2C-01`.
- **EC-R2B-2 (Comptes de démo manuels hors `seed-fake-profiles` sur `staging`)** : les éventuelles images déposées à la main avant `R2B` ne sont pas copiées depuis Supabase Storage (`23` §4.3). Grâce à `RG3` (`CA5`), leurs écrans affichent proprement l'état sans image (`LogoPlate` / retrait de carte) sans erreur `500` jusqu'à un nouveau dépôt.
- **EC-R2B-3 (premier passage réel de `--reupload-images`)** : 181 visuels, rendus avec un autre checksum que celui en base, sont repassés en `pending` (`T9.10`) et les 42 visuels de 8 comptes du seed que le générateur ne tire plus ont échoué. Correctif `934c09a5` : la décision antérieure est rétablie dans la même transaction, les comptes non reconnus sont rendus depuis une graine tirée de leur adresse. Le rétablissement a été éprouvé contre les triggers réels de `staging` dans une transaction annulée ; aucun cas `db-tests` ne le couvre (le cas unitaire vérifie la suite des requêtes). Les 181 lignes ont été rétablies par SQL de `staging` (D70) : même décideur, `decided_at = stored_at + 4 h`, `outbox_events` inchangé ; leurs `sla_due_at` et `escalate_at`, recalculés au passage en `pending`, restent tels (figés par trigger, sans effet sur un visuel `approved`). Les 181 et les 42 visuels rendus à nouveau peuvent différer de l'image restée dans Supabase Storage : après un retour arrière vers `R2A`, `storage.objects` servirait l'ancienne image.
- **À examiner en `R` (CI, run 46184307073)** : `e2e/verification-creator.spec.ts:423` a échoué au premier passage (axe `color-contrast` sur `.bg-action-primary-bg`, écran « audience, screen 2, fr, 375 ») puis passé à la relance ; cause non prouvée (analyse pendant la transition du bouton supposée). Railway, qui avait écarté les 4 déploiements (`CI check suite failed`), a été relancé à la main sur `f6132554` : 4 `SUCCESS`, `staging:check` vert.
- **Sécurité (`I-4`)** : aucun fichier déclencheur `I-4` n'est touché en `R2B` ; la revue `expert-cybersecurite` en `R` audite spécifiquement le signeur SigV4, le lecteur de flux borné et la réduction d'erreur XML (`D60`).
- **Risques et retour arrière** : en cas d'anomalie R2 découverte sur `staging` en `05` ou lors de `F1`, redéployer ensemble `api` et `worker` sur le commit de clôture de `R2A` restaure instantanément Supabase Storage avec 100 % des anciens objets intacts (`23` §8.3).

## Revue
