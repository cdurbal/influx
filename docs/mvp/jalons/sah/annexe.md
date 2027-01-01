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
| `SAH-E2` | E2E | `apps/web/e2e/social-scores-screens.spec.ts` | `axe` FR/EN et ordre des titres : espace créateur (calculé, pas encore calculable), profil ouvert marque (un réseau), aperçu. | ≥ 2 cas, ≤ 10 s |
| `SAH-E3` | E2E | `apps/web/e2e/social-scores-journey.spec.ts` | Synchro → calcul → lecture créateur (formats, conseils) → marque (note, confiance, codes, zéro chiffre brut, aucune fuite sur la carte). | ≥ 2 cas, ≤ 8 s |

- **Budget E2E :** plafonds `SAH-E1` 2 s, `SAH-E2` 10 s, `SAH-E3` 8 s ; **total ≤ 20 s pour le jalon** ; mesuré par `node packages/test-kit/scripts/sum-e2e-durations.ts`, trois passes du projet `social` (nouveaux fichiers ajoutés à son motif dans `playwright.config.ts`).
- **Planchers :** `apps/web/tests/case-floors.ts`, `apps/web/e2e/case-floors.ts`, `apps/api/db-tests/case-floors.ts`, `apps/api/tests/case-floors.ts` relevés par la ligne qui ajoute les cas ; aucun plancher baissé.
- **Base :** ligne 03 seulement : `test:db` du domaine (`profiles-creator-preview-route`, `social-scoring`) ; **toute la suite base** si elle pose une migration ou un `GRANT`.

## Critère de fin
- [ ] `sah/donnees.md`, `sah/modele.md`, `sah/textes.md` commités (01, 02) ; neuf commits aux titres exacts — preuve : SHA.
- [ ] `pnpm check:fast` vert à chaque commit de code ; spec de l'écran verte à chaque commit d'écran ; `pnpm check` puis `pnpm test:e2e` en clôture — preuve : verdicts `J run`.
- [ ] `SAH-T1` à `SAH-T7`, `SAH-E1` à `SAH-E3` à leur plancher — preuve : noms de cas, `check-case-floors`.
- [ ] Scores conformes `D34`, `D117`, `D122` ; `PhotoCard.tsx` et carte intactes (`git diff` vide) — preuve : `SAH-T6`, `SAH-E3`.
- [ ] Budget e2e ≤ 20 s — preuve : `sum-e2e-durations.ts`, trois passes.
- [ ] Nouveaux libellés listés pour le juriste (`sah/textes.md` § Porte juriste ; `SAF-D34` mis à jour en `21` §8).
- [ ] Revue soldée (0 bloquant, 0 jalon ouvert) ; remise `SA-3` écrite (`docs/ai/livraison-sa-3.md`).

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
