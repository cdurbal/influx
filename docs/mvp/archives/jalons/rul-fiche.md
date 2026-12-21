# Jalon RUL — Recette intégrale, revue, clôture du Lot 3bis
> Source : `lot3bis-plan.md` l. 37, `22-refonte-ux-ui/08-plan-de-developpement.md` l. 196-204, `05-recette-visuelle.md` §9 · 2026-12-18 · Statut : à valider · Annexe : `rul/annexe.md`

## Objectif et périmètre
Dernier jalon du Lot 3bis : prouver les **dix critères de `05` §9** sur les 78 écrans, puis clore le lot.
- Retirer les composants et clés orphelins, tenir `02b` §4 par une garde (RUL-01, reliquat « RUB reports »).
- Écrire les couples N1 à N3 manquants : **39 états sur 147 sans couple** (relevé du 2026-12-18 : 108 états couverts
  par 109 couples) ; 27 à écrire (RUH-V : 16 ; compte, modifications de profil, entrée : 11), 12 hors lot, non
  recettables ou accordés.
- Recette accessibilité et mouvement (`05` §6, AN-1, AN-2), revue groupée, recette du fondateur, guide des composants
  pour le Lot 4 (`08` §15).
**Ne change pas :** API, base, contrats, domaine ; droits, journal, textes réglementaires ; maquettes (figées à `954e009`) ;
comportement d'un écran (un retrait de 01 est à rendu égal).
**Hors périmètre :** états du Lot 4 et du Lot 5 (`proto-bo-mobile` sauf `provisoire`, `lot4`, `fiche-lot4`, `desactiver`) ;
reliquat « avant production » qui ne touche ni un critère de `05` §9 ni un état sans couple.

## Invariants
1. **La maquette est la source de vérité** ; un écart n'existe qu'inscrit en `06b` §7 avec l'accord du fondateur ; une
   référence n'est jamais mise à jour pour faire passer un test (`05` §3).
2. Diff vide : `apps/api`, `supabase`, `packages/contracts`, `packages/domain`. Aucun token neuf, aucune dépendance (AN-3).
3. 01 est à comportement et rendu constants : specs e2e et couples existants verts sans recalage ; clé retirée = clé
   sans lecteur dans les deux langues (parité FR/EN gardée).
4. Un module par composant (C01 à C68) ; aucun nom de gauche de `02b` §4 hors de son composant cible ; la garde échoue
   sur un doublon réintroduit (cas négatif).
5. Chaque état des 147 est : un couple vert, un couple aux écarts accordés par cause, ou une ligne de
   `NON_RECETTABLE` qui nomme sa décision. Aucune quatrième issue ; aucune entrée périmée dans `NON_RECETTABLE`.
6. Tolérances et masques de `05` §3 intacts ; aucune image au dépôt ; visuel local (`E2E_VISUAL=app`).
7. Anonymat (D45, D46) : aucun couple de recherche, profil anonyme, sélection ou aperçu ne charge ni n'affiche une
   identité, un e-mail, un téléphone ou une URL de compte ; T1, T9, TM12 rejoués verts.
8. Aucun montant, taux, net ni score (T16, D11, D48, D78).
9. axe 0 sur chaque état recettable, 375 et 1 440 (membres), 1 280 et 1 440 (backoffice) ; AN-1 sous mouvement réduit ;
   AN-2 : un cas par ligne « À créer » de `04` §3 ; AN-4.
10. Aucune assertion retirée ni assouplie, aucun plancher baissé (`case-floors.ts`, `app-case-floors.ts` relevés seulement).
11. e2e en CI : +20 s au plus pour le jalon, corrigé du bruit (annexe § Tests).
12. INFLUXX (deux X) ; mots du fondateur repris mot pour mot dans `run.md`.

## Lectures
`R` = `docs/mvp/22-refonte-ux-ui/` ; `EC` = `R/ecrans/` ; `MQ` = `docs/audit-ux-ui/prototypes/` ; `PW` = `apps/web/e2e/` ;
`VS` = `PW/support/visual/`. Communes : fiche ; F0 ; `R/05-recette-visuelle.md` (98 l.). Chaque commit de code :
`pnpm check:fast` ; chaque commit de couples : `E2E_VISUAL=app` sur ses couples.
| # | Tranches (le prompt complète) |
|---|---|
| 01 | `R/02b` l. 150-163 ; `R/07a` (C01 à C68) ; `21` l. 260 (RUB reports) ; `apps/web/tests/guards.test.ts` (1 459 l.), `catalogue-data.ts` ; `apps/backoffice/tests/guards.test.ts` |
| 02 | `EC/E02-recherche.md` §3, §5 (l. 47-143), `E02b` (l. 43-168), `E09` (l. 54-144), `E15` (l. 32-88) ; `MQ/proto-recherche`, `-profil-anonyme`, `-selections`, `-apercu` ; `VS/couples.ts` (5 474 l.), `PW/support/recette.ts`, `creator-search.ts` ; `R/06b` l. 350 ; `21` l. 273 |
| 03 | `EC/E20a` (l. 28-133), `E20b`, `E03b` (l. 29-99), `E10b` (l. 26-101), `E11a` (l. 30-117) ; `MQ/proto-compte`, `-profil`, `-profil-marque`, `-entree` ; `PW/fixtures/recette/non-recettable.ts` |
| 04 | `R/04-animations.md` l. 38-98 ; `R/05` §6 (l. 64-76) ; `PW/support/axe.ts`, `axe-widths.ts`, `overflow.ts` ; `state-board.spec.ts`, `charter-rendering.spec.ts` (cas AN existants) |
| 05 | `R/07-matrice-tracabilite.md` §3 ; `R/matrice/*.md` ; `21` l. 273, 283 |
| M | `21` l. 265 (RUDS-6) ; `archives/jalons/rud/annexe.md` § Revue ; `docs/mvp/runbooks/staging.md` |
| 06 | `R/08` §15 (l. 206-213) ; `R/02a`, `R/02b`, `R/07a` ; `R/07` §3 |

## Commits
| # | Titre imposé | Contenu |
|---|---|---|
| F0 | fondateur | Quatre questions de la préparation (`rul/F0.md`). |
| 01 | `refactor: remove the redesign's orphan components and keys, guard duplicates` | RUL-01 : `02b` §4 soldé, clés sans lecteur retirées, garde G-RU. |
| 02 | `test(web): visual couples of the search, anonymous profile, shortlists and preview` | RUL-02 a : 16 états de RUH (RUH-V), écarts par cause. |
| 03 | `test(web): visual couples of the remaining member states` | RUL-02 b : 11 états ; `NON_RECETTABLE` à jour (12 états). |
| 04 | `test(web): accessibility and motion acceptance of the redesign` | RUL-03 : axe par état, AN-1, AN-2, 320 et 1 024, clavier. |
| 05 | `test(web): acceptance criteria named across the redesign` | Chaque `CA` prouvé nommé dans un titre de test ; les autres listés (selon F0). |
| M | `docs(mvp): RUL memory of the identified search measured` | RUDS-6 sur les journaux de `staging`, ou report motivé. |
| 06 | `docs(mvp): Lot 3bis traceability closed, component guide for Lot 4` | `07` §3 : état par écran ; guide C01 à C68 pour le Lot 4. |

Ordre de fin : 06, U (`expert-ux`), F1 (recette du fondateur), R (revue groupée), C (clôture du jalon **et du lot**).
