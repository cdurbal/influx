# Jalon R2C — annexe

## Tests
Identifiant dans le titre du `describe` ou du cas ; planchers en hausse seule (`apps/api/tests/case-floors.ts`, `apps/api/db-tests/case-floors.ts`).
| Id | Niveau | Fichier | Prouve | Plancher | Ligne |
|---|---|---|---|---|---|
| R2C-T1 | unitaire, garde | `apps/api/tests/supabase-guards.test.ts` (seul fichier qui exerce `FORBIDDEN_PACKAGES`) + témoin `test-witnesses/j3b/package.json.txt` | `CA14` (`RG12`) : `@supabase/storage-js` absent du dépôt et du lockfile, rejeté sur témoin (manifeste et ligne de lockfile) ; seul `@supabase/auth-js`, importé par `src/platform/supabase.ts` seul | 9 → 11 au moins | 01 |
| R2C-T2 | base (SQL) | `apps/api/db-tests/{profiles-brand-logo,profiles-portfolio,verification-evidence,t9-evidence-unreachable,creator-profile-door}.test.ts` | `CA18` (`RG16`) : 3 compartiments `public = false` et `influx_no_member_access` intacts, en CI sans `storage-api` (ou avec, repli) | inchangés (88, 18, 14, 19, existant) | 02, 03 |
| R2C-T3 | CI | `.github/workflows/ci.yml` | `CA25` (`RG25`) : preuve locale consignée, puis 2 éclats `db` et 3 éclats `e2e` verts sans `storage-api` | 5 jobs verts ; éclat `db` ≤ 7 min 30 | 03 |
| R2C-T4 | garde sécu | `packages/test-kit/scripts/check-security-review.ts` | `CA19` (`RG17`, `03` I-4) : `node packages/test-kit/scripts/check-security-review.ts <parent de 01> HEAD` sort en 0, `02` et `03` couverts par `05` | 0 commit R2C non couvert | 05 |

Correspondance de `R2C-T2` (`fix-1` ; suites inchangées, identifiant absent de leurs titres). Les deux volets SQL de `CA18` sont portés par les 4 premières ; son volet `config.toml` (`s3_protocol`) ne relève d'aucune suite : constats de la ligne `02` (§ Critère de fin), garde statique au constat R2CT-2.
- `profiles-brand-logo` (les deux volets) : cas « T9.1: no bucket is public, without exception » et « brand-logo is private, WebP only, 1 MiB at most (D80: the output of the re-encoding) » ; `describe` « 03 P10.6: nothing of Storage for anon and authenticated » (politiques sur `objects` et `buckets`, effet et mutation).
- `profiles-portfolio` (`portfolio` `public = false` seul) : cas « is private, WebP only, 8 MiB; 16 uploads and 64 MiB a day; 30 days of retention; the closed grid of RG79 ».
- `verification-evidence` (`verification-evidence` `public = false` et les 2 politiques) : cas « T9.1: private, WebP only, 8 MiB, under the restrictive policies, no influx role on storage; quotas 18 and 64 MiB ».
- `t9-evidence-unreachable` (`verification-evidence` et `portfolio` `public = false`, pas les politiques) : `describe` « T9.6-R influx_advertiser holds no right on `verification` nor on Storage », cas « holds nothing in the catalogue: schemas, relations, columns, sequences, functions, policies, default privileges, memberships » et « names the tables of L2G: no right of the advertiser nor of a role it reaches, no function of theirs names them, 42501, a private bucket ».
- `creator-profile-door` : **ne prouve pas `CA18`** (décision « a » du fondateur). Garde voisine, aucun droit sur Storage : cas « L3F-T3 gives the owner the object of an approved visual and the region, never public_ref nor Storage; the brand reaches neither the openings, the visuals nor the helpers (42501) ».

**Budget e2e** : **0 s** d'ajout ; gain attendu sur l'attente de la pile (étape « Wait for the local Supabase stack ») et l'éclat `db`, mesuré en `03` (avant/après, run cité).

## Critère de fin
- [ ] `R2C-T1` vert, `pnpm check` complet exécuté en `01` (`CA14`)
- [ ] `[storage.s3_protocol] enabled = false` commité et poussé sur `staging`, second `config push` sans diff ; clés S3 constatées absentes, ou réserve `EC-R2C-3` (`CA18`)
  - Constats `staging`, 2026-11-29, heures UTC (ligne `02`, CLI `supabase` 2.122.0, projet lié égal à celui de `.env.local`, marqueur `influx_staging`) :
    - 08:13, avant : `staging:check` vert. `config diff` avant modification : 2 écarts, tous deux sur `db.pooler` (`EC-R2C-02-1`), aucun sur Storage. Après modification : un seul écart de plus, `storage.s3_protocol.enabled` (local `false`, distant `true`).
    - 08:13, `config push` sans réponse (aucune écriture) : API, base et Auth « up to date » ; une seule écriture proposée, Storage, `storage.s3_protocol.enabled`.
    - 08:14, `config push`, cette seule invite confirmée. Second passage à 08:14 : « Remote Storage config is up to date », aucune écriture proposée. `config diff` : plus aucun écart Storage ; restent les 2 écarts `db.pooler`. `staging:check` vert à 08:14.
    - Clés d'accès S3 : **non constatées**, réserve `EC-R2C-3` activée. La spécification publique de l'API de gestion (116 chemins) n'a, pour Storage, que `config/storage` et `storage/buckets`, et la CLI ne les liste pas. **Fondateur :** au tableau de bord du projet `staging`, Storage, réglages S3, constater que la liste des clés d'accès est vide (sinon les supprimer).
- [x] Preuve locale consignée (commandes, migrations `0001`..`0334`, suite `test:db`) ; CI 100 % verte sur le push de `03` (`CA25`) — ou repli `EC-R2C-1` motivé
  - Preuve locale verte, 2026-11-29, heures UTC (ligne `03`, CLI `supabase` 2.122.0, GoTrue `v2.197.0`, aucun processus Node ni client de la pile avant l'arrêt) ; repli `EC-R2C-1` non activé :
    - 08:21 : `pnpm exec supabase stop`, puis `pnpm exec supabase start -x realtime,imgproxy,postgrest,postgres-meta,studio,edge-runtime,logflare,vector,supavisor,storage-api` : 4 conteneurs (base, Auth, passerelle, Mailpit), aucun conteneur Storage, `/storage/v1/status` en 503.
    - 08:22 : `pnpm exec supabase db reset` (seed activé, volume de la base recréé) : code 0, 144 migrations, dernière `0334` ; la CLI signale `no files matched pattern: supabase/seed.sql` (fichier absent du dépôt). Puis `pnpm db:role-passwords` : code 0.
    - 08:23 à 08:34 : `pnpm --filter @influx/api test:db --reporter=dot` : 151 fichiers et 3 960 cas verts, planchers atteints (707 s).
    - Constat : le schéma `storage` est tout de même migré à la création de la base (`storage.migrations` : 73 lignes, horodatées après la recréation du volume) ; les 3 compartiments `public = false` et les 2 politiques `influx_no_member_access` sont là. D'où des migrations `0204` à `0242` inchangées. L'image `storage-api` peut donc encore être téléchargée en CI : gain à mesurer.
    - Pile habituelle relancée ensuite (avec `storage-api`) ; base locale reconstruite, sans comptes de démonstration (`pnpm db:demo-accounts`).
  - CI, avant (run `46193296743`) : « Wait for the local Supabase stack » 52, 24 et 30 s (`e2e` 1/3 à 3/3) ; démarrage de la pile des éclats `db` 55 et 68 s ; éclats `db` 264 et 313 s.
  - CI, après : run `46243677679` sur `52867aa4` (push `01`-`03`), tous les jobs lancés verts (« Migrate staging » compris, « Migrate production » ignoré) ; Railway `api` et `worker` `SUCCESS` sur `52867aa4`. « Wait for the local Supabase stack » 76, 40 et 42 s (`e2e` 1/3 à 3/3) ; démarrage de la pile des éclats `db` 114 et 139 s ; éclats `db` 363 et 329 s (sous 7 min 30).
  - L'image `storage-api` (`v1.84.19`) est **encore téléchargée** sur les 5 jobs : `-x` retire le conteneur, pas le téléchargement, que la CLI fait désormais pendant « Initialising schema », après celui de `realtime` (avant : `storage-api` tiré avant « Starting database », constaté sur les 2 éclats `db`). **Aucun gain constaté** (`EC-R2C-04-1`).
- [x] `staging` : `storage.objects` = `0`, `storage.buckets` = `brand-logo`, `verification-evidence`, `portfolio`, tous `public = false` (`CA23`)
  - Constats `staging`, 2026-11-29, heures UTC (ligne `04`, `F1` acquise) ; hôte de l'API REST égal au projet de la connexion qui porte le marqueur `influx_staging` :
    - 08:48 : `staging:check` vert (16 contrôles `OK`).
    - 08:49, avant, SQL en lecture seule : `storage.objects` = 604 (`brand-logo` 53, `portfolio` 550, `verification-evidence` 1), égal au relevé de `R2B` ; 3 compartiments, tous `public = false`.
    - 08:50:15 : l'API REST liste ces 3 seuls compartiments ; un seul passage `POST /storage/v1/bucket/<id>/empty` sur chacun : trois `200`, « Empty bucket has been queued. Completion may take up to an hour. ». Aucun `DELETE` SQL, aucune suppression objet par objet (`EC-R2C-2`).
    - Après : à 08:50:15-17, 50 restants (`portfolio` seul) ; à 08:50:21-23, `storage.objects` = 0 (0 dans chacun des 3) ; les 3 compartiments restent, `public = false`.
    - Les objets que `R2B` n'avait pas copiés dans R2 (dont les images de comptes hors seed, `EC-R2B-2`) ne sont plus récupérables ; redépôt à la main accepté avec `F1`.
- [x] `staging:check` vert et une image du seed relue par l'API après le vidage (R2 intact)
  - 2026-11-29 : `staging:check` vert à 08:50:30-40 (16 contrôles `OK`). Un logo `active` et un visuel `approved` du seed, lus dans R2 avant (08:49) puis après (08:50:43) le vidage, par l'adaptateur d'`api` (`createObjectStore`, jeton `api`) depuis le poste opérateur (`EC-R2C-04-2`) : logo de 10 532 octets et visuel de 92 780 octets, WebP, taille égale à la base, checksum du visuel égal ; `/health` de `web` en `200`.
- [ ] Portes `production` relues : `21` §5.8 l. 115 et `runbooks/production.md` §0 l. 70-82 complètes, constat S3 ajouté à §7 (`CA20`)
- [ ] Revue `R` soldée ; `05` posé ; `R2C-T4` vert (`CA19`)
- [ ] Clôture : `lot3ter-plan.md`, `r2c-fiche.md`, `r2c/` archivés ; ligne de clôture du Lot 3ter dans `21` §8 et §0 l. 20 ; `INDEX.md` régénéré

## Écarts, décisions ouvertes, risques
- **EC-R2C-1 (repli si `db reset` échoue sans `storage-api`)** : `0204`, `0223`, `0242` insèrent dans `storage.buckets (…, file_size_limit, allowed_mime_types)`, `0204` pose des politiques sur `storage.objects`, `0213` lit ses droits. Si l'image `supabase/postgres` ne porte ces colonnes qu'après les migrations internes de `storage-api`, la preuve locale échoue : `storage-api` reste dans `ci.yml` (inutilisé par `apps/api`), `03` devient `docs(mvp): keep storage-api in the CI stack (EC-R2C-1)` avec le message d'erreur exact, `21` l. 61 corrigée.
- **Seed en CI** : la CI lance `supabase db reset` **avec** seed (`config.toml` l. 75-80, `seed.sql`) ; la preuve locale rejoue cette commande exacte, pas seulement `--no-seed` (`23` `RG25`).
- **EC-R2C-2 (pas de `DELETE` SQL)** : `storage.objects` et `storage.buckets` sont protégés par trigger ; `04` passe par `POST /storage/v1/bucket/<id>/empty` (garde le compartiment), à défaut par liste puis `DELETE /storage/v1/object/<id>` par lots, clé secrète de `staging` lue dans `.env.local` sans affichage.
- **EC-R2C-3 (constat des clés S3, `L2BS-4`)** : si l'API de gestion ne permet pas à l'agent de lister les clés d'accès S3 du projet, réserve écrite pour le fondateur (un coup d'œil au tableau de bord), sans arrêt : protocole coupé, toute clé est inopérante.
- **EC-R2C-02-1 (pooler, antérieur à R2C)** : `db.pooler.default_pool_size` (dépôt 20, `staging` 15) et `max_client_conn` (100, 200) diffèrent ; `config push` n'a pas de champ pour ces deux réglages et ne les pousse pas (tableau de bord seulement). Inchangés ; « sans diff » s'entend de l'écriture proposée par `config push`, `config diff` les affiche toujours.
- **EC-R2C-04-1 (gain CI non constaté)** : le « Budget e2e » attendait un gain ; le run « après » est plus lent (attente `e2e`, démarrage et éclats `db`). Un seul run de chaque côté : sur 3 jobs « après » sur 5, `public.ecr.aws` a fait relancer des téléchargements d'images (repli sur `ghcr.io`) ; les 2 autres (`e2e` 2/3 et 3/3, 40 et 42 s contre 24 et 30) n'ont aucune relance. Part de chaque cause non isolée. `CA25` est tenu (5 jobs verts) ; `ci.yml` inchangé.
- **EC-R2C-04-2 (relecture par l'adaptateur)** : les images ne sont pas relues par une route de l'`api` déployée, qui exige une session membre ouverte par un code envoyé par e-mail ; la lecture par les écrans reste à la recette des écrans refondus (réserve de `R2B`).
- **EC-R2C-04-3 (re-seed après retour arrière)** : `--reupload-images` vient de `R2B` ; après son revert, le re-seed vers Supabase demande de reprendre le script (`23` §8.3 le suppose disponible). En production, aucun re-seed (aucune donnée de test) : `production.md` §8 le dit.
- **`I-4`** : actif (`02`, `03`) ; `87a52036` (RUC) reste à attester par la revue RUC, hors R2C.
- **Retour arrière** : après `04`, revenir à Supabase Storage exige le `git revert` de `R2C` et `R2B` puis un re-seed vers Supabase (`23` §8.3) ; accepté par `F1`. Les 181 + 42 visuels rendus à nouveau en `R2B` (`EC-R2B-3`) n'existent plus que dans R2.

## Revue
Passe R (`d5236311..ab1145e6`, `01` à `04`) : R2CT bloquant 0, jalon 1, avant production 3, plus tard 1 ; R2CS bloquant 0, jalon 0, avant production 3, plus tard 3. `I-4` : avis favorable sur `83f03407` (`02`) et `52867aa4` (`03`), à couvrir en `05`. Jalon : ligne `fix-1` (R2CT-1) de `run.md`.
- R2CT-1, jalon (`fix-1`) : `apps/api/tests/supabase-guards.test.ts:71,87,101` (aussi l. 50, témoin, et l. 128, imports) : `R2C-T1` n'est dans aucun titre, alors que § Tests l'exige (« Identifiant dans le titre du `describe` ou du cas »). Correctif : préfixer par `R2C-T1:` le `describe` l. 101 et les cas l. 71 et 87, sans toucher aux assertions ni au plancher (11). Les 5 suites de `R2C-T2` ne sont pas modifiées : leur correspondance est notée au § Tests. Preuve : ce fichier de test, puis `pnpm check:fast`. Pas d'`I-4`. **Soldé (`fix-1`).**
- R2CT-2, avant production : `supabase/config.toml:136-138`, aucun test ne fige `[storage.s3_protocol] enabled = false` → cas statique qui échoue si la valeur redevient `true`.
- R2CT-3, avant production : `docs/mvp/runbooks/production.md:134-139,381` ne parlent que d'Auth alors que `config push` porte aussi Storage → aligner sur `staging.md` §1 point 3.
- R2CT-4, avant production : `docs/mvp/21-plan-de-developpement.md:176`, le contrôle des clés S3 (`EC-R2C-3`) est noyé dans une ligne « Soldé » → à la clôture, réserve ouverte distincte en `21` §8.
- R2CT-5, plus tard : `apps/api/tests/supabase-guards.test.ts:102-111`, la liste `@supabase/*` ne lit que les `dependencies` → couvrir les 4 sections.
- R2CS-1, avant production : `docs/mvp/runbooks/staging.md:306-308` et `production.md:440-442`, le retour arrière prescrit un revert de R2C entier, qui remettrait `s3_protocol` à `true` et rouvrirait `L2BS-4` au prochain `config push` → le revert exclut `83f03407`. **Soldé (`fix-1`).**
- R2CS-2, avant production : `21:176`, `L2BS-4` « Soldé » alors que le constat d'absence de clé S3 sur `staging` reste au fondateur → « soldé sous réserve `EC-R2C-3` », ligne gardée au reliquat.
- R2CS-3, avant production : `production.md:132` (§1 pt 5) et `:381` (§6 pt 7), `config push` décrit comme « Réglages Auth » seulement → citer `[storage*]` parmi les écritures attendues.
- R2CS-4, plus tard : `packages/test-kit/src/static/forbidden-packages.ts:10-14`, liste noire → liste blanche des `@supabase/*` admis dans le lockfile (`auth-js`, `cli-*`).
- R2CS-5, plus tard : `packages/test-kit/scripts/check-security-review.ts:59-79`, `I-4` ne couvre ni `forbidden-packages.ts` ni les `eslint.config.mjs` → les ajouter à `SECURITY_FILES`.
- R2CS-6, plus tard : `production.md:140` (antérieur à R2C), ref du projet `staging` en clair → `<ref-staging>`.
