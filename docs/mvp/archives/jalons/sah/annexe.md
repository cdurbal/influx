# Jalon SAH — annexe

## Tests
| ID | Niveau | Fichier *(nouveau sauf mention)* | Ce qu'il prouve | Plancher |
|---|---|---|---|---|
| `SAH-T1` | Base | `apps/api/db-tests/profiles-creator-preview-route.test.ts` *(étendu)* | L'aperçu porte les scores de Couche A du seul compte de la session, égaux à ceux du profil ouvert ; signal `T6` ouvert : note de Couche A, pas la provisoire (`SAFS-2`) ; aucun autre compte lisible (T14). | +4 |
| `SAH-T2` | Unitaire | `apps/api/tests/tm11-identifying-fields.test.ts`, `packages/contracts/tests/*` *(étendus)* | Contrat de l'aperçu strict ; `scores` du profil ouvert obligatoire ; aucun champ brut accepté. | +3 |
| `SAH-T3` | Unitaire | `apps/web/tests/frozen-keys.test.ts` + parité | Clés gelées inchangées ; chaque clé de `sah/textes.md` en FR et en EN. | inchangé ; parité verte |
| `SAH-T4` | Unitaire | `apps/web/tests/score-display-view.test.ts` | États `computed`, `partial`, `stale`, `insufficient_data`, `unverified` ; confiance et période toujours jointes ; codes traduits dans l'ordre servi ; aucun 0 pour `null`. | ≥ 12 |
| `SAH-T5` | Unitaire | `apps/web/tests/creator-scores-view.test.ts` | Vue créateur : formats (vidéos longues, Shorts), `T1`–`T6`, conseils ; chargement, erreur, session perdue. | ≥ 10 |
| `SAH-T6` | Unitaire | `apps/web/tests/creator-search-view.test.ts` *(étendu)* | Profil ouvert : un réseau (pas de global), deux réseaux (global après), disparité ; ni format, ni point, ni conseil. | +5 (43 → ≥ 48) |
| `SAH-T7` | Unitaire | `apps/web/tests/creator-preview-view.test.ts` *(étendu)* | « Avant » = scores servis par l'aperçu ; « après » selon `sah/donnees.md`. | +4 (36 → ≥ 40) |
| `SAH-E1` | E2E | `apps/web/e2e/social-double.spec.ts` *(étendu)* | Un tour de synchro puis un tour de calcul écrivent un Trust et un Performance par format. | +1 cas, ≤ 2 s |
| `SAH-E2` | E2E | `apps/web/e2e/social-scores-screens.spec.ts` | `axe` FR/EN et ordre des titres : espace créateur (calculé, pas encore calculable), profil ouvert marque (un réseau), aperçu ; échec avec réessai puis vide, session perdue (401) de « Mes scores ». | ≥ 4 cas, ≤ 13 s |
| `SAH-E3` | E2E | `apps/web/e2e/social-scores-journey.spec.ts` | Synchro → calcul → lecture créateur (formats, conseils) → marque (note, confiance, codes, zéro chiffre brut, aucune fuite sur la carte). | ≥ 2 cas, ≤ 8 s |

- **Budget E2E :** plafonds `SAH-E1` 2 s, `SAH-E2` 13 s (relevé par `fix-5` : 12,8 s mesurés pour quatre cas, `SAH-E1` 0,7 s + `SAH-E3` 5,2 s, soit 18,7 s ≤ 20 s), `SAH-E3` 8 s ; **total ≤ 20 s pour le jalon** ; mesuré par `node packages/test-kit/scripts/sum-e2e-durations.ts`, trois passes du projet `social` (nouveaux fichiers ajoutés à son motif dans `playwright.config.ts`).
- **Planchers :** `apps/web/tests/case-floors.ts`, `apps/web/e2e/case-floors.ts`, `apps/api/db-tests/case-floors.ts`, `apps/api/tests/case-floors.ts` relevés par la ligne qui ajoute les cas ; aucun plancher baissé.
- **Base :** ligne 03 seulement : `test:db` du domaine (`profiles-creator-preview-route`, `social-scoring`) ; **toute la suite base** si elle pose une migration ou un `GRANT`.

## Critère de fin
- [x] `sah/donnees.md`, `sah/modele.md`, `sah/textes.md` commités (01, 02) ; neuf commits aux titres exacts — preuve : SHA. — SHA `ec86d63c`, `a8fd04b2` ; code `33e2e3be`, `94b1dbaa`, `962a337f`, `83a46b9f`, `48a83b54`, `71885bfd`, `b806df8e`, `30fb9e11`, `a2b31464`
- [x] `pnpm check:fast` vert à chaque commit de code ; spec de l'écran verte à chaque commit d'écran ; `pnpm check` puis `pnpm test:e2e` en clôture — preuve : verdicts `J run`. — `pnpm check` 2027-01-01 : typecheck, build, artefacts, unitaires (web 2129, api 2666, domain 515, contracts 249, test-kit 331, backoffice 1012) et base 5218/5218 verts ; `format:check` et `lint` ne signalent que `CLAUDE.local.md` et `playwright.local.config.ts` (non versionnés) ; e2e locale (config locale) 428 cas, seul rouge réel corrigé par `cc8d706d` (h4 en Manrope, vidage de l'arriéré de scores)
- [x] `SAH-T1` à `SAH-T7`, `SAH-E1` à `SAH-E3` à leur plancher — preuve : noms de cas, `check-case-floors`. — noms de cas `SAH-T*`, `SAH-E1` à `SAH-E3` (+ `SAHT-1`) ; `check-case-floors` web et e2e : planchers tenus
- [x] Scores conformes `D34`, `D117`, `D122` ; `PhotoCard.tsx` et carte intactes (`git diff` vide) — preuve : `SAH-T6`, `SAH-E3`. — `SAH-T6`, `SAH-E3` verts ; `git diff 6877cd66^ HEAD -- apps/web/src/components/**/PhotoCard.tsx` vide
- [x] Budget e2e ≤ 20 s — preuve : `sum-e2e-durations.ts`, trois passes. — `sum-e2e-durations.ts`, trois passes : `SAH-E1` 0,7 s + `SAH-E2` 11,1 s (4 cas) + `SAH-E3` 4,8 s = 16,7 s
- [x] Nouveaux libellés listés pour le juriste (`sah/textes.md` § Porte juriste ; `SAF-D34` mis à jour en `21` §8). — `sah/textes.md` § Porte juriste ; `SAF-D34` et `SAH-AVANT-PROD` de `21` §8
- [x] Revue soldée (0 bloquant, 0 jalon ouvert) ; remise `SA-3` écrite (`docs/ai/livraison-sa-3.md`). — `fix-1` à `fix-6` ; attestation du commit de clôture ; `docs/ai/livraison-sa-3.md`

## Écarts, décisions ouvertes, risques
- **`EC-SAH-0`** : `main` et base locale, comme SAE à SAG (`CLAUDE.local.md`).
- **`EC-SAH-1` (Couche I côté marque)** : `sag/modele.md` §8 renvoie la Couche I à SAH, mais aucun écran marque ne lit une vue révélée (`creatorProjectionAfterSchema` n'est lu que par l'aperçu) et le plan borne la marque au profil ouvert (`D122`). SAH ne sert aucune Couche I à la marque ; `layerIScoreSchema` reste inutilisé jusqu'à un écran révélé (reliquat `21` §8).
- **`EC-SAH-2` (aperçu)** : le rôle créateur n'a aucun droit sur les colonnes de scores (`0461` l. 233-242) et la vue créateur porte la déduction provisoire (`SAFS-2`) : un aperçu fidèle exige une source serveur. Le plan ne prévoit ni route ni migration : la ligne 01 tranche, la ligne 03 livre (I-4 si un droit change).
- **`EC-SAH-3` (découpage)** : plan à 7 commits ; +2 arbitrages (01, 02), +1 commit serveur (03), preuves scindées (09 à 11) : 9 commits.
- **`EC-SAH-4` (leviers chiffrés)** : « 3 vidéos restantes avant calcul » (`08` l. 145) exige `contentCount`, propre au backoffice ; le créateur lit les seuls `advice.*`. Un compteur = route : hors jalon.
- **`SAEU-5`** : phrase sans identifiant technique (`channelOf`) reportée de SAF ; la ligne 02 l'écrit, la ligne 06 l'applique.
- **`EC-SAG-08-1`** : `scores` du profil ouvert devient obligatoire à la ligne 07 (le serveur le sert toujours).
- **`D34`, `D117`** : libellés et amendement `SAFS-2` à la porte juriste ; avis `product-owner` et `expert-conformite-rgpd` avant `production` (`SAG-AVANT-PROD`).
- **`SAGS-2`** (composite mêlant une ligne non listée) : avant production, hors écran ; l'écran affiche le composite tel que servi.

## Revue
Constats `expert-ux` (ligne U, 2027-01-01, commits 05 à 08, `962a337f..71885bfd`) : 0 bloquant, 4 jalon (`fix-1` à `fix-4`, validés par le fondateur le 2027-01-01), 6 avant production, 3 plus tard.

| Id | Gravité | Constat | Sort |
|---|---|---|---|
| `SAHU-1` | jalon | « Confiance » a deux sens sur une même jauge : le score (`kind.trust`, « Score de confiance ») et le niveau de fiabilité des données (`creatorSearch.scores.confidence.{high,medium,low}`, « Confiance élevée » sous un Trust de 40, `fr/creator-search.json` l. 447-450) ; `creatorProfile.scores.points.title` dit « Trust Score » en FR (`fr/creator-profile.json` l. 828). Scénario : une marque lit « Score de confiance 40 · Confiance élevée » et n'y comprend rien en 10 s | `fix-1` : FR « Fiabilité élevée / moyenne / faible », EN « High / Medium / Low reliability » ; `points.title` FR « Détail du score de confiance » ; `sah/textes.md`, `modele.md`, `SAH-T3` (aucun libellé de fiabilité ne dit « confiance ») et `SAH-E3` à jour ; libellés à la porte juriste `D34` |
| `SAHU-2` | jalon | La période n'est lisible qu'à l'ouverture de l'`InfoTip` (`score-display-view.ts` l. 156-165, `ScoreGauge.tsx` l. 106-110). Scénario : au doigt, la note se lit sans sa période, contre `D117` (note toujours datée) | `fix-2` : `scoreTextsOf` rend `period`, texte ou `null` (clé `scores.period`, FR/EN), une ligne `text-sm text-text-secondary` sous la note ; le tip ne garde que la phrase de fiabilité ; +1 cas `SAH-T4` |
| `SAHU-3` | jalon | Dans `NetworkCard` (`CreatorScoresSection.tsx` l. 133-150), les conseils viennent après les formats et les six points ; « Mes scores » est en bas de « Mes réseaux » (`VerificationHubScreen.tsx` l. 318), sans accès depuis le haut. Scénario : sur 360 px, le créateur ne voit jamais quoi faire pour progresser | `fix-3` : conseils juste après la paire Trust/Performance ; lien « Voir mes scores » vers `#scores` en tête de « Mes réseaux » quand au moins un réseau est listé |
| `SAHU-4` | jalon | Le score global porte deux fois son nom : le `h3` de sa carte (`CreatorScoresSection.tsx` l. 235-237, `ProfileBody.tsx` l. 648) puis le `<p>` du libellé de `ScoreGauge` (l. 75). Scénario : « Score global » lu deux fois de suite, au lecteur d'écran comme à l'œil | `fix-4` : aucun `<p>` de libellé pour `kind === "global"`, le `h3` nomme la carte ; décidé dans la vue pure, +1 cas `SAH-T4` |
| `SAHU-5` | avant production | « Calculé » en sarcelle (ton `success`) même pour 12/100 : lu comme un bon score | Ton neutre pour `computed` (`score-display-view.ts` l. 60, `modele.md` §2) |
| `SAHU-6` | avant production | « Non vérifié » partage l'icône de « Partiel » (`circle-dashed`) | Icône propre du catalogue (`icons.ts`) |
| `SAHU-7` | avant production | Les `trustPoints` restent affichés sous un Trust `null` (« 0 sur X »), contre l'esprit de `D120` | Pas de détail des points sans note, ou phrase de statut |
| `SAHU-8` | avant production | Formats et points dépliés sur mobile : la carte dépasse plusieurs écrans | `<details>` sous `md`, dépliés dès `md` |
| `SAHU-9` | avant production | L'échec de chargement de « Mes scores » n'est pas annoncé (`Notice announce={false}`, l. 88) | `announce` vrai pour `failed` |
| `SAHU-10` | avant production | `scores.note` ouvre sur un souci interne (« ne changent pas l'ordre de la recherche ») | Réécrire, porte juriste `D34` |
| `SAHU-11` | plus tard | Deux `InfoTip` de même nom accessible (Trust et Performance, même mot de fiabilité) | Nom distinct, joint au `kind` |
| `SAHU-12` | plus tard | `differs` affiché sans vérification en cours | Seulement si le serveur signale une vérification en cours |
| `SAHU-13` | plus tard | EN `in_line_with_peers` non harmonisé (« Visibility in line with peers » / « Engagement in line with its peers ») | Une seule tournure |

Revue groupée `testeur` et `expert-cybersecurite` (ligne R, 2027-01-01, `33e2e3be..d021cf67`) : 0 bloquant, 2 jalon (`fix-5`, `fix-6`, à valider), 7 avant production, 5 plus tard.

| Id | Gravité | Constat | Sort |
|---|---|---|---|
| `SAHT-1` | jalon | Les états « échec avec réessai », « session perdue » et « aucun score » de « Mes scores » ne sont prouvés par aucun test (`use-social-scores.ts` l. 29-60, `CreatorScoresSection.tsx` l. 63-90, `data-scores-failed`, `data-scores-empty`). Scénario : une régression de « Réessayer », du renvoi hors session ou du vide passe la CI | `fix-5` : deux cas dans `social-scores-screens.spec.ts` (`page.route` sur `/api/v1/me/social/scores`, panne seule) : abandon → échec → levée → « Réessayer » → vide (compte sans ligne listée) ; 401 → page de session terminée ; plancher 2 → 4 ; plafond `SAH-E2` surveillé (`SAHT-6`) |
| `SAHS-1` | jalon | Le format d'attestation de `cloture.md` l. 6 est rejeté par `check-security-review.ts` (l. 48-50 : le marqueur simple doit accompagner la ligne `covers`). Scénario : le commit de clôture porte une attestation malformée, `33e2e3be` et `c072f653` (I-4) restent non attestés | `fix-6` (documentation seule) : `cloture.md` étapes 3 et 9, deux lignes `security-reviewed: 2027-01-01` et `… covers <SHA>`, script lancé avant le push |
| `SAHS-2` | avant production | Contrôle I-4 en retard : 46 commits non attestés dont 10 introuvables ; cause aussi dans `.claude/skills/jalon-prepare/SKILL.md` l. 88 | Arbitrage `architecte` et fondateur |
| `SAHS-3` | avant production | Libellé `variation_under_review` affirmé à la marque seulement après sanction | Arbitrage `product-owner` et juriste (`D34`) |
| `SAHT-2` | avant production | Un run instable unique de `global-setup.ts:41` sur `/v1/status` | À surveiller, cause à établir |
| `SAHT-3` | avant production | CI non éprouvée sur la plage | `pnpm check` puis `pnpm test:e2e` complets avant le push (clôture, étape 2) |
| `SAHT-4` | avant production | Score global à deux réseaux non prouvé en e2e | Un parcours à deux réseaux |
| `SAHT-5` | avant production | `scores` obligatoire au contrat du profil ouvert | Déployer l'API avant le web (runbook) |
| `SAHT-6` | avant production | Plafond `SAH-E2` presque atteint (9,4 s sur 10 s) | Plafond relevé à 13 s par `fix-5` (total 18,7 s sur 20 s) ; à resuivre à la clôture |
| `SAHS-4` | plus tard | e2e marque sur le JSON du relais | — |
| `SAHS-5` | plus tard | `SAHU-12` : indicateur seulement depuis `GET /v1/me/social/scores` | — |
| `SAHS-6` | plus tard | `creator_open_scores` doit rester `SECURITY INVOKER` | Ne jamais retirer `SAH-T1` T14 |
| `SAHT-7` | plus tard | `axe` sur l'onglet « après » de l'aperçu | — |
| `SAHT-8` | plus tard | Planchers de la suite base | À relever à la clôture |
