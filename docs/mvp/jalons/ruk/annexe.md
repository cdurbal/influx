# Jalon RUK — annexe

## Tests
Identifiants des fiches : `E06.1-T01` à `T08` (`E06a` §7 l. 137-148), `E06.2-T01` à `T05` (`E06b` §7 l. 77-85),
`E17.1-T01` à `T06` (`E17` §7 l. 111-120), `E13.1-T01` à `T06` (`E13` §7 l. 136-145), `E21.1-T01` à `T03`, `E21.2-T01`,
`E21.3-T01` à `T04` (`E21a` §7 l. 110-121), `E21.4-T01`, `E21.5-T01` à `T03`, `E21.6-T01`, `E21.7-T01`, `T02` (`E21b` §7
l. 115-125). 86 `CA` (§6 des six fiches) : chaque `CA` couvert figure dans le titre de son test (leçon de RUH, RUJ fix-4).
Un test base d'une fiche déjà soldé par RUD n'est pas repris. `RUK-Tn` : cas propres au jalon.

| Id | Niveau | Commit | Ce qu'il prouve |
|---|---|---|---|
| E06.1-T01 à T08 | e2e, unitaire, axe | 01, 02 | Fiche marque : blocs, ordre, colonne, replis, gestes, états |
| E06.2-T01 à T05 | e2e, unitaire, axe | 03 | Fiche créateur : C62, réseaux, vignettes au geste, aucun tarif |
| E17.1-T01 à T06 | e2e, unitaire, axe | 04 | Sept états, actes par état, correction d'un champ, motifs |
| E13.1-T01 à T06 | e2e, unitaire, axe | 05 | Prérempli, libre, vide, chargement ; facettes ; pages ; paire bloquée |
| E21.1-T01 à T03 | e2e, axe | 06 | Échecs et cas normaux distincts ; rejeu (aperçu, motif, plafond) ; redirection |
| E21.2-T01, E21.3-T01 à T04 | e2e, unitaire, axe | 07 | Liste ; une action : pair, seul après 60 s avec justification, attendre, conflit |
| E21.4-T01, E21.5-T01 à T03 | e2e, axe | 08 | Invitations ; comptes internes, secours ; invitation d'admin en double validation |
| E21.6-T01 | e2e, axe | 09 | Apollo : réglages, pays, base légale, notice d'attente |
| E21.7-T01, T02 | e2e, unitaire, axe | 10 | Santé : six sections, refus tracé d'un agent, relecture à 60 s |
| RUK-T1 | unitaire | 01 à 10 | Clés réglementaires de S égales à celles d'avant le jalon (`BT`, instantané `frozen-keys-ruk.json`) |
| RUK-T2 | unitaire | 01 à 10 | Aucune donnée ni aucun geste perdu : « Fonctionnalités à préserver », écran par écran |
| RUK-T3 | e2e | 07 à 09 | Double validation : appels, charges, 60 s, mot de passe et code, justification, aucun mode dégradé pour la recherche |
| RUK-T4 | e2e | 01, 03, 04, 05 | Lectures journalisées : une par ouverture de fiche, un visuel par geste, une par recherche ; aucun appel sans geste |
| RUK-T5 | visuel | 01 à 10 | Couples N1 à N3 des états dessinés, `E2E_VISUAL=app`, 1 440, 1 280, 1 024 |
| RUK-T6 | statique | 06, 10 | Vue provisoire des échecs, `accounts-failures.tsx`, pastilles `syncState` absents d'Inscrits ; un gabarit C61 |
| RUK-T7 | e2e | 06 à 10 | Agent : écrans administrateur absents du rail, refus tracé à l'adresse directe |

États dessinés (RUK-T5) : `proto-bo-fiche-compte` `marque`, `corriger`, `calme`, `createur` ; `proto-bo-campagne`
`ouverte`, `validation`, `pause`, `close`, `corriger` (selon P, E17-Q01) ; `proto-bo-recherche` `prerempli`, `libre`,
`vide`, `chargement` ; `proto-bo-admin` `synchro`, `synchro-normaux`, `dv-liste`, `dv`, `dv-degrade`, `invitations`,
`invitation-creee`, `comptes`, `apollo`, `sante`. Écarts admis : F0, donnée non servie, INFLUXX, D93 ; chacun en
`R06b` §7, et dans `PW/visual/app-deviations-ruk.ts`.

Planchers relevés au commit : `PW/case-floors.ts`, `PW/visual/app-case-floors.ts`, `BT/case-floors.ts`.

**Budget e2e (CI)** contre le run 49882228585 (`2c721743`) ; s'il n'a pas joué l'e2e, 49822416125 (925 s cumulées,
366 parcours). Corrigé du bruit par les specs non touchées ; dépassement = arrêt et accord écrit du fondateur **avant**
le commit suivant.

| Commit | Accordé | Déclaré (corps) | Mesuré |
|---|---|---|---|
| 01 | +3 s | | |
| 02 | +3 s | | |
| 03 | +2 s | | |
| 04 | +2 s | | |
| 05 | +3 s | | |
| 06 | +2 s | | |
| 07 | +2 s | | |
| 08 | +1 s | | |
| 09 | +1 s | | |
| 10 | +1 s | | |

## Critère de fin
- [ ] Aucun geste d'exploitation perdu : RUK-T2 vert, table « à préserver » → test dans le corps de C.
- [ ] Double validation intacte : RUK-T3 vert ; diff de `DualControlScreens` relu par R (I-4 de 07 et 08).
- [ ] États dessinés conformes : RUK-T5 vert à deux passes `E2E_VISUAL=app` ; écarts au `R06b` §7.
- [ ] Vue provisoire des échecs retirée : RUK-T6 ; `/inscrits?syncState=failed` mène à E21.1.
- [ ] Clés gelées (RUK-T1) et lectures journalisées (RUK-T4) inchangées ; diff serveur vide (`git diff --stat`).
- [ ] 86 `CA` : table `CA` → test, aucun non nommé sans raison écrite.
- [ ] `pnpm check`, puis `pnpm test:e2e` verts ; budget mesuré ou entériné à F1.
- [ ] F1a et F1 du fondateur ; U sans bloquant ni jalon ouvert ; R soldée, attestation I-4 si due.

## Écarts, décisions ouvertes, risques
- **Réponses du fondateur** : `F0.md` (2026-12-16, « recommandés partout »).
- **Déjà tranché, non rouvert** : D84 ; D87 (RU-26 principe ; RU-39 : règles du code, motif obligatoire, états figés,
  brief entier ; RU-41 : sécurité de la double validation conservée ; RU-42 : vignettes au geste) ; D91 ; D93 (lectures de
  RUD ; désactivation au Lot 5 ; adresse entière, aucun masquage, dernière connexion retirée ; objet sans alias) ;
  réponses 1 et 2 du fondateur du 2026-11-13 (L3C) ; D109 (groupes du rail, lettres, heure).
- **Reliquat repris** (`21` §8 l. 263-279) : RUCS-5 (01, 03), U-T2 (05), RUDS-6 et EC-RUD-S-1 (05, mesure à F1),
  somme Brevo + Apollo hors `railCountersOf` (06), R4 `StateCell` restant (05), vue provisoire de RUJ (06). Non repris :
  RUJT-3 à RUJT-8, RUJS-2 à RUJS-5.
- **Intermittents connus**, à ne pas imputer au jalon : `backoffice.spec.ts:457` et `:1409`.
- **Risques** : `AccountScreen.tsx` (829 l.) partagé par 01 à 03 : chaque commit laisse les deux fiches utilisables ;
  07 touche la confirmation d'identité : comportement constant prouvé avant la forme ; une session concurrente peut
  modifier le même arbre (relire le diff avant `git add`).

**Relevés en exécution (2026-12-17, lignes 01 à 03)**
- EC-RUK-03-1 : « Voir le profil anonyme » (A, `modele-archi.md` §3, ligne 03) **non livré** ; accordé avant F1a (fondateur, 2026-12-17), ligne 03b.
- Intermittents vus en CI, hors diff (run 50053946369), reliquat : `db-tests/t1-anonymisation.test.ts:4272` (`/88/` trouvé dans un UUID tiré au hasard) ; `search-shortlists-route.test.ts:692` (« exact followers » dans un refus, cause non vérifiée) ; `brand-profile.spec.ts:1298` (course sur `?step=1`) ; démarrage Docker d'un job base.
- Idem, ligne 03b : `backoffice-queue.spec.ts:1294` et `verification-backoffice.spec.ts:468` rouges à la passe groupée locale, verts seuls ; run 50070659412 : stack Supabase locale non démarrée, vert au rejeu.

- Ligne 06 (b4d10150) : EC-RUK-06-3, une ligne ajoutée à `BACKOFFICE_PAGE_MODELS` (`packages/contracts`), hors invariant 3, imposée par la route de F0 1 (à dire à F1). À soumettre à F1 : « Cas normaux » sans pastilles Destination ni Cause ; ancienneté « 26 h » et non « 1 j 2 h ».
- Couples `E08.1:fil` et `E08.2:fiche` rouges en local hors diff (écrans créateur, origine non recherchée) : à traiter avant la fin du jalon.

## Revue
(rempli par `/jalon-run` : `RUKT-n`, `RUKS-n`, `RUKU-n`, une ligne chacun)
