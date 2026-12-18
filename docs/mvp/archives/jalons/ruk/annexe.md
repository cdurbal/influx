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
| 01 | +3 s | non chiffré par commit | cumul : voir ci-dessous |
| 02 | +3 s | non chiffré par commit | cumul : voir ci-dessous |
| 03 | +2 s | non chiffré par commit | cumul : voir ci-dessous |
| 04 | +2 s | non chiffré par commit | cumul : voir ci-dessous |
| 05 | +3 s | non chiffré par commit | cumul : voir ci-dessous |
| 06 | +2 s | non chiffré par commit | cumul : voir ci-dessous |
| 07 | +2 s | non chiffré par commit | cumul : voir ci-dessous |
| 08 | +1 s | non chiffré par commit | cumul : voir ci-dessous |
| 09 | +1 s | non chiffré par commit | cumul : voir ci-dessous |
| 10 | +1 s | non chiffré par commit | cumul : voir ci-dessous |

**Mesuré à la clôture (C, 2026-12-18)** : les commits d'écran de RUK n'ont pas chacun leur run (un push par lot) ; mesure du jalon, cumul des trois shards « Browser journeys » : 983 s (run 49882228585, `2c721743`) puis 953 s (run 50273983100, `9588bcd6`, tout RUK et fix-4 à fix-8), soit **-30 s bruts** contre +20 s accordés (3 + 3 + 2 + 2 + 3 + 2 + 2 + 1 + 1 + 1) ; l'intermédiaire 876 s (run 50252528340, `13bd98ad`) montre un bruit de ±100 s entre deux runs. Correction du bruit par les specs non touchées : non calculable sans rapport par spec ; le dépassement n'est pas en cause. **Budget tenu.** En local : 375 parcours (366 à la fiche, 370 à RUJ), 15,7 min.

**`CA` de E06.1 et E06.2 (fix-6, RUKT-1)** : les 26 sont nommés dans un test de comportement. Preuve partielle, une raison
chacun (reprise par C) :
- E06.1-CA05 : « avec l'heure » non prouvé, l'heure n'est pas servie (EC-RUK-A-2, texte sans heure) ; la mention et la
  ligne unique par ouverture le sont.
- E06.1-CA17 : axe et défilement à 1 440 (fiche) et à 1 024 (DS-12a) ; 768, 1 280 et la fiche à 375 px (C67 seul, aucune
  lecture derrière) sans test, RUKT-6.
- E06.2-CA07 : le chemin administrateur (double validation) et le bouton réservé de l'agent sont prouvés ; « créateur
  actif seulement » n'a pas de test (compte suspendu), la règle est dans `AccountRareGestures`.
- E06.2-CA08 : ni tarif ni message dans les entrées, l'activité et les propriétés, et « (vous) » : prouvés ; « donnée d'un
  autre compte » sans test (relève du serveur : `db-tests`).
- E06.2-CA09 : axe à 1 440 seulement ; 768, 1 024, 1 280 et 375 px sans test, RUKT-6.
Décompte avant, puis après (comportement · visuel seul · nulle part) : E06.1 5 · 6 · 6, puis 17 · 0 · 0 ; E06.2 0 · 6 · 3,
puis 9 · 0 · 0. Libellés des couples : E06.1-CA05, E06.1-CA15 et E06.2-CA09 retirés (aucune capture ne les prouve).

**`CA` de E17.1, E13.1, E21.1 à E21.7 (fix-7, RUKT-1)** : les 60 sont nommés dans le titre d'un test de comportement. Preuve
partielle, une raison chacun (reprise par C) :
- E17.1-CA05 : une ligne `campaign.record_read` par ouverture et l'heure dite égale à `asOf` de la réponse : prouvés.
- E17.1-CA11 : champ, valeur actuelle, motif, commentaire de « Autre » (correction) et fiche figée en pause : prouvés ;
  « seulement dans les états admis par la base » : brouillon (offert), validation, publiée, en pause (non offert) ; close
  couvert par CA13.
- E17.1-CA15 : axe à 1 440 sur le brouillon, la validation, la pause et la close, et à 1 280 sur la vue créateur ; 768,
  1 024, 1 280 (fiche) et C67 sous 768 px sans test, RUKT-6.
- E13.1-CA03 : filtres internes séparés, nommés et dans le bloc identifié seul : prouvés ; « absents de toute réponse à une
  marque » sans test e2e (relève du serveur : `db-tests/creator-identified-search-door.test.ts`, la porte de la marque
  refuse G).
- E13.1-CA14 : chargement (réponse retenue par `page.route`) : cadre, barre, titre, `aria-busy` et axe à 1 280 ; axe à
  1 440 et débordement à 768 sur l'état prêt ; axe à 768 et 1 024 et C67 sous 768 px sans test, RUKT-6.
- E21.1-CA02 : « plus ancien » omis quand `oldestAt` n'est pas servi, aucun chiffre ni compte quand le résumé n'est pas lu
  (503) : prouvés.
- E21.3-CA02 : bandeau, décompte annoncé (`aria-live`), justification de 20 caractères exigée : prouvés ; « la base refuse
  une confirmation anticipée » sans test e2e (`db-tests/t8-dual-control.test.ts`, PD2) ; aucun mode dégradé pour la
  recherche : prouvé (DS-12b).
- E21.3-CA06 : confirmée, expirée et abandonnée, jouées sur une action lue par son adresse (réponses simulées), aucun
  geste et la raison dite : prouvés ; le cas d'une action réelle sans objet lisible relève de CA03.
- E21.3-CA07 : axe à 1 024 et 1 440 sur la liste et l'action en mode différé ; l'écran de confirmation d'identité, 768 et
  1 280 sans test, RUKT-6.
- E21.7-CA04 : axe à 1 024 et 1 440 pour la santé, Apollo et les comptes internes, à la largeur du parcours pour les
  invitations ; 768, 1 280 et C67 sous 768 px sans test, RUKT-6.
Décompte avant, puis après (comportement · visuel seul · nulle part) : E17.1 12 · 1 · 2, puis 15 · 0 · 0 ; E13.1 8 · 3 · 3,
puis 14 · 0 · 0 ; E21.1 5 · 1 · 0, puis 6 · 0 · 0 ; E21.2 2 · 0 · 0, inchangé ; E21.3 4 · 1 · 2, puis 7 · 0 · 0 ; E21.4 5 · 0 ·
0, inchangé ; E21.5 3 · 0 · 1, puis 4 · 0 · 0 (CA02 et CA03 au titre du parcours des comptes internes) ; E21.6 3 · 0 · 0,
inchangé ; E21.7 3 · 0 · 1, puis 4 · 0 · 0. Total des 60 : 45 · 6 · 9, puis 60 · 0 · 0. Libellé de couple retiré :
E21.1-CA02 sur `E21.1:synchro` (une capture ne prouve pas une omission).

## Critère de fin
- [x] Aucun geste d'exploitation perdu : RUK-T2 vert, table « à préserver » → test dans le corps de C.
- [x] Double validation intacte : RUK-T3 vert ; diff de `DualControlScreens` relu par R (I-4 de 07 et 08).
- [x] États dessinés conformes : RUK-T5 vert à deux passes `E2E_VISUAL=app` ; écarts au `R06b` §7.
- [x] Vue provisoire des échecs retirée : RUK-T6 ; `/inscrits?syncState=failed` mène à E21.1.
- [x] Clés gelées (RUK-T1) et lectures journalisées (RUK-T4) inchangées ; diff serveur vide (`git diff --stat`).
- [x] 86 `CA` : table `CA` → test, aucun non nommé sans raison écrite.
- [x] `pnpm check`, puis `pnpm test:e2e` verts ; budget mesuré ou entériné à F1.
- [x] F1a et F1 du fondateur ; U sans bloquant ni jalon ouvert ; R soldée, attestation I-4 si due.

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

- **RUKU-1 · jalon** · Fiches et campagne : double gouttière, `PageFrame variant="bo"` (`px-8 py-6`, `ui/page-frame-classes.ts:16`) dans un `main` déjà espacé. À 1440, contenu à x=336 (fil et maquette 288), 32 px en trop en haut ; à 1280, « Modifiée le », « Action » (Retirer), « Mesure », « Échéance » passent sous le défilement. `AccountScreen.tsx:107,117,169`, `CampaignRecordScreen.tsx:89,99,111`. Correction : retirer ce padding ; si la fiche créateur déborde encore (43 px), dates courtes comme la maquette.
- **RUKU-2 · jalon** · Recherche, « Voir le visuel » : le bouton disparaît et le focus tombe sur `body` (états prêt et échec) ; `j` repart de la première carte. `IdentifiedResults.tsx:230` (`CoverFrame`). Correction : focaliser l'image ou le cadre, comme `CreatorVisual.tsx` (L2GU-10).
- **RUKU-3 · jalon** · Fiches, synchronisations : « synchronisé / Synchronisé » sur chaque service à jour (maquette : une ligne). `AccountSide.tsx:133-139`. Correction : pas de ligne de cause quand `cause === "synced"`.
- **RUKU-4 · jalon** · Marque d'identité ▮ des titres « Réseaux et audience » et « Interlocuteur » en blanc, violette ailleurs. `AccountCreatorBlocks.tsx:129`, `AccountBrandBlocks.tsx:193`. Correction : `IdentifiedMark`.
- **RUKU-5 · jalon** · « À traiter » : chevron de fin de ligne de la maquette absent (lignes cliquables) ; l'écart est listé sans raison. `AccountTodo.tsx:55-80`. Correction : `ChevronRightIcon` en fin de ligne (`RowList` `todo`).
- **RUKU-6 · jalon** · Santé, « Groupes d'erreurs » : la table déborde de 286 px à 1440 (533 à 1024) ; « Première », « Versions » et l'action « Détail » sont hors écran. « Erreur » = 280 px (17,5 rem, conforme au minimum). `HealthErrors.tsx:289`. Correction : resserrer « Route » (280 px), replier « Première » et « Versions » dans « Détail » ou une bulle.
- **RUKU-7 · jalon** · Sources de registre : depuis le passage à `DenseTable` (cellules `nowrap`), débordement de 124 px à 1440 (515 à 1024) ; « Statut » et « Modifier » hors écran. `RegistrySourcesScreen.tsx:87`. Correction : autoriser le retour à la ligne de la colonne « Source » (lien qui répète le nom).
- **RUKU-8 · avant production, à dire à F1** · Disponibilité : lignes de 49 px (maquette 36), ligne « n échecs sur N » et colonne « Durée » en plus ; « 30 j » rogné de 22 px à 1024 et 768. Proposé : échecs en bulle.
- **RUKU-9 · avant production** · « Annuler » dans « Modifier la source » : focus sur `body` (antérieur au jalon) ; `RegistrySourcesScreen.tsx:267`.
- **RUKU-10 · avant production** · « Annuler » de la confirmation d'identité : focus sur `body` (antérieur, `ActionFeedback.tsx`).
- **RUKU-11 · avant production** · Titres de campagne et adresses longs : tables `nowrap`, dernières colonnes et actions sous défilement (invitations à 1024, adresses de test).
- **RUKU-12 · plus tard** · Liens « nouvel onglet » des en-têtes et « Page publique » : chevron au lieu de l'icône externe (`ui/ActionLink.tsx`, `go`).
- **RUKU-13 · plus tard** · Fiches : initiales « T& » (maquette « T&T ») ; noms de campagne non gras ; état de badge en texte, sans pastille ni icône ; « Voir le visuel » sur deux lignes.
- **RUKU-14 · plus tard** · Double validation : « Portée » et « Réversible » hors de la liste des propriétés ; « Réversible : non » au retrait de badge alors que les conséquences annoncent la contestation.
- **RUKU-15 · plus tard** · Recherche : « Voir le visuel » en haut de carte mais après « Tout voir » à la tabulation ; forced-colors, barre de 4 px du bloc identifié perdue (le texte reste).
- **RUKU-16 · plus tard** · Réglages de recherche : « Taille de page | Taille de page : 12 » (7 lignes, antérieur) ; santé : courbes sans cadre visible ; « Créateurs compatibles » : aide détachée de son bouton.
- **RUKU-17 · F1** · Écarts à soumettre : losange au lieu de l'œil et bandeau identifié sans fond ; phrases d'aide ajoutées ; « À traiter » titré par la file ; « 26 h » sans « (dans 23 h) » ; rail sans « Recherche » ; alias avant l'identifiant ; phrase Apollo ; comptes internes sans « 3 campagnes » ni dernière connexion (D93) ; portfolio sans le visuel en attente.

### Ligne R (2026-12-18)
`testeur` et `expert-cybersecurite`, plage `2c721743..2770a548`. **Bilan : 0 bloquant ; testeur 5 jalon, 3 avant
production, 4 plus tard ; sécurité 0 jalon, 1 avant production, 4 plus tard, aucun veto.** Production autorisée sous
condition : commit d'attestation à deux lignes (RUKS-1) poussé avant la PR `release/… → production`. Suite : `fix-4` à
`fix-8` (`run.md`, à valider) ; RUKT-5 et RUKS-1 à la clôture (`cloture.md`).

#### Testeur, jalon
**RUKT-1 — 39 `CA` sur 86 sans test comportemental nommé (invariant 15).** 19 sans aucun test nommé : E06.1-CA04,
CA10 à CA14, CA16, CA17 ; E06.2-CA06 à CA08 ; E13.1-CA03, CA09, CA12 ; E17.1-CA05, CA15 ; E21.3-CA06, CA07 ;
E21.7-CA04. 20 nommés sur un seul couple visuel (`apps/web/e2e/visual/app.spec.ts` `CASES_OF_COUPLE` l. 357-395) :
E06.1-CA01, CA02, CA05 à CA08 ; E06.2-CA01 à CA05, CA09 ; E13.1-CA01, CA05, CA14 ; E17.1-CA07, CA11, CA13 ;
E21.1-CA02 ; E21.3-CA02. Plusieurs sont couverts sans être nommés (E06.1-CA12 par `backoffice.spec.ts:289`). `CA`
d'axe : E06.1-CA17, E17.1-CA15, E21.3-CA07, E21.7-CA04. Correctif : identifiant au titre des tests qui couvrent déjà ;
tests manquants écrits (dont RUKT-2, RUKT-3) ; une raison par `CA` laissé sans test, au corps de C. → `fix-6` (fiches),
`fix-7` (campagne, recherche, administration) ; E06.1-CA16 par `fix-4`, E06.1-CA04 par `fix-5`.

**RUKT-2 — gestes administrateur de « Données personnelles » sans test.** Levée d'une désinscription Brevo, approbation
d'une demande « mes données » menant à la double validation, historique paginé par 50 (« Événements plus anciens ») :
aucun test ; `apps/web/e2e/account-record.spec.ts:228-236` ne vérifie que le texte et le bouton désactivé d'un agent.
`AccountRareGestures.tsx` (l. 264-445) et `use-account-record.ts` `more()` (l. 200-214, échec de page avalé en silence)
non testés. Scénario : administrateur, marque avec demande ouverte et suppression Brevo. Correctif : levée = un appel
avec motif ; approbation = arrivée sur `/double-validation/:id` ; « Événements plus anciens » = 50 de plus et une seule
ligne `history.account_read` par ouverture (RUK-T4), ou décision écrite contraire. → `fix-4`.

**RUKT-3 — « saisie gardée sur erreur » (invariants 13 et 14, `15` RG116) prouvée pour la seule correction de compte**
(`account-record.spec.ts:195-226`). Correctif : un test par famille (correction d'un champ de campagne ; pause, reprise,
clôture dans `campaign-record.spec.ts` ; création du brouillon E06.1-CA04 ; correction de compte ; rejeu), motif et
commentaire saisis, réponse 409 ou 422 simulée par `page.route`, valeurs conservées ; pour les actes de campagne,
aller-retour repli fermé puis rouvert. → `fix-5`.

**RUKT-4 — couples visuels `E08.1:fil` et `E08.2:fiche` rouges en local** (§ Écarts, l. 84) ; aucun commit ne les
solde. Correctif : les rejouer ; toujours rouges, trouver l'origine (écrans du créateur) ou les inscrire en écart à faire
accorder par le fondateur. → `fix-8`.

**RUKT-5 — à la clôture, sans fix.** Table « Budget e2e » (§ Tests) vide ; indicatif : cumul des shards « Browser
journeys » 983 s (run 49882228585) → 876 s (run 50252528340). `app-deviations-ruk.ts` reste `submitted` alors que F1 a
accordé : ne pas changer (convention de RUJ, `apps/web/tests/visual-compare.test.ts:887`). Table `CA` → test (RUKT-1)
au corps de C. → `cloture.md`.

#### Testeur, avant production
- **RUKT-6** Axe à 1 024 non prouvé pour E06.2, E17.1 (cinq états), E13.1, E21.1 ; `expectWithinWorkZone` ne joue jamais 1 024 (à ajouter après décision sur RUKU-11).
- **RUKT-7** Aucun test d'inclusion dans `data-identified-frame` ni d'absence hors cadre de l'e-mail, du téléphone et du lien de l'interlocuteur (à co-construire avec `expert-cybersecurite`).
- **RUKT-8** Instables à traiter ou classer : `backoffice.spec.ts:457`, `:1409`, `backoffice-queue.spec.ts:1294`, `verification-backoffice.spec.ts:468`, `brand-profile.spec.ts:1298`, `t1-anonymisation.test.ts:4272`, `search-shortlists-route.test.ts:692` ; `dateBackAttempts` (date à 2000) dépend d'une base partagée.

#### Testeur, plus tard
- **RUKT-9** Test unitaire de `toggledSelection` et `normalLinesOf`.
- **RUKT-10** Scinder le test unique d'`account-record.spec.ts`.
- **RUKT-11** `app-deviations-ruk.ts` (6 895 lignes d'écarts) à relire à chaque refonte de gabarit.
- **RUKT-12** RUK-T5 (couples N1 à N3) ne joue qu'en local (`E2E_VISUAL=app`), pas en CI.

#### Sécurité
Aucun veto, 0 bloquant, 0 jalon ; livraison vers `production` autorisée sous condition de RUKS-1.
- **RUKS-1** (avant production) `modele-secu.md:118` (corrigé) n'avait que la ligne `covers` ; `packages/test-kit/scripts/check-security-review.ts:224` exige aussi `security-reviewed: <date>`. Clôture : commit `docs(mvp): RUK security review`, corps `security-reviewed: 2026-12-18` et `security-reviewed: 2026-12-18 covers 5a26cf4f 864a1dd6 cd4d86a1 adcd8db7`, poussé avant la PR.
- **RUKS-2** (plus tard) `DualControlScreens.tsx:619-627` : « Confirmer » actif pendant la confirmation d'identité (second `…/confirm` inutile, 403 sans effet) ; le masquer ou le désactiver tant que `action.reauth`.
- **RUKS-3** (plus tard) `apps/api/db-tests/rud-joined-selection-route.test.ts:619` : ajouter `list_not_configured` marque (`brevo_list_advertisers`) et créateur (`brevo_list_creators`).
- **RUKS-4** (plus tard, à surveiller) `preview-channel.ts` (BroadcastChannel) sûr tant que la CSP à nonce reste et qu'aucun script tiers n'est chargé ; à revérifier à chaque changement de CSP ou de `next.config.ts` du backoffice.
- **RUKS-5** (plus tard) EC-L3G-10-1 : le 403 de `/v1/bo/settings/search` n'est pas journalisé (Lot 5).

## Clôture (C, 2026-12-18)
**Preuves du critère de fin**
- RUK-T2 et table « à préserver » → test : un test nommé par geste dans `account-record.spec.ts`, `account-creator.spec.ts`, `campaign-record.spec.ts`, `backoffice-identified-search.spec.ts`, `backoffice.spec.ts` ; les gestes d'administrateur de « Données personnelles » par fix-4 (`b57b2d9b`).
- RUK-T3 (double validation) : `backoffice.spec.ts`, `verification-revocation.spec.ts` ; 07 et 08 relus par R, I-4 sans objet bloquant (aucun veto).
- RUK-T5 : `E2E_VISUAL=app`, deux passes : 110/111 puis 111/111. La première a montré `E05b.2:soumise` (couple de RUJ) rouge de ses seuls nombres (−16 px de gouttière après fix-1, mêmes causes) : recalé par `05219a36` (`test(web)`), couple vert au rejeu seul et à la seconde passe complète. Écarts : `06b` §7 ; `app-deviations-ruk.ts` reste `submitted` (convention de RUJ, `visual-compare.test.ts:887`).
- RUK-T6 : `accounts-failures.tsx` supprimé (ligne 06, `b4d10150`), `/inscrits?syncState=failed` mène à E21.1.
- RUK-T1 et RUK-T4 : verts dans `pnpm check` et `test:e2e` ; clés gelées 194, aucune lecture ajoutée.
- Diff serveur (`git diff --stat 2c721743..HEAD -- apps/api supabase packages/contracts packages/domain apps/web/src packages/ui`) : le seul champ `setting` (06a, FA a : `sync-failures-routes.ts`, `backoffice-actions.ts`, test base associé) et une ligne de `BACKOFFICE_PAGE_MODELS` (EC-RUK-06-3, F1) ; aucune migration, aucun `GRANT`.
- `pnpm check` : détail dans `run.md` § Mesures de clôture ; `pnpm test:e2e` : 375/375 (un parcours de `landing-signup.spec.ts` intermittent à la première passe, vert au rejeu).
- I-4 : `check-security-review.ts 2c721743 HEAD` vert ; RUKS-1 soldé par le commit d'attestation `docs(mvp): RUK security review`.

**Écran → commit → spec**
| Écran | Commit | Spec (`apps/web/e2e`) |
|---|---|---|
| E06.1 fiche marque | 786ed46c, 83407012 | `account-record`, `campaign-record`, `verification-revocation` |
| E06.2 fiche créateur, profil anonyme | 42799124, db68411b | `account-creator`, `visual/app` |
| E17.1 campagne | bb0bf8b4 | `campaign-record`, `visual/app` |
| E13.1 recherche identifiée | 7d89e0fb | `backoffice-identified-search`, `visual/app` |
| E21.1 échecs de synchronisation | 5a26cf4f, b4d10150 | `backoffice`, `backoffice-home`, `visual/app` |
| E21.2, E21.3 double validation | 864a1dd6 | `backoffice`, `verification-revocation`, `visual/app` |
| E21.4, E21.5 invitations, comptes internes | cd4d86a1 | `backoffice`, `visual/app` |
| E21.6 Apollo, recherche, registres | adcd8db7 | `backoffice`, `visual/app` |
| E21.7 santé | 824cb801 | `backoffice`, `visual/app` |
Corrections : fix-1 à fix-3 (`809ba4fe`, `4eb6ddf4`, `be65dc8e`, `13bd98ad`), fix-4 à fix-8 (`b57b2d9b`, `4ffc463c`, `b103e2d6`, `e7ad9a80`, `9588bcd6`).

**Table `CA` → test (86)** : tous nommés dans le titre d'un test de comportement (fix-6 : 26 de E06.1 et E06.2 ; fix-7 : 60 des autres fiches). Aucun `CA` sans test ni visuel seul ; 12 preuves partielles, une raison chacune, dans les blocs de fix-6 (E06.1-CA05, CA17 ; E06.2-CA07 à CA09) et de fix-7 (E17.1-CA11, CA15 ; E13.1-CA03, CA14 ; E21.3-CA02, CA07 ; E21.7-CA04) ci-dessus ; reprises au `21` § 8 (« RUK réserves »).

**Composants et fichiers retirés** : `accounts-failures.tsx` (vue provisoire des échecs d'Inscrits, RUJ), `lib/brand-preview-channel.ts` (remplacé par le canal d'aperçu de la fiche). Copies de `ui/` : jumeaux inchangés (G8).

**`EC-RUK-*`** (détail aux corps de commit) : 01-1 à 7 (fiche de marque) ; 02-1 à 7 (replis, Brevo, lancement de badge) ; 03-1 (« Voir le profil anonyme », soldé par 03b) ; 05-1 à 4 ; 06-1 à 3 (dont 06-3, ligne de `BACKOFFICE_PAGE_MODELS`) ; 07-1 à 4 ; 08-1 à 5 ; 09-1 à 5 (09-1 : `parseCountryList` sans appelant, à retirer, reliquat) ; 10-1 à 5 ; A-2 ; B-1 ; fix-1 EC 1-3.

**Mesures** : budget e2e ci-dessus ; mémoire des 20 couvertures (RUDS-6, EC-RUD-S-1) non mesurée : ni l'API ni `COVERS_MAX` n'ont changé, la mesure demande les journaux d'`api` sur `staging` avec du volume ; reportée à RUL.
