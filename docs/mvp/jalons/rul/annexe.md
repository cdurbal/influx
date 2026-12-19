# Jalon RUL — annexe

## Tests
`RUL-Tn` : cas propres au jalon. Les identifiants `E..-T..` des fiches restent ceux de leurs jalons ; 05 les relit.

| Id | Niveau | Commit | Ce qu'il prouve |
|---|---|---|---|
| RUL-T1 | statique | 01 | G-RU : un module par composant ; aucun nom de gauche de `02b` §4 hors de sa cible ; cas négatif |
| RUL-T2 | statique | 01 | Aucune clé de `messages/{fr,en}` sans lecteur ; parité FR/EN ; cas négatif |
| RUL-T3 | visuel | 02 | Couples N1 à N3 de `proto-recherche` (3), `-profil-anonyme` (3), `-selections` (6, sans `cible-equipe`), `-apercu` (4) |
| RUL-T4 | visuel | 03 | Couples de `proto-compte` (`email-codes`, `email-fait`, `donnees`, `supprimer`), `proto-profil` (`modif-1`, `-2`, `-4`, `-5`), `proto-profil-marque` (`modif-1`, `-3`), `proto-entree` (`email-createur`) |
| RUL-T5 | unitaire | 03 | Les 147 états : chacun dans un couple ou dans `NON_RECETTABLE` ; aucune entrée périmée (cas négatif) |
| RUL-T6 | visuel, axe | 04 | axe 0 par état recettable, aux largeurs de l'invariant 9 : passe de chaque couple de `visual/app.spec.ts` (local), sans cas neuf en CI |
| RUL-T7 | e2e, unitaire | 04 | AN-1 (mouvement réduit), AN-2 (table des 33 lignes de `04` §3 vers le cas qui lit durée, courbe, propriété ; cas neufs : lignes 18, 25, 26, 27), AN-4 statique (`tests/motion-acceptance.test.ts`) |
| RUL-T8 | e2e, visuel | 04 | 320 et 1 024 : aucun défilement horizontal de page, sur chaque couple (local) et sur les quatre écrans de `reflow-keyboard.spec.ts` ; clavier : un parcours par espace, focus jamais couvert |
| RUL-T9 | relecture | 05 | Table `CA` → test des 78 écrans : chaque `CA` prouvé nommé ; les autres avec leur raison |

**Planchers** : `app-case-floors.ts` 111 → 111 + couples de 02 et 03 ; `case-floors.ts` relevé pour les specs que 04 étend.
**Budget e2e** (CI, shards « Browser journeys ») : 01 0 s ; 02, 03 0 s (visuel local) ; 04 +20 s au plus ; 05 0 s
(titres seuls). Référence : clôture de RUK, 953 s.

| Commit | Déclaré | Mesuré |
|---|---|---|
| 04 | +20 s | 24 s de cas (7 cas, 2 workers : ≈ +13 s de durée de shard) |

## Critère de fin
Les dix critères de `05` §9, chacun avec sa preuve :
- [ ] 1 Écrans développés : `07` §3, colonne « État » à « fait » partout, ou raison écrite (06).
- [ ] 2 Fidélité : `E2E_VISUAL=app` deux passes vertes (couples de 02 et 03 compris) ; RUL-T5.
- [ ] 3 Responsive : largeurs de `05` §2 dans les couples ; RUL-T8 (320, 1 024).
- [ ] 4 Composants : RUL-T1, `02b` §4 soldé (corps de 01).
- [ ] 5 Interactions et états : tests `E..-T..` existants verts ; RUL-T7 (AN-2).
- [ ] 6 Fonctions métier : `05` §7 ; T1, T2, T9, T14, T15, TM5, TM11, TM12, T16 dans la suite base verte.
- [ ] 7 Tests : `pnpm check`, `pnpm test:e2e` verts ; CI verte sur le dernier push.
- [ ] 8 Accessibilité : RUL-T6 à T8 ; lecteur d'écran (NVDA) **reporté avant production** (F0 q. 3), réserve au §8 de `21`.
- [ ] 9 Écarts : `06b` §7 couvre chaque écart des couples ; `06b` §8 vide.
- [ ] 10 Validation : F1 « validé » du fondateur, mot pour mot dans `run.md`.

## Écarts, décisions ouvertes, risques
- **États sans couple (2026-12-18)** : 39. À écrire 27 (02 : 16 ; 03 : 11). Hors lot, non recettables ou accordés 12 :
  `proto-bo-mobile` × 7, `proto-bo-recherche#lot4`, `proto-campagnes-createur#fiche-lot4`, `proto-selections#cible-equipe`
  (Lot 4) ; `proto-bo-admin#desactiver` (Lot 5, RUK) ; `proto-campagnes-createur#fiche-close` (accordé, D98).
- `NON_RECETTABLE` : `sync-failures-list` périmé (servi par RUD, couplé par RUK) : retiré en 03 ; manquent
  `proto-bo-mobile` `files`, `entree`, `prise`, `refuser`, `decide` (D58, Lot 4) et `fiche-close` (D98) : ajoutés en 03.
- **Reliquat porté** : RUB reports (01) ; RUH-V (02) ; RUDS-6 (M) ; RUB questions (F1) ; RUJ I-4 `79b961b7` (R, selon F0).
- **Reliquat non porté** (avant production, hors critères) : RUKT-6 à 8, RUKU-8, 11, RUB U-8 à U-11, RUHS-3, RUJ `E08.1:fil`
  (accordé F2 de RUK).
- Risques : 02 peut révéler des écarts nombreux (RUH : 77 en 8 causes) ; un état dont la donnée n'est pas servie reste
  non recettable (`05` §4) et s'inscrit, jamais un chargement à la main ; base locale polluée (RUKT-8) : remise à zéro
  avant `pnpm check`.

## Revue
(rempli par `/jalon-run` : `RULT-n`, `RULS-n`, `RULU-n`, une ligne chacun)
- RULT-M — RUDS-6 (EC-RUD-S-1) : **report motivé**, non mesuré. Lu : `railway metrics -s api -e staging --memory --since 6h` : 164 MB (2 %), moyenne 164 MB, max 165 MB, limite 8,00 GB, soit un repos à 2 % et une marge de 98 % ; aucune charge entre-temps. Manque : dix recherches identifiées à 20 couvertures exigent une session d agent backoffice (mot de passe + TOTP, code d invitation par e-mail réel) dont aucun identifiant n est disponible à l agent ; créer ou réinitialiser ce compte est une action d identité hors du périmètre de M. À faire par le fondateur ou une session munie du compte d agent de `staging` : lancer les dix recherches, puis relever `railway metrics -s api -e staging --memory --since 30m`. Aucune commande ne nomme `production`.
