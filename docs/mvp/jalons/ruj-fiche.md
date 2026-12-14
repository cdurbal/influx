# Jalon RUJ — Backoffice : tableau de bord, files, décisions
> Source : `lot3bis-plan.md` l. 35, `22-refonte-ux-ui/08-plan-de-developpement.md` l. 164-178 · 2026-12-14 · Statut : à valider · Annexe : `ruj/annexe.md`

## Objectif et périmètre
Reproduire **à l'identique** les maquettes du travail quotidien du backoffice (`proto-bo-accueil`, `proto-bo-listes`,
`proto-bo-decision`, état `provisoire` de `proto-bo-mobile`) : tableau de bord E04.1, liste d'une file E16.1 et Inscrits
E16.2, décision d'un profil marque E05.1, version soumise de la page de marque E05b.2. Sans maquette : huit autres
listes et huit autres décisions (E05.2 à E05.9) dans le même gabarit, connexion, activation, erreurs (habillage seul).
**Ne change pas :** API, base, contrats, domaine (lectures servies par RUD) ; prise en charge, verrou de 30 min, jeton de
version, journal ; issues, motifs et messages servis ; droits agent et administrateur ; textes réglementaires ; apps/web.
**Hors périmètre :** écran « Échecs de synchronisation », Actions à valider, fiches, recherche, administration (RUK) ;
files et téléphone du Lot 4.

## Invariants
1. **La maquette est la source de vérité** : structure, ordre, textes, mesures. Rien d'ajouté qu'elle ne montre pas, sauf
   F0, la donnée non servie ou RU-26 ; un doute = arrêt et question au fondateur, jamais un choix silencieux.
2. Réponses F0 (`ruj/F0.md`) appliquées mot pour mot. Elles priment sur la maquette là où elles l'écartent.
3. Diff vide : `apps/api`, `supabase`, `packages/contracts`, `packages/domain`, `apps/web/src`, `packages/ui`. Aucun token
   neuf sans ligne de B dans `tokens-backoffice.css`. `apps/web/e2e` et ses couples sont dans le périmètre.
4. **Ouvrir = prendre en charge, et rien d'autre ne prend** : une décision n'ouvre plus l'entrée suivante ; aucun
   `…/open` sans geste de l'agent (RUJ-T3).
5. Aucun geste perdu (RU-26) : chaque « À préserver » de E04, E16, E05, E05c a sa place et un test vert (RUJ-T2).
6. Appels et charges des décisions inchangés : valider, refuser (motif servi, message servi), second avis, réexamen,
   rendre la main, prolonger, levée forcée (RUJ-T3). Second avis jamais bloquant (D84).
7. Tableau de bord en lecture seule (RG16) ; chiffres servis seulement : aucune valeur estimée, une valeur absente est
   omise ; Brevo et Apollo jamais additionnés hors du compte servi (`05` RG100).
8. Entrées réservées aux administrateurs (« Actions à valider », alertes d'équipe, revue) invisibles d'un agent et hors de
   ses totaux (E04-Q06).
9. Aucune adresse, même masquée, dans Inscrits ; aucun nom quand la recherche porte sur une adresse ; terme cherché
   jamais dans l'adresse de la page ni réaffiché (D93, S-2, `15` RG121).
10. Donnée identifiée (interlocuteur, réseaux du créateur, chiffres exacts) dans C62 ; lectures journalisées inchangées.
11. Hors délai en rouge et **en mots** (D91, `15` RG119). Aucun taux, aucun pourcentage de commission (D48, D78).
12. Textes réglementaires mot pour mot (RU-30) : clés gelées de S (RUJ-T1).
13. Un seul cadre de décision (C59) et un seul gabarit de liste (C58) pour les neuf files ; les copies partent avec leur
    dernier appelant ; aucune logique métier dans un composant ; jumeaux de `ui/` identiques à apps/web (G8).
14. Aucune saisie perdue (`15` RG116) : commentaire, motif, constats survivent à une erreur et à un volet refermé.
15. Aucune assertion retirée ni assouplie, aucun plancher baissé ; assertion remplacée listée dans le corps du commit.
16. axe 0 à 1 440 et 1 024 ; clavier seul ; focus visible ; mouvement réduit ; un seul nom accessible par bouton.
17. N1 à N3 des états dessinés en local (`E2E_VISUAL=app`) ; tolérances et masques intacts ; aucune image au dépôt.
18. e2e : +20 s au plus pour le jalon, contre le run CI 49166815433 (726 s cumulées, 359 parcours), corrigé du bruit.
19. INFLUXX (deux X) partout où la maquette écrit INFLUX ; français seul (D36).

## Lectures
`R..` = `docs/mvp/22-refonte-ux-ui/` ; `E04`, `E04b`, `E16`, `E16b`, `E05`, `E05d`, `E05c`, `E05b`, `E19` = `R../ecrans/E…` ;
`BO` = `apps/backoffice/src/components` ; `BT` = `apps/backoffice/tests` ; `PW` = `apps/web/e2e` ; `MQ` =
`docs/audit-ux-ui/prototypes`. Communes : fiche ; F0 ; modèles P, A, B, S dès leur ligne faite. Maquettes : **lire la
source HTML** aux lignes citées, par tranche de 32 Ko au plus. Chaque commit de code : `pnpm check:fast`, la spec de
l'écran, `E2E_VISUAL=app` de ses couples.
| # | Tranches (le prompt complète) |
|---|---|
| P | §9 de E04 (l. 178-201), E16 (l. 202-222), E05 (l. 195-217), E05c (l. 195-211) ; `R06a` l. 150-185 ; `15` l. 190-250, 268-345, 939-980 ; `17b` §1.3, §2 |
| A | §5, §8 de E04, E16, E05, E05c ; `ruc/modele-archi.md`, `rud/modele-archi.md` (archives) ; `BO/bo-nav.ts`, `use-*-entry.ts` |
| B | §2, §3, §5 des fiches ; `R02c` l. 38-90 ; `MQ/planche-etats.html` l. 353-429 (F7, F8) ; `ruc/modele-ux.md` (archives) |
| S | modèles P, A, B ; `rud/modele-secu.md` l. 15-62 (archives) ; `08` §G ; `PW/backoffice*.spec.ts` (titres) |
| 01, 01b | `MQ/proto-bo-accueil.html` ; E04 ; E04b ; `BoNav`, `bo-nav.ts`, `BoShortcuts`, `Shell`, `HomeScreen`, `QueueSummary` |
| 02, 03 | `MQ/proto-bo-listes.html` l. 70-150 ; E16 ; E16b ; `QueueTemplate`, `QueueFilterBar`, `QueueCells`, `*QueueScreen(s)` |
| 04 | `MQ/proto-bo-listes.html` l. 150-200 ; E16 (E16.2) ; `AccountsScreen`, `ReplayPanel` |
| X1, 05, 05b | `MQ/proto-bo-decision.html` ; E05 ; E05d ; E05b l. 70-73, 113-114, 164-168 ; `ClaimedEntryFrame`, `BrandReview*`, `Review*` |
| 06 à 09 | E05c ; composants de chaque file |
| 10 | E19 ; E04 §10 (l. 202-) ; `LoginForm`, `Activation`, `app/error.tsx`, `global-error.tsx`, `not-found.tsx` |

## Commits
| # | Titre imposé | Contenu |
|---|---|---|
| F0 | fondateur | Onze réponses du 2026-12-14 (fait). |
| P | `docs(mvp): RUJ arbitration, rules` | `ruj/modele-po.md` : colonnes, motifs par champ, lettres, textes non dessinés. |
| A | `docs(mvp): RUJ arbitration, architecture` | `ruj/modele-archi.md` : compteurs du rail, cadre unique, page soumise, vue provisoire. |
| B | `docs(mvp): RUJ arbitration, UX` | `ruj/modele-ux.md` : états non dessinés, huit décisions, mesures relevées. |
| S | `docs(mvp): RUJ arbitration, security` | `ruj/modele-secu.md` : clés gelées, « Ce n'était pas moi », lectures, I-4. |
| 00 | `docs(mvp): specifications amended for RUJ (D109)` | `15`, `17b`, `08`, `05`, `R06a`, `R06b`, D109. |
| 01 | `feat(backoffice): the rail of the queues, counted and open on the dashboard` | Compteurs, groupes, lettres `g t`, `g f`, `g c`. |
| 01b | `feat(backoffice): the dashboard of the mockup` | E04.1, états `matin` et `calme`. |
| 02 | `feat(backoffice): the list of a queue, brand profiles first` | Gabarit E16.1. |
| 03 | `feat(backoffice): the eight other queues in the same list` | Tableau unique, filtres propres. |
| 04 | `feat(backoffice): the registered members of the mockup` | E16.2 ; vue des échecs provisoire. |
| X1 | `refactor(backoffice): one decision frame for the nine queues` | Comportement constant ; deux copies retirées. |
| 05 | `feat(backoffice): the decision on a brand profile` | E05.1. |
| 05b | `feat(backoffice): the submitted version of the brand page` | E05b.2, nouvel onglet. |
| F1a | fondateur | **Arrêt** : le cadre dessiné sur `staging`, avant les huit autres. |
| 06 | `feat(backoffice): the decisions on a creator profile and a visual` | E05.2, E05.4. |
| 07 | `feat(backoffice): the decisions on a campaign and a team selection` | E05.3, E05.9. |
| 08 | `feat(backoffice): the decision on a creator verification` | E05.5. |
| 08b | `feat(backoffice): the decision on a brand verification` | E05.6. |
| 09 | `feat(backoffice): the decisions on a dispute and a changed identifier` | E05.7, E05.8. |
| 10 | `feat(backoffice): sign-in, activation and error screens in the charter` | Habillage seul ; E19.1 relu. |

Ordre de fin : 10, U (`expert-ux`), F1 (recette `staging`), R (revue groupée), C (clôture).
