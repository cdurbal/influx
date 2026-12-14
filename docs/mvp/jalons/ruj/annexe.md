# Jalon RUJ — annexe

## Tests
Identifiants des fiches : `E04.1-T01`… (`E04` §7 l. 156-173), `E16.1-T01`… et `E16.2-T01`… (`E16` §7 l. 158-175),
`E05.1-T01`… (`E05` §7 l. 150-166), `E05.2-T01`… à `E05.9-T01` (`E05c` §7 l. 160-179), E05b.2 (`E05b` §7 l. 181-182),
`E19.1-T01`… (`E19` §7 l. 99-109). Les tests base des fiches (E04.1-T11, E16.2-T04) ont été soldés par RUD : non repris.
Chaque identifiant de `CA` couvert figure dans le titre de son test (leçon de RUH). `RUJ-Tn` : cas propres au jalon.

| Id | Niveau | Commit | Ce qu'il prouve |
|---|---|---|---|
| E04.1-T01 à T03 | unitaire, e2e | 01 | Rail : groupes, ordre, compteurs, droits, lettres, dialogue |
| E04.1-T04 à T06, T08, T10 | e2e, unitaire, axe | 01b | États matin et calme, Actualiser, alertes groupées, erreurs par bloc, blocs administrateur |
| E16.1-T01 à T05 | e2e, unitaire, axe | 02 | Gabarit de liste : contenu, retard, filtres, adresse, clavier, vides |
| E16.1-T06 | e2e | 03 | Les huit autres files ; CA42 amendé (tableau unique, hors délai en tête) |
| E16.2-T01 à T03 | e2e, axe | 04 | 8 colonnes, recherche, période ; rejeu sur la seule vue provisoire |
| E05.1-T01 à T10 | e2e, unitaire, axe | 05, 05b | Dossier, colonne, refus, entrée suivante, états de verrou, page soumise |
| E05.2 à E05.9 (T01, T02) | e2e, unitaire, axe | 06 à 09 | Les huit décisions dans le cadre unique |
| E19.1-T01 à T06 | e2e, unitaire, axe | 10 | Fenêtre trop petite, relue contre la maquette |
| RUJ-T1 | unitaire | 01 à 10 | Clés réglementaires de S égales à celles d'avant le jalon (`BT`, instantané `frozen-keys-ruj.json`) |
| RUJ-T2 | unitaire | 05 à 09 | Aucune donnée ni aucun geste perdu : liste « À préserver » de E05 et E05c, file par file |
| RUJ-T3 | e2e | X1 à 09 | Appels et charges inchangés ; aucune ouverture sans geste ; un verrou pris n'est ni doublé ni abandonné en silence |
| RUJ-T4 | visuel | 01b à 10 | Couples N1 à N3 des états dessinés, `E2E_VISUAL=app`, 1 440, 1 280, 1 024 |
| RUJ-T5 | e2e | 01, 01b | Agent : ni « Actions à valider », ni alerte d'équipe, ni revue, ni total qui les compte |
| RUJ-T6 | e2e | 04 | Inscrits : aucune adresse dans le DOM ; aucun nom quand la recherche porte sur une adresse ; terme ni réaffiché ni dans l'adresse |
| RUJ-T7 | statique | 09 | Un seul cadre de décision, un seul gabarit de liste ; anciennes copies absentes |

États dessinés (RUJ-T4) : `proto-bo-accueil` `matin`, `calme` ; `proto-bo-listes` `file`, `file-retard`, `file-vide`,
`inscrits`, `inscrits-recherche` ; `proto-bo-decision` `decision`, `modification`, `refus`, `publie` ; `proto-marque`
`soumise` ; `proto-bo-mobile` `provisoire`. Écarts admis : F0, donnée non servie, INFLUXX ; chacun en `R06b` §7.

Planchers relevés au commit : `PW/case-floors.ts`, `PW/visual/app-case-floors.ts`, `BT/case-floors.ts`.

**Budget e2e (CI)** contre le run 49166815433 (726 s cumulées, 359 parcours), corrigé du bruit par les specs non
touchées ; dépassement = arrêt et accord écrit du fondateur **avant** le commit suivant.

| Commit | Accordé | Déclaré (corps) | Mesuré |
|---|---|---|---|
| 01 | +1 s | | |
| 01b | +5 s | | |
| 02 | +2 s | | |
| 03 | +1 s | | |
| 04 | +1 s | | |
| X1 | 0 | | |
| 05 | +3 s | | |
| 05b | +2 s | | |
| 06, 07, 08, 08b, 09 | +1 s chacun | | |
| 10 | 0 | | |
| **Total** | **+20 s** | | |

## Critère de fin
- [ ] **Neuf files traitées de bout en bout dans le cadre unique** (critère de `lot3bis-plan.md`) : RUJ-T7, les specs de
  file, parcours `staging` de F1.
- [ ] États dessinés conformes à la maquette : RUJ-T4 à deux passes vertes ; écarts inscrits en `R06b` §7.
- [ ] F1a et F1 acceptées par le fondateur (note de `run.md`).
- [ ] Aucun geste perdu : RUJ-T2. Appels inchangés, aucune ouverture sans geste : RUJ-T3.
- [ ] Diff vide des chemins de l'invariant 3 : `git diff <ouverture>~1..HEAD --stat`.
- [ ] Droits et données : RUJ-T5, RUJ-T6, RUJ-T1 verts.
- [ ] Chaque `CA` de E04, E16, E05, E05c, E19.1 nommé par un test, ou listé avec sa raison.
- [ ] axe 0 ; `pnpm check` et `pnpm test:e2e` verts ; budget e2e tenu ou entériné.
- [ ] U-P1, U-P2, U-T5, RUCS-5 (part de RUJ) soldés ; revue sans bloquant ni jalon ouvert ; I-4 attesté.

## Écarts, décisions ouvertes, risques
- **Réponses du fondateur** : `F0.md` (2026-12-14). Reste à relire à F1a : le texte du dialogue « Ce n'était pas moi ».
- **Déjà tranché, non rouvert** : D84, D87 (RU-26, RU-28, RU-30, RU-39), D88 (F7, F8, RU-19), D91, D92, D93. Deux effets
  visibles face à la maquette : « Camille » et non « Camille D. » (aucune initiale servie) ; « Page n » et non « 1 à 20
  sur 28 » (aucun total servi).
- **Lien avec RUK** : l'écran E21.1 reprend la vue provisoire de 04 ; RUK retire alors `ReplayPanel` d'Inscrits, les
  filtres de synchronisation et le lien provisoire du rail.
- **Reliquat repris** (`21` §8 l. 262-263) : U-P1 (02), U-P2 (01, X1), U-T5 (05), RUCS-5 (05, 06, 09), EC-RUC-2 (05 à 09).
  Non repris, à leur échéance : U-P3, U-P4, RUCT-5 à RUCT-7, RUCS-2, RUCS-3. RUDT-4 (coût de `overview` et `attention`) :
  l'écran les appelle pour la première fois, mesure sur `staging` à F1a.
- **Intermittents connus**, à ne pas imputer au jalon : `backoffice.spec.ts:457` et `:1409`.
- **Risques** : X1 touche le verrou de neuf files (d'où son comportement constant et RUJ-T3) ; entre 02 et 03, entre 05 et
  09, deux formes coexistent : chaque commit laisse les neuf files utilisables ; une session concurrente peut modifier
  le même arbre (relire le diff avant `git add`).

## Revue UX (U)

## Revue
