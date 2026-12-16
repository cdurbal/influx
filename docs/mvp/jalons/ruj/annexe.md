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

### `CA` restés non nommés (fix-4, repris par la clôture)

Règle : un `CA` n'est nommé que si les tests qui le citent le prouvent entier. Sur 113 `CA`, avant : 6 en CI, 47 sur les
seuls couples visuels, 60 nulle part (le testeur comptait `CA08` d'`E04.1`, écrit en plage). Après : **78 en CI, 3 sur le
seul visuel** (`E04.1-CA15`, `E05.1-CA03` et `CA12`), **32 non nommés** :

| Écran | `CA` | Raison |
|---|---|---|
| `E04.1` | 03 | ordre des bandeaux sous la barre 1 non asserté |
| | 04 | initiale non servie ; absence d'adresse non assertée |
| | 12 | absence de rafraîchissement automatique assertée pour la seule lecture de la vue d'ensemble |
| | 18 | clic seul, pas le clavier ; repli par défaut hors CI ; « aucun compte nommé sans droit » non asserté |
| | 22 | absence d'action et de montant sur l'accueil non assertée |
| `E16.1` | 04 | message de période inversée non testé sur les files |
| | 10 | retour du navigateur non testé |
| | 12 | raccourcis assertés sur la file 1 seule, `Entrée` pas du tout |
| | 13 | critère documentaire, sans test |
| `E16.2` | 02 | ligne des échecs et son lien non assertés (écran `E21` non construit) |
| | 09 | états du §5 non tous testés |
| | 10 | axe à 768, 1024 et 1440, pas à 1280 (`DS-12a`) |
| `E05.1` | 15 | mise à jour du compteur et « jamais envoyé à la marque » non assertées |
| | 19 | annonce et « aucun appel » non assertés |
| | 20 | annonce et « la plus urgente non verrouillée » non assertées |
| | 21 | états du §5 non tous testés (dernière entrée, logo en échec, hors ligne) |
| | 22 | absence de montant à l'écran non assertée |
| `E05.2` | 03 | que le bloc des lignes marquées soit le cadre identifié n'est pas asserté |
| | 04 | une ligne de journal par geste non assertée par les tests d'écran |
| `E05.3` | 04 | style « secondaire » du second avis non asserté (le responsable requis est prouvé) |
| `E05.4` | 02 | lecture réservée au détenteur non testée (la lecture à la demande l'est) |
| `E05.5` | 03 | une seule pièce dans les tests : l'échec de l'une sans bloquer les autres n'est pas prouvé |
| `E05.6` | 03 | **écart** : la spec dit quatre motifs de réexamen, l'écran en propose 2 sur 4 à une marque ; libellé à corriger |
| `E05.7` | 02 | message d'origine affiché tel qu'envoyé non asserté |
| | 03 | pièces réservées à l'audience refusée et au détenteur non assertées |
| `E05.8` | 02 | service au seul détenteur non testé |
| `E05.9` | 01 | absence de levée de verrou non assertée pour l'administrateur (cf. RUJT-3) |
| | 02 | absence de lien actif non assertée |
| | 03 | absence de seconde émission et de « Proposer » non assertée |
| `E19.1` | 07 | écrans d'erreur non testés à 375 px (`DS-11` couvre connexion, activation, 404, déconnexion) |
| | 08 | absence d'erreur d'hydratation et de clignotement non assertée |
| | 09 | axe non lancé à 844 × 390 (RUJT-8) |

Clauses tenues hors des titres retouchés (`apps/api` inchangé) : `RG36` de `E04.1-CA14` par le test base `RUD-T01.1` ;
journal d'`E16.2-CA03` par `t14-backoffice-accounts-route` ; journal d'`E05.1-CA09` par `apps/api`. Identifiants T en
partie prouvés : `E05.1-T06` (échec de logo toléré non asserté), `RUJ-T7` (gabarit unique de liste non asserté),
`E16.1-T07` (couples visuels sans 768).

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
Ligne R, 2026-12-16, `testeur` et `expert-cybersecurite`, de l'ouverture (`f3f5a5f8`) à `47575f91`. **Bilan : 0 bloquant ;
testeur 1 jalon, 1 avant production, 7 plus tard ; sécurité 0 jalon, 1 avant production, 4 plus tard, aucun veto, I-4
sans objet pour RUJ.** Vitest backoffice 617/617 ; e2e non rejoués. Suite : `fix-4` (RUJT-1, RUJT-2 ; `run.md`, à
valider) ; RUJT-9 et RUJS-1 à la clôture.

### Testeur, jalon
**RUJT-1 — traçabilité `CA` et tests du critère de fin non tenue.** Sur 113 `CA`, 7 nommés dans un test joué en CI
(E04.1-CA01, CA05, CA08, CA11, CA17, CA21, E05.5-CA05), 47 dans les seuls libellés des couples visuels locaux
(`apps/web/e2e/visual/app.spec.ts` l. 349-368), 59 nulle part. Identifiants T absents des titres : E04.1-T02, T03, T04,
T07, T09 ; E16.1-T04, T06, T07 ; E05.1-T03, T06, T07, T08, T10 ; E05.5 à E05.8 (T01, T02) ; E05b.2-T02 ; RUJ-T7.
E05.4-CA04 (« approuver après affichage seulement », `E05c` l. 140) contredit le code et L2GU-21 (avertissement sans
blocage, prouvé par `portfolio-queue.spec.ts`). Correctif (`fix-4`) : identifiants ajoutés aux titres existants ; aux
libellés visuels, seulement ce qu'une capture prouve ; liste des `CA` non nommés avec leur raison, reprise à la
clôture ; E05.4-CA04 corrigé dans `E05c`.

### Testeur, avant production
- **RUJT-2** (traité par `fix-4`) `apps/web/e2e/support/claim-calls.ts` l. 36-70 ne retient que les appels de l'entrée donnée : un `open` fantôme sur l'entrée suivante passerait sur les files 2 à 9 ; relever tous les `POST …/open`, n'en asserter qu'un après la décision.

### Testeur, plus tard
- **RUJT-3** Levée forcée en e2e sur la file 1 seule ; absence de la file 9 non assertée pour un administrateur.
- **RUJT-4** « La file est vide : aucune autre entrée » et « Entrée suivante » sans libellé non testés (`fr.ts` l. 3198-3201).
- **RUJT-5** Saisie conservée assertée sur les files 1, 4 et 7 seulement.
- **RUJT-6** (lu, non reproduit) Après second avis ou réexamen, réduire puis agrandir la fenêtre rappellerait `open` sans geste (`ClaimedEntryFrame.tsx` l. 194).
- **RUJT-7** Couples visuels locaux seuls : à rejouer après tout changement du Shell.
- **RUJT-8** Ni axe à 844 × 390 ni « Page suivante » en e2e.
- **RUJT-9** Colonnes « Déclaré » et « Mesuré » du budget e2e (§ Tests) vides : à remplir à la clôture.

### Sécurité
Aucun veto, 0 bloquant, 0 jalon ; I-4 sans objet pour RUJ.
- **RUJS-1** (avant production) RUDT-4 non mesuré : `overview` relu à chaque navigation et onglet, `attention` à chaque tableau de bord ; mesurer le p95 sur `staging`, l'inscrire en `21` §8.
- **RUJS-2** (plus tard) Session expirée : « Actualiser » affiche « Actualisation impossible » au lieu de renvoyer à la connexion (`HomeScreen.tsx` l. 55-74).
- **RUJS-3** (plus tard, Lot 5) L'étape 2 de « Ce n'était pas moi » repose sur le fondateur seul.
- **RUJS-4** (plus tard) Le décideur en conflit voit les faits non identifiés et « Fiche du compte ».
- **RUJS-5** (plus tard) Réponse `BroadcastChannel` lisible par un script de même origine ; CSP à nonce au Lot 6.
- **Hors grille** (plus tard) `AccountsScreen.tsx` l. 241-244 refait la somme Brevo + Apollo hors de `railCountersOf`.
- **Hors périmètre, que la clôture de RUJ ne couvre pas** : `79b961b7` (D110, migrations 0350 à 0352 : `GRANT` de colonnes, trois fonctions `SECURITY DEFINER`) sans marqueur `security-reviewed:` ; revue dédiée exigée avant toute release vers `production`.
