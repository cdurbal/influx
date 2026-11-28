# Jalon RUC — Composants, coquille et cadres du backoffice
> Source : `lot3bis-plan.md` l. 27, `22-refonte-ux-ui/08-plan-de-developpement.md` l. 69-81 · 2026-11-28 · Statut : à valider · Annexe : `ruc/annexe.md`

## Objectif et périmètre
Refondre le backoffice en charte KEO Emerald, à comportement serveur constant : (1) les **jumeaux
backoffice des composants partagés** (`SHARED_CATALOGUE`, 38 entrées, `02a` §0, RU-18), dans
`apps/backoffice/src/components/ui/` ; (2) les **composants propres au BO** (C53, C57-C63, C67) ;
(3) la **coquille** (C57, E04) et le **cadre unique de décision** (C59, fusion de trois cadres).
Backoffice en **français seul** (D36 ouverte, `E04` : aucun texte EN à ce jalon).
**Ne change pas :** API, base, contrats, `packages/domain`, RLS, journal, verrou, montants, vitrine,
espaces membres, écrans BO non migrés hors effets listés par A.
**Hors périmètre :** écrans BO complets (RUJ, RUK) ; lectures d'API additives (RUD) ; textes EN (Lot 5).

## Invariants
1. Aucun code avant la réponse F0, mot pour mot dans la note de `run.md`.
2. Diff vide : `apps/api`, `supabase`, `packages/contracts`, `packages/domain`. `apps/web/src` :
   un module membre ne change que pour un effet nommé par A (le jumeau doit rester identique).
   `packages/ui` : aucun `.tsx`, aucun token.
3. Vitrine et espaces membres inchangés ; `vitrine-unchanged` vert ; aucun `vitrine-*.json` touché.
4. Un jumeau = `ui/<Name>.tsx` + `<name>-classes.ts` ; le `.tsx` est **identique** au membre une fois
   commentaires et blancs écartés (G8, `findSharedCatalogueProblems`) ; seul `*-classes.ts` diffère.
5. Ni logique métier, ni appel réseau, ni i18n, ni `@influx/contracts` dans un composant ; libellés
   par props ; icônes par `icons.ts` seul ; aucun EN ajouté (D36, `E04`).
6. Tokens seuls (G3) ; densité et surfaces par les jetons `-bo-` de `tokens-backoffice.css`
   (`17b` §6, D88) et le bloc `[data-theme="keo"]` ; aucune couleur, aucun espacement, aucun rayon en dur.
7. **Verrou, échéance figée (D81) et journal (ouverture, lecture identifiée) inchangés** : aucun diff
   sur route, service ou `audit.*` ; refonte d'interface seule.
8. Aucune assertion retirée ni assouplie, aucun plancher baissé ; garde modifiée = nommée, motivée,
   cas négatif (TD1) ; aucun `SHARED_CATALOGUE` `pending` à la clôture, sauf report nommé.
9. Aucune dépendance (AN-3) ; ni `transition: all`, ni `height`/`max-height` animés (AN-4) ;
   mouvement réduit (AN-1).
10. axe = 0 sur coquille, cadre de décision et fiche à 1 024, 1 280, 1 440 et sous 768 px (écran
    « poste de travail ») ; focus visible ; couleur jamais seule (`15` CA15) ; vert jamais un état.
11. Ni taux, ni montant côté créateur, ni net, ni score (D11, D48, D78) ; `BoAmount` : trois libellés
    imposés, par devise, `—` et non `0,00` (`17b` §4.10) ; données de démonstration synthétiques.
12. Cadre de décision : deux issues et deux seulement, motif typé obligatoire, message au membre
    montré avant la décision, marqueur d'ouverture journalisée (`17b` §2.5) — comportement conservé.
13. Un seul `<nav>` et un seul `aria-current="page"` ; ni longueur, ni `innerWidth`/`innerHeight` en
    JavaScript ; `matchMedia` dans `src/lib/small-window.ts` seul (RU-20, D88, `02` §21.5 point 8),
    masquage par `bo-small:` en CSS ; aucune entrée sans écran (D74).
14. e2e : +20 s au plus pour le jalon (`R05` §7), sauf décision ; éclats ≤ 7 min 30, job ≤ 8 min.

## Lectures
`R02a`, `R02b`, `R02c`, `R03`, `R04`, `R05`, `R06a`, `R06b` = `docs/mvp/22-refonte-ux-ui/` ; `E04` =
`ecrans/E04-bo-accueil.md`, `E19` = `ecrans/E19-bo-mobile.md` ; `17b` =
`17b-parcours-et-ecrans-backoffice.md` ; `MU` = `apps/web/src/components/member/ui/` (source des
jumeaux) ; `BU` = `apps/backoffice/src/components/ui/` (à créer) ; `B` = `apps/backoffice/src/`.
Communes : `R02a` §0 (l. 7-20) ; `R02c` l. 3-7 ; `17b` §6 (l. 2087-2188) ; `20` §11.8 (la seule
ligne, par `Grep`). G8 et `SHARED_CATALOGUE` : `packages/test-kit/src/guards.ts` l. 1872-2020,
`charter-data.ts` l. 485-530. Chaque prompt de code : `pnpm check:fast` avant commit, planchers relevés.
| # | Tranches (le prompt complète) |
|---|---|
| A | `R02a` §0 ; `R02b` §3, §4 (l. 112-156) ; `17b` §1.7 (l. 264-304), §7.1-7.3 ; guards l. 1872-2020 |
| B | `R06a` l. 8, 47, 67 ; `17b` §2 (l. 365-552), §4 (l. 1846-2038), §6.3 ; `E04` l. 49-83 |
| 00 | A, B ; `17b` §1.7, §2, §4, §6 ; `R06a`, `R06b` §4, §7 ; `decisions.md` |
| 01 | `R02a` §1-§4 ; `MU` jumeaux ; `B/bo-classes.ts`, `shell-classes.ts` ; `charter-data.ts` l. 485 |
| 02 | `R02a` §4, `R02b` §2 ; `B/ActionFeedback.tsx`, `*ReasonPicker.tsx`, `BoReasonPicker.tsx` ; `17b` §4.3 |
| 03 | `R02b` §3 (C58, C63) ; `17b` §2.2 (l. 389-424), §4.1-4.2 ; `B/DenseTableRegion.tsx`, `queue-view-model` |
| 04 | `R02a` §1 (C57) ; `17b` §1.7 ; `E04` l. 49-83 ; `B/Shell.tsx`, `BoNav.tsx`, `bo-nav.ts` |
| 05 | `R02b` §3 (C59, C60) ; `17b` §2.4-2.6 ; `B/ClaimedEntryFrame.tsx`, `Brand/VerificationEntryScreen.tsx` |
| 06 | `R02b` §3 (C53, C61, C62) ; `17b` §4.8-4.9 ; `B/BoIdentifiedFrame.tsx`, `account-*-view.ts` |
| 07 | `R02b` §3 (C62), `R02a` §7 (C28, C31) ; `17b` §3.3 ; `B/Identified*.tsx` ; RUB-07, RUB-09 |
| 08 | `R02b` §3 (C67) ; `17b` §1.7 (l. 319-351) ; `E19` ; `B/Shell.tsx`, `tokens-backoffice.css` ; RU-20 |

## Commits
| # | Titre imposé | Contenu |
|---|---|---|
| F0 | fondateur | Accord de démarrage ; RU-39 couleur des retards (D6) ; fils ; effets sur les écrans BO non migrés. |
| A | `docs(mvp): RUC arbitration, architecture` | `ruc/modele-archi.md` : catalogue→commit, jumeaux verbatim, cadre C59, RU-20, gardes. |
| B | `docs(mvp): RUC arbitration, UX` | `ruc/modele-ux.md` : points UX ouverts (C30, rail, C59, C62, C67), RU-19 non dessinée. |
| 00 | `docs(mvp): specifications amended for RUC` | `17b`, `02`, `06a`, `06b`, décisions. |
| 01 | `feat(bo): the backoffice primitives mirror the member catalogue` | Jumeaux C01-C05, C07, C08, C10-C13 (+ selon A) ; `bo-classes.ts`. |
| 02 | `feat(bo): the forms, choices, dialog and disclosure` | C18-C23, C26, C27 ; `ActionFeedback`, `*ReasonPicker`. |
| 03 | `feat(bo): the dense table, the filters and the footer` | C30, C32, C58, C63 ; `QueueTemplate`, `QueueFilterBar`. |
| 04 | `feat(bo): the shell — rail, band, breadcrumb, shortcuts` | C57 ; `Shell`, `BoNav`, `bo-nav` ; E04 coquille. |
| 05 | `feat(bo): the single decision frame` | C59, C60 ; `ClaimedEntryFrame`, `BrandReviewEntryScreen`, `VerificationEntryScreen`. |
| 06 | `feat(bo): the record layout and the identified view` | C53, C61, C62 ; `BoIdentifiedFrame`. |
| 07 | `feat(bo): the identified cards and filters` | C28, C31 (`identified`) ; `Identified*`. |
| 08 | `feat(bo): the too-small window guard` | C67 (E19.1) ; `Shell`, `tokens-backoffice.css`, garde RU-20. |
| F1 | fondateur | Validation de la coquille et du cadre de décision sur `staging`. |

Ordre de fin : 08, U (`expert-ux`), F1, R (revue groupée), C (clôture ; dernier jalon BO du socle, mais `lot3bis-plan.md` reste ouvert — RUJ, RUK, RUL suivent).
