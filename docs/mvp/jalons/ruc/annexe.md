# Jalon RUC — annexe

## Tests
Identifiant dans le titre du `describe` ou du cas ; plancher = cas livrés
(`apps/backoffice/tests/case-floors.ts` s'il existe, sinon plancher explicite dans le test), jamais
baissé. Unitaire : `renderToStaticMarkup`, pas de jsdom ; clavier, focus et styles calculés en e2e
sous `apps/web/e2e/` (les specs `backoffice*` y vivent déjà), sans API ni compte réel.
| Id | Niveau | Fichier | Prouve | Plancher mini | Ligne |
|---|---|---|---|---|---|
| RUC-T0 | unitaire | `apps/backoffice/tests/guards.test.ts`, `packages/test-kit/tests` | G8 jumeaux identiques, `SHARED_CATALOGUE` flips, cas négatifs ; `bo-classes` en jetons | +4 | 01 |
| RUC-T1 | unitaire | `tests/bo-ui.test.ts` (neuf) | C01-C05, C07, C08, C10-C13 : variantes `bo`, densité, un `h1`, pass-through | 18 | 01 |
| RUC-T2 | unitaire, e2e | `tests/bo-forms.test.ts`, `backoffice.spec.ts` | C18-C23, C26, C27 : motifs typés, identité hors formulaire (U41), `Échap` garde la saisie | 12 ; +2 | 02 |
| RUC-T3 | unitaire, e2e | `queue-view-model.test.ts`, `backoffice-queue.spec.ts` | C58, C30, C32, C63 : lien étiré, `j`/`k`/`Entrée`, pied « page n/m », aucun « charger plus » | +4 ; +2 | 03 |
| RUC-T4 | unitaire, e2e | `bo-nav.test.ts`, `bo-nav-ui.test.ts`, `backoffice.spec.ts` | C57 : un `<nav>`, un `aria-current`, bande d'environnement, fil d'Ariane, `g 1…7`, E04.1-CA01 à CA12 | +2 ; +2 | 04 |
| RUC-T5 | unitaire, e2e | `claimed-entry-view.test.ts`, `backoffice-queue.spec.ts` | C59, C60 : deux issues, motif avant décision, ouverture journalisée, verrou et échéance inchangés | +4 ; +2 | 05 |
| RUC-T6 | unitaire, e2e | `account-brand-view.test.ts`, `account-creator-view.test.ts`, `backoffice.spec.ts` | C53, C61, C62 : lecture journalisée une fois, barre violette 4 px, colonne 352 px | +4 ; +1 | 06 |
| RUC-T7 | unitaire, e2e | `identified-search-view.test.ts`, `backoffice-identified-search.spec.ts` | C28, C31 `identified` : violet réservé, aucune identité par nom/`alt`/URL hors vue identifiée | +4 ; +1 | 07 |
| RUC-T8 | unitaire, e2e | `guards.test.ts`, `backoffice.spec.ts` | C67 : `matchMedia` dans `small-window.ts` seul (D88), aucune page montée à l'arrivée, page montée masquée (RU-20) | +2 ; +1 | 08 |
| RUC-AN2 | e2e | `backoffice*.spec.ts` | `R04` §3 : durée, courbe, propriétés animées ; AN-1 mouvement réduit | 1 par ligne porteuse | 02-08 |
| RUC-AX | e2e | `backoffice*.spec.ts` | axe 0, aucun débordement : coquille, décision, fiche à 1 024, 1 280, 1 440 et sous 768 | cas étendu | 04-08 |

**Budget e2e** : +20 s au plus pour le jalon (`R05` §7) ; chiffré par ligne à la clôture (gabarit
RUB § Tests). Lignes porteuses de parcours : 02 à 08 (02, 03, 05, 06, 07 : +2 s ; 04, 08 : +2 s).
Base : aucun test (diff vide sur `supabase`, routes et services). Plafonds RUB tenus (éclats ≤ 7 min 30,
job ≤ 8 min) : à relever au même run que la clôture.

## Critère de fin
- [ ] F0 répondue, mot pour mot (`run.md`) ; A, B, 00 avant tout code ; `06a`/`06b` à jour.
- [ ] RU-39 couleur des retards tranchée par le fondateur (orange de la maquette ou rouge `17b` §6.3/D72) ;
      la valeur retenue est celle du jeton `--color-bo-sla-overdue-text`, un seul endroit.
- [ ] 38 jumeaux `SHARED_CATALOGUE` livrés (`delivered`) et identiques (G8) ; aucun `pending` sans report nommé.
- [ ] C53, C57-C63, C67 livrés ; `bo-classes.ts` en jetons seuls ; `tokens-backoffice.css` : alias de `modele-archi` §7 (04, dont `--color-bo-sla-overdue-text`) et RU-20 (08).
- [ ] Coquille : E04.1-CA01 à CA12 (T4) ; un `<nav>`, un `aria-current` ; `g 1…7` ; bande d'environnement.
- [ ] Cadre unique de décision (C59) : deux issues, motif avant décision, ouverture journalisée ; verrou,
      échéance figée (D81) et journal inchangés (diff vide route/service/`audit.*`, lu à la clôture).
- [ ] Vue identifiée (C62) : barre violette, chapeau écrit, lecture journalisée une fois ; violet nulle part ailleurs.
- [ ] Fenêtre trop petite (C67) : aucune longueur en JavaScript, `matchMedia` dans `small-window.ts` seul ; message « poste de travail » ; RU-20 (page montée masquée).
- [ ] axe 0 (RUC-AX) ; AN-1 à AN-4 ; aucune dépendance ajoutée ; FR seul (aucun EN ajouté, D36).
- [ ] Planche U validée par `expert-ux` (0 bloquant) ; F1 : coquille et décision validées sur `staging`.
- [ ] R soldée ; `pnpm check` et `pnpm test:e2e` verts en local ; CI verte ; budget e2e tenu.
- [ ] Diff vide vérifié sur `apps/api`, `supabase`, `packages/contracts`, `packages/domain`, `apps/web/src` (hors effets A).

## Écarts, décisions ouvertes, risques
- **EC-RUC-1** : les listes de C de `08` (RUC-01 « C10 à C13 » seul parmi les badges) ne couvrent pas
  les 38 entrées de `SHARED_CATALOGUE` (C14-C17, C33, C38 absents). **A** fixe le mapping exact
  catalogue → commit ; le shell (04) a besoin de `CounterBadge` (C16) et `Notice` (C17).
- **EC-RUC-2** : G8 exige un jumeau **textuellement identique** ; un composant membre importe
  `./nom-classes` — le jumeau importe le sien (`bo-classes` ou `<name>-classes` BO). A tranche la
  forme (jeton de densité dans le même `*-classes` membre, ou classes BO séparées) sans faire diverger le `.tsx`.
- **EC-RUC-3** : couleur des retards tranchée **rouge** (F0 Q2, D91) ; le reste de RU-39 est accordé (D87).
  `--color-bo-sla-overdue-text` (alias de `feedback-error-text`) n'est pas encore dans le code : `RUC-04`
  le crée.
- **EC-RUC-4** : RU-19 (liste horizontale 768-1023 px) **non dessinée** : les maquettes gardent le rail
  (`02a` C57, D88) ; aucun écran à tester pour cette plage au-delà du rail.
- **EC-RUC-5** : C59 fusionne trois cadres existants (`ClaimedEntryFrame`, `BrandReviewEntryScreen`,
  `VerificationEntryScreen`, U36) ; A liste les effets sur les écrans RUJ/RUK non migrés (« jamais un
  écran à moitié ancien », `08` §1.4) ; F0 Q les accorde.
- **EC-RUC-6** : RUBT-10 (RUB) — `Pager` (C32) ne rend rien sans page voisine : à trancher en 03.
- **Sécurité (I-4)** : aucun commit prévu sur `audit.*`, une politique, un `GRANT`,
  `supabase/config.toml`, ni un chemin de `SECURITY_PREFIXES`. Si A impose `.github/workflows/`,
  `check-*` ou `next.config.ts` : marqueur `security-reviewed:` à la revue (`03` I-4).
- **Risques** : G8 textuel fragile si un jumeau diverge d'un espace (A) ; C59 est XL (verrou/journal à
  ne pas déplacer) ; pile Supabase requise pour les e2e `backoffice*` (F0 Q).

## Revue
(rempli par `/jalon-run` : `RUCT-n`, `RUCS-n`, `RUCU-n`, une ligne chacun)
