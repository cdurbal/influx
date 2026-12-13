# Jalon RUH — annexe

## Tests
Identifiants des fiches (`E02.1-T01`… : `E02` §7 l. 177-194 ; `E02b.1-T01`… : `E02b` §7 l. 197-212 ; `E09.1-T01`…,
`E09.2-T01`…, `E09.3-T01`… : `E09` §7 l. 173-194 ; `E15.1-T01`… : `E15` §7 l. 102-111) ; ce tableau en donne le niveau et
le commit. Les `*.visual.spec.ts` des fiches (E02.1-T06, T10 ; E02b.1-T07 ; E09.1-T03) ne sont pas créés : leur visuel
passe par les couples de `e2e/visual/app.spec.ts` (RUH-T4), comme en RUF et RUG. `RUH-Tn` : cas propres au jalon.

| Id | Niveau | Commit | Ce qu'il prouve |
|---|---|---|---|
| E02.1-T01, T02, T07 à T09 | e2e, unitaire | 02 | Fermé, dialogue, pastilles, campagne, adresse ; 0 et 4 identiques ; facettes contre le contrat ; vue (`tests/creator-search-view.test.ts`) |
| E02.1-T03 à T05, T11 | e2e, axe | 03 | Cartes, raisons, tri, pages sans total, rien d'identifiant ; cœur, compteur, barre fixe ; carrousel clavier et tactile |
| E02b.1-T01, T03, T04, T06, T09 | e2e, unitaire | 04 | Profil entier sans identifiant, région ; mosaïque, carrousel, galerie, focus ; champs servis, D61 ; barres par tranche ; états et refus |
| E02b.1-T02, T05, T08 | e2e, axe | 05 | Ajout, retrait, encadré, barre, annonce ; « Lire la suite » ; fin de page sous 1 024 |
| E09.1-T01, T02 | e2e | 06 | Liste, ouverture, vide, création repliée, refus, focus ; dernier ajout et vignettes servis |
| E09.2-T01 à T08 | e2e, unitaire, axe | 07 | Cartes, bascule, tableau, 768 ; nom, campagne ; retrait ; notes (500, échec) ; suppression confirmée ; bornes |
| E09.3-T01 à T04 | e2e, base existante | 08 | Demande dans la sélection, jointe, décochée, vide ; échéance, double clic ; CA39.1 à CA39.5 (`apps/api/db-tests`, inchangés) |
| E15.1-T01 à T04 | e2e, unitaire, axe | 09 | Aperçu aux quatre largeurs ; onglets, tranches puis exact ; non publié, sans visuel, « après » vide ; décor inerte |
| RUH-T1 | unitaire | 02 à 10 | Clés réglementaires de S : FR et EN égales à celles d'avant le jalon (`tests/frozen-keys.test.ts`, `fixtures/frozen-keys-ruh.json`) |
| RUH-T2 | e2e, unitaire | 03 à 09b | Anonymat (RUBS-3) : charge rendue sans nom, initiale, ville non servie, lien de réseau ; pastille de l'alias et ancienneté au mois selon S2 (`modele-secu-anciennete.md` §4) ; `alt`, titre, adresse et `data-*` sans identité |
| RUH-T3 | e2e | 02 à 08 | Serveur inchangé : appels et charges interceptés ; une lecture par alias ; lectures d'images par page sous la borne de A ; `shortlistId`, jamais d'alias |
| RUH-T4 | visuel | 02 à 09 | Couples N1 à N3 des 16 états, `E2E_VISUAL=app`, largeurs de `R05` §2 |
| RUH-T5 | e2e | 02 à 09 | États sans maquette (§5 des fiches, E09 §10) selon B (familles F1 à F8, D88) |
| RUH-T6 | e2e | 05, 07 | Clavier seul : filtres, carte, profil, ajout, sélection, note, demande ; focus rendu à chaque fermeture |
| RUH-T7 | statique, e2e | 03 à 09 | Aucun montant : T16 (`packages/test-kit/tests/t16-static.test.ts`) ; six écrans sans tarif, budget, taux ni « € » |
| RUH-T8 | base, unitaire | 11 | Envoi groupé : profil et demandes en une transaction ; tout ou rien (profil incomplet, RG14, RG60, code expiré) ; RG12 au dépôt, aucune audience examinée ni badgée avant la propriété ; propriété refusée : sort de l'audience selon P ; journal ; RG88 ; T14 (marque, autre créateur) |
| RUH-T9 | e2e | 12 | Étape « Réseaux » : aucune visite n'ouvre de code ; code au geste, capture déposée sans nom de fichier ; un clic = un appel (double clic compris) ; refus groupé avec focus ; confirmation ; demandes reprises dans « Mes vérifications » |
| RUR-T1 à T6 | e2e, unitaire | 11b | Réseaux en pages (D100, CA75 à CA94) : liste, page, adresse et code inconnu, retour et focus, ajout et retrait, manques ; specs reprises (`rur-reseaux-en-pages.md` §9) ; écarts visuels réaccordés par cause D100 |
| RUH-AX | axe | 02 à 12 | 0 règle à 375 et 1 440 sur chaque écran, FR et EN |

Planchers : `e2e/case-floors.ts`, `e2e/visual/app-case-floors.ts`, `tests/case-floors.ts` relevés au commit. Budget e2e
(CI) : 02 +2 s, 03 +4 s, 04 +2 s, 05 +3 s, 06 +1 s, 07 +4 s, 08 +2 s, 09 +2 s, 10 +0 s (spec existante), 11 +0 s (base),
11b +4 s, 12 +5 s = **+29 s**, par
spec contre le run de clôture de RUG (`AJ/rug/run.md` § Mesures de clôture), corrigé du bruit par les specs non
touchées ; un dépassement est un arrêt. Visuel : local (+0 s CI).

## Critère de fin
- [ ] Les 6 écrans et la page §10 refondus en entier, FR et EN : table écran → commit → spec.
- [ ] **Anonymat rejoué** : RUH-T2, T1 (`apps/api/db-tests/t1-anonymisation.test.ts`) et TM11 verts ; aucune identité vue à F1.
- [ ] **Recherche à sélection au clavier** : RUH-T6 vert ; parcours vu à F1.
- [ ] Aucun montant : RUH-T7 et T16 verts.
- [ ] Serveur inchangé : RUH-T3 vert ; `git diff <ouverture>~1..HEAD --stat` de `apps/api`, `supabase`,
  `packages/contracts`, `packages/domain`, `apps/backoffice/src` vide (hors ligne 10 selon F0 Q5 et fichiers de la
  ligne 11 nommés par A).
- [ ] **Demande groupée** : RUH-T8 et T9 verts ; à F1, un créateur neuf envoie en un clic son profil et ses
  vérifications ; l'agent voit la propriété avant l'audience.
- [ ] **Réseaux en pages** (D100) : RUR-T1 à T6 verts ; à F1, liste, page, retour et ajout validés.
- [ ] Parcours sur `staging` par le fondateur, FR et EN : réponse F1.
- [ ] Chaque `CA` de E02, E02b, E09, E15 nommé par un test : table `CA` → test.
- [ ] N1 à N3 : écarts accordés à F1 écrits en `R06b` §7 ; `E2E_VISUAL=app` vert à deux passes.
- [ ] axe 0 (RUH-AX) ; `pnpm check` vert ; `pnpm test:e2e` vert ; budget mesuré en CI.
- [ ] Vitrine intacte ; RUH-T1 vert.
- [ ] `CreatorCardView`, `SelectionPanel`, `ShortlistsLink` et anciens modules sans appelant supprimés, règles
  `TRANSITIONAL_COPIES` réduites ; reliquat soldé ou reporté (`21` §8).
- [ ] Revue groupée soldée ; I-4 au commit de clôture ; `check-security-review.ts` : aucun commit sans marqueur.

## Écarts, décisions ouvertes, risques
- Questions des fiches (E02-Q1 à Q16, E02b-Q1 à Q12, E09-Q1 à Q12, E15-Q1 à Q8) : **soldées** par F0, P, M, A, B, S et
  00 (D101, 2026-12-10) ; restent ouvertes : E09-Q3 (`cible-equipe`, Lot 4), Q7 de F0 (aperçu de marque, hors RUH), textes (RU-14, ligne 01), D34 (juriste), EC-RUH-A-1 (regroupement des accusés, à voir à F1). **Déjà tranchées ou servies** (`R06a` §6) : E09-Q1 (sélection jointe servie, RUD-08) ; E09-Q2 (« dernier
  ajout », jamais « modifiée », vignettes, RUD-06) ; E02b-Q2 retirée (réseau principal seul) ; E15-Q3 retirée (note
  `preview.observed` gardée) ; E15-Q2 (exemple tiré de `before`, sans fait, `AJ/rud/modele-matching.md` §4) ; RU-34 et
  RU-43 : écart à la maquette accordé (D87), part des arbitres à écrire (P, M) ; RU-02 : icône de la carte photo
  (D88), badge daté sur chaque fiche (RUI-P, D95), part E02b-Q4 à P ; RU-36 (E02-Q14) ; RU-09 (E15-Q7).
- **Reliquat repris** (`21` §8 l. 257, 260, 261) : clic au centre de la photo sans effet (RUB U-8 : 03, selon B) ;
  RUBS-3, aucune identité par nom de carte, `alt`, initiales ou URL (RUH-T2) ; halo de C68 (RUB U-11 : écran E05b, clos
  par RUI ; B dit s'il se fait en RUH ou se reporte) ; « Lire la suite » de C40, livré par RUG (05 le réutilise).
- **Sélection jointe** : servie par RUD-08 (`selectionRequestBodySchema.shortlistId`, `joinedSelection` de la file 9),
  jamais affichée au backoffice (`apps/backoffice/src` : aucun appelant) ; F0 Q5. Avant production : RUDS-4 (sélection
  jointe absente de l'export du créateur, avis `expert-conformite-rgpd` au Lot 6).
- **Aperçu (E15) et D97** : `/compte/profil/apercu` redirige vers « Mon profil », qui porte en tête le bloc « Publier »
  et un « Modifier » par étape ; le couple `E03.7:profil` (`e2e/support/visual/couples.ts:1714`) compare déjà cette
  page à `proto-profil` ; les couples `proto-apercu` visent la zone de l'aperçu (F0 Q6, A).
- **Risque** : lectures d'images (carrousel de 3 visuels par carte : 36 lectures par page au lieu de 12 ; 240 par minute
  et par adresse) ; A borne, S relit contre T9.
- **Demande groupée** (F0 Q12, fondateur, 2026-12-10) : amende RG12 (`08`) au dépôt seulement et D95 en un point
  (code ouvert dans l'assistant, toujours par un geste) ; lève l'invariant « serveur inchangé » pour la seule ligne 11.
  Questions à P, A, B, S : geste qui ouvre le code, sort de l'audience si la propriété est refusée, ordre en file 7
  sans écrire au backoffice, refus groupé. **Risques** : code expiré si l'assistant dure plus de 7 jours (RG22) ;
  propriété envoyée avant que le code soit collé (refus « non prouvée », cap RG60) ; captures déposées avant
  l'examen de la propriété (rétention, `08` §I) ; textes neufs proches du badge au juriste (D34) avant `production`.
- **Risque** : RUG non clos à la date de la fiche (F1, R, C à faire) ; la base du budget et les chemins `AJ/rug/` en
  dépendent (invariant 1).

## Revue UX
Ligne U, `expert-ux`, 2026-12-12, sans commit. **Limites.** Aucun navigateur ni shell dans ce run : application non lancée,
**aucune capture** (375 à 1 440, FR, EN), ni lecteur d'écran, ni `forced-colors` : rien de visuel n'est déclaré vérifié. Revue du
code (`apps/web/src/components`, `locales`), des fiches (§5-6), de `modele-ux.md` et de `recette-fondateur-1.md`, et lecture
**textuelle** de `proto-apercu.html` et `proto-recherche.html`. Corps des commits 02 à 11b illisibles (pas de git) : les écarts
N1 à N3 ci-dessous sont **déduits** maquette contre code, non ceux consignés par les lignes. Couples E03.3/E03.8, E09.x,
proto-recherche, proto-profil-anonyme non écrits : **non comparés**. Page réseau (11b) et bloc « Publier » (12) : code seulement.

**Bilan : 0 bloquant, 1 jalon, 7 avant production, 6 plus tard.** `ETAT: changement demandé`.

### Jalon
**RUHU-1 — ajout à la sélection : `aria-pressed` et nom qui change.** `member/ui/PhotoCard.tsx` l. 301-302 (`aria-pressed` +
`aria-label`), `CreatorSearchScreen.tsx` l. 951-957 (« Ajouter Profil {alias} à ma sélection » puis « Retirer… »),
`ProfileSelection.tsx` l. 137-145, `AnonymousProfileScreen.tsx` l. 372 et 440 (`Button pressed`, libellé « Ajouter » / « Retirer de
ma sélection », `Button.tsx` l. 193). Scénario : lecteur d'écran sur le cœur d'une carte ajoutée : « Retirer Profil 93JMS4 de ma
sélection, bouton à bascule, activé » ; le nom dit l'action à faire, l'état dit « fait » (WCAG 4.1.2 ; un bouton à bascule garde un
nom constant). Quatre points d'ajout touchés. Correctif : **retirer `aria-pressed`** des quatre et garder le verbe (CA15 veut
l'alias dans le nom, l'annonce C29 existe, le cœur rempli reste le signal visuel) ; ou nom constant avec `aria-pressed`. Mettre à
jour les noms attendus des e2e (`brand-creator-search`, `brand-creator-shortlists`) dans la même ligne.

### Avant production
- **RUHU-2** `CreatorMyProfile.tsx` l. 447-460 : « Envoyer » pendant la lecture des vérifications = clic sans effet ni message ; lecture en échec = profil seul envoyé sans dire que les demandes préparées ne partent pas.
- **RUHU-3** `NetworkCheckStatus.tsx` l. 29-35 : « Prêt, sans capture » dès l'obtention du code, avant qu'il soit collé ; puis « Rien n'a été envoyé. » possible. À voir à F1 (« créateur neuf ») ; texte à `expert-marketing`.
- **RUHU-4** `photo-card-classes.ts` l. 128, `PhotoCard.tsx` l. 199, 212 : flèches `disabled:invisible` aux extrémités ; le focus clavier peut tomber sur `body` (non essayé) ; repli ←/→ dans la piste.
- **RUHU-5** `creator-profile-classes.ts` l. 57 : le titre « Ma sélection privée » du décor est un texte en `text-disabled` (3,07 sur la carte), non un contrôle ; `06b` §7 couvre « ce seul décor inactif » : confirmer à F1 pour ce titre.
- **RUHU-6** `ProfileSelection.tsx` l. 320-329 : le `select` de liste agit à la saisie (adresse changée ; « Nouvelle sélection… » déplace le focus), WCAG 3.2.2 ; à confirmer.
- **RUHU-7** Règle « aucune parenthèse » appliquée à l'aperçu seulement : restent `creator-search.json` l. 165 et 279, `creator-profile.json` l. 249-253 (étape Réseaux). Périmètre à demander à F1.
- **RUHU-8** `InfoTip` conforme 1.4.13 (survol, focus, Échap, persistant, description toujours lue), mais un arrêt de tabulation par badge et par icône « Profil vérifié » : parcours clavier du profil plus long, à mesurer à F1.

### Plus tard
- **RUHU-9** FR sans espace insécable (`creator-profile.json` l. 256-260 « 10–50 k », l. 617 « {network} : … ») : coupure « 10–50 / k » ou deux-points orphelin à 375.
- **RUHU-10** FR « 500 k–1 M » (espace) et « 1M+ » (collé) côte à côte (`creator-profile.json` l. 259-260).
- **RUHU-11** Carte : l'icône « vérifié » n'a que du texte masqué (`PhotoCard.tsx` l. 337-352), sans infobulle, au contraire du profil.
- **RUHU-12** Ligne de vigilance hors de l'`article` de la carte (`CreatorSearchScreen.tsx` l. 963) ; section et liste nommées « Résultats » (l. 339, 800).
- **RUHU-13** Une ligne de réseau porte « Complet » (succès) et « Prêt » (neutre) avec la même icône `circle-check` (`CreatorNetworksFields.tsx` l. 590, `NetworkCheckStatus.tsx` l. 31).
- **RUHU-14** `forced-colors` traité dans `shell-classes.ts` seulement : pastille, points, barres C37 reposent sur des fonds (le texte porte l'information) ; à essayer.

### Écarts N1 à N3 à soumettre en F1 (déduits, sans capture)
1. **Encadré de l'aperçu** : `proto-apercu.html` l. 276-297 : encadré entier en bloc inerte (« Ajouter ce profil ne prévient aucun créateur », `select`
   de listes, « Dans « Ma sélection » · 3 créateurs », phrase des coûts, « Demander une sélection… ») et barre fixe sous 1 024 ; code
   (`CreatorPreviewTabs.tsx` l. 169-197) : disponibilité, titre, un bouton inerte, **sans barre**. Origine : B §5 (aucune donnée) contre l'ordre du fondateur.
2. **Audience** : la maquette (l. 251) a un sélecteur de réseau ; le code dessine le réseau principal seul (`ProfileBody.tsx`, B §3 « pas de S26 »).
3. **Rythme** : maquette « Plusieurs par semaine », « Environ une par semaine » ; code « Plusieurs fois par semaine », « Hebdomadaire » (`creator-profile.json` l. 269-275).
4. Phrase du décor sans l'icône `info` de la maquette (l. 279), en `text-sm` au lieu de `xs`.
5. **Non vérifiable** : géométrie, couleurs, largeurs (N2, N3) et couples non écrits.

### Vu au code (non au rendu)
- Carte : ordre piste, flèches, cœur, alias ; piste nommée et focalisable ; clic de piste par carte (`use-track-gesture.ts`). Aperçu : onglets (une tabulation, flèches, Début, Fin), décor en `span` dans `div inert`, phrase hors `inert`, pastille `aria-hidden`.
- Tableau C54 : région nommée, `caption`, `th scope`, 1re colonne fixe, « — » + « Non disponible », masqué sous 768. Note : échec annoncé seul, focus rendu ; galerie : `showModal`, retour à l'ouvreur ; barre fixe : `scroll-padding-bottom`.
- Mouvement réduit : durées nulles (`tokens.css` l. 857). Aucune identité ni montant dans `creator-search.json` FR/EN. États relus : hors ligne, sélections et campagnes non lues, fin de résultats, plafond ; **les autres états des §5 reposent sur les titres des e2e, non relus un à un**.

## Revue
Ligne R, 2026-12-12, `testeur` et `expert-cybersecurite`, de l'ouverture à `47d6b45f`. **Bilan : 0 bloquant ; testeur 6
jalon, 3 avant production, 6 plus tard ; sécurité 0 jalon, 3 avant production, 3 plus tard, aucun veto.** Suite :
`fix-2` à `fix-7` (`run.md`, à valider) ; RUHT-2 soumis en F1 (Q8) ; RUHT-6, RUHT-7, RUHS-2, RUHS-3 à la clôture
(`cloture.md`).

### Testeur, jalon
**RUHT-1 — cœur de la carte de « Ma sélection » : `aria-pressed` et nom d'action (WCAG 4.1.2, défaut de RUHU-1).**
`creator-search/ShortlistScreen.tsx` l. 622-624 passe `saved` constant et `saveLabel = list.removeNamed` à `PhotoCard`
(variante `shortlist`), qui rend `aria-pressed="true"` (`member/ui/PhotoCard.tsx` l. 301-302) : « Retirer Profil X de la
sélection, bouton à bascule, activé ». `fix-1` a corrigé les quatre points de la recherche et du profil, pas celui-ci ;
`brand-creator-shortlists.spec.ts:577` fige l'ancien nom ; le cœur de la carte de recherche n'a aucune assertion
`aria-pressed` ni de nom constant (même spec, vers l. 712). Contrainte : `PhotoCard` est un jumeau figé (G8, diff vide de
`apps/backoffice/src`). Correctif : `fix-2`.

**RUHT-2 — visuel N1 à N3 non tenu (invariant 17, RUH-T4).** `E2E_VISUAL=app` rouge pour `E03.7:profil` et
`E03.6:verifier` (écarts non ré-enregistrés après `0beaddd6`, `e95befa5`, `abf6784f` et le bloc « Ce qui part avec votre
profil ») ; 12 des 16 états sans couple (`e2e/support/visual/couples.ts` : ni `proto-recherche`, ni
`proto-profil-anonyme`, ni `proto-selections`, ni `proto-apercu`). Le visuel n'est pas en CI. **Décision du fondateur,
soumise en F1 (Q8), sans fix** : (a) couples des 12 états et écarts ré-enregistrés par cause ; (b) report écrit en
`R06b` §7 et au reliquat. Recommandé : (b), les deux couples rouges recalés par cause au commit `test(web)` de la
clôture si F1 accorde leurs écarts : le fondateur compare lui-même aux maquettes à F1, le visuel reste local, précédents
RUE (RUET-7) et RUG (RUGT-V).

**RUHT-3 — C54 et C55 sans planche (invariant 13).** `ComparisonTable` et `InlineEdit` sont dans `CATALOGUE_MODULES`
(`apps/web/tests/catalogue-data.ts` l. 28, 45), absents de `e2e/state-board.spec.ts` (`COMPONENTS` l. 16, `FAMILIES`
l. 85, famille `list` l. 119) et de `state-board/list.board.tsx`. Correctif : `fix-3`.

**RUHT-4 — RUH-T5 non tenu : aucun refus ni échec en e2e.** Ni `page.route`, ni `fulfill`, ni `abort` dans
`brand-creator-search`, `brand-creator-shortlists`, `creator-preview`, `verification-creator` ; `data-selection-failure`
lu par aucun e2e ; `use-selection-toggle`, `use-shortlists`, `use-selection-request`, `use-track-gesture`,
`use-network-checks`, `use-deposit-queue` sans test unitaire. Manquent : ajout refusé (région, texte sous le cœur) ;
`PUT /note` en 500 (« Réessayer », texte gardé, aucun renvoi seul) ; lecture des vérifications en échec puis « Envoyer »
(RUHU-2 : le profil part seul, l'écran ne le dit pas) ; demande de sélection refusée. Correctif : `fix-4`.

**RUHT-5 — RG12 côté API non prouvé.** RUH-T8.5 (`apps/api/db-tests/ruh-grouped-submission.test.ts` l. 692-745)
recopie `not verification.awaits_ownership(r.id)` dans sa requête (l. 705) : il prouve la fonction, pas les files. Les
filtres de `apps/api/src/domains/backoffice/verification-queues/repository.ts` (compteurs l. 95-115, `conditionsOf`
l. 258, `requestTargetOf` l. 438, `readEntryView` l. 596) ne sont exercés par aucun test : leur retrait passerait vert.
Correctif : `fix-5`.

**RUHT-6 — table `CA` → test absente (critère de fin).** 24 des 50 identifiants de § Tests sans trace littérale dans un
test, dont `E02b.1-T08`, `T09`, `E09.2-T06` à `T08`, `E09.3-T03`, `T04`, `E02.1-T11`, `RUH-T4`, `RUH-T7`. À produire à
la clôture, trous nommés (`cloture.md`), sans fix.

### Testeur, avant production
- **RUHT-7** Règles remplacées par ordre du fondateur (R1 : D102 « nom daté », ordre de M §7, phrase RG10 de `08` en infobulle, source RG49 de `07` avant la révélation) écrites dans les seuls corps de commit ; amender `07`, `08`, `modele-matching.md` §7, D102, `21` §8 ; soumettre à `expert-conformite-rgpd` le caractère « déclaré » des chiffres, plus affiché avant la mise en relation (`cloture.md`).
- **RUHT-8** RUH-T6 surévalué : `brand-creator-search.spec.ts` sans appui clavier ni focus ; manque un parcours clavier recherche → carte → profil → ajout (`fix-6`).
- **RUHT-9** Balayage « aucun tarif » du texte rendu limité à la recherche, au profil anonyme et à « Mon profil » ; à étendre à l'aperçu, E09.1, E09.2, E09.3 (`fix-6`).

### Testeur, plus tard
- **RUHT-10** `pressSequentially` à 20 ms contre la fenêtre de 600 ms de la note (`brand-creator-shortlists.spec.ts` vers l. 855-868) : fragile sous charge.
- **RUHT-11** Note perdue si l'onglet se ferme sous 600 ms (`use-note-autosave.ts`).
- **RUHT-12** Aucun test à deux connexions de `submit_own_profile_and_requests`.
- **RUHT-13** Deux e2e monolithiques : `brand-creator-shortlists.spec.ts:73` (~590 lignes), `:666` (~415 lignes).
- **RUHT-14** Affaiblissement non listé `[data-reasons] li` ; plancher de `network-check-view` à 12 pour 13 cas ; `keo-tokens.artifacts.ts` hors `check:fast` (3 échecs de CI) ; `192e1b84` hors Conventional Commits.
- **RUHT-15** RUHU-3 à RUHU-8 sans test.

**Budget e2e mesuré en CI : tenu** (+17 s pour +29 s ; RUH-T9 5,4 s ; jobs navigateur 4:20 à 4:42 contre 4:40 à 5:43 à
l'ouverture). **Non couvert faute de moyens** : rendu réel des 12 états sans couple, `forced-colors`, lecteur d'écran.

### Sécurité
Aucun veto, 0 bloquant, 0 jalon. **`production` autorisée sous trois conditions** : RUHS-1 corrigé (`fix-7`) ou arbitré
par le fondateur ; RUHS-2 couvert par l'attestation de clôture ; RUHS-3 transmis et gardé dans la porte de `21` §8.
- **RUHS-1** (avant production, condition) La date du badge redonne le jour de publication refusé par S2 §1 : `0343_profiles_creator_layer_a_first_published_month.sql` l. 108-111, 120-122 sert `badges[].since` et `figuresMeasuredAt` aux marques à la milliseconde ; la file 2 s'ouvrant au badge (0344), la date du badge d'un profil neuf situe sa publication à 1 ou 2 jours ouvrés. (a) Sans arbitrage : ces deux dates au jour (`YYYY-MM-DD`), contrats ajustés, XS à S (`fix-7`, accord du fondateur : D95) ; (b) arbitrage du fondateur sur D95 : dates de badge au mois côté marque.
- **RUHS-2** (avant production) I-4 : `ac75af56` (0344) sans marqueur ; `9c4e4d21` (renommage INFLUXX, hors plage) rouge depuis l'ancre, revue sensible faite (`config.toml` : commentaires seuls ; `TOTP_FACTOR_NAME`, `TOTP_ISSUER` : enrôlement seul). 14 commits du jalon exigent le marqueur (liste et texte : `cloture.md` § I-4) ; non requis : `7df14de6`, `154a6f10`, `abf6784f`, `b37ca0f6`, `ea118526`, `0c1f84c4`, `33c21648`, `a3fc60d8`, `f92868c1`, `192e1b84` et les `docs`.
- **RUHS-3** (avant production, à `expert-conformite-rgpd` et au juriste, D34) Mois servi aux marques à dire dans l'information des créateurs (S2 §5, Lot 6) ; phrase RG10 passée en infobulle par R1 ; `ownership.affirm.not.authenticity` absent de la page de marque ; icône « Profil vérifié » (D102 face à `08` RG13) (`cloture.md`).
- **RUHS-4** (plus tard) Politiques cumulées sur `verification_requests` (0344 l. 196-203 `WITH CHECK`, 0223 l. 223-227 `USING draft`) : `influx_maintenance_definer` peut passer une audience `draft` à `pending` ou `closed` ; aucun code ne le fait ; garde dans `prepare_request()` ou rôle propriétaire dédié, plus une assertion de fin (XS).
- **RUHS-5** (plus tard, à confirmer par `testeur`) 0344 l. 650-656, 888-896 : une audience déjà `pending` sur une ligne au badge `to_refresh` serait masquée puis close sans agent si une nouvelle propriété s'ouvre et échoue (0222 l. 546 ne refuse que `active`) ; intégrité, aucune fuite (S).
- **RUHS-6** (plus tard) `192e1b84` (`apps/api/scripts/fake-profiles/fill-missing-images.ts`) remplace des images approuvées de comptes non semés sans ligne de registre ; gardes `staging` présentes ; jamais ailleurs ; hors attestation.

## Relecture avant clôture
`expert-cybersecurite`, 2026-12-13, sur `755a587a..aa063b8c` : **aucun bloquant, rien à corriger dans le jalon, pas de veto ;
RUHS-1 levée** (`fec2f947`). Quatre constats : **RUHS-7** I-4 des commits `fec2f947`, `f39d8e3b`, `aeb727e2`, `51808b5d`,
`51b43262` : soldé par l'attestation de clôture ; **RUHS-8** (plus tard) filtre `awaits_ownership` de `readEntryView` sans test
direct ; **RUHS-9** (plus tard) caractères `\p{Cf}` non refusés dans l'accroche et la présentation, l'alerte RG19 peut les
manquer ; **RUHS-10** (plus tard) date du badge marque servie aux créateurs à la milliseconde.

## Clôture
Ligne C, 2026-12-14. Tables : `tables.md` (écran → commit → spec, `CA` → test, `EC`).

### Critère de fin, case par case
| Case | État | Preuve |
|---|---|---|
| 6 écrans et page §10, FR et EN | tenue | `tables.md` §1 |
| Anonymat rejoué | tenue | RUH-T2, `t1-anonymisation`, TM11 dans `pnpm check` et `pnpm test:e2e` ; F1 « je valide tout » |
| Recherche à sélection au clavier | tenue | RUH-T6 (`1d779638`), e2e vert ; F1 |
| Aucun montant | tenue | RUH-T7 (`support/no-price.ts`), T16, verts |
| Serveur inchangé | tenue avec ses exceptions | hors exceptions de l'invariant 2 (09c, 10, 11, D103, D105, D106) et RUHS-1 (`fec2f947`, `0345`) : RUH-T3 vert |
| Demande groupée | tenue | RUH-T8 (base), T9 (e2e) ; F1 |
| Réseaux en pages | tenue | RUR-T1 à T6 ; F1 |
| Parcours `staging` | tenue | F1, 2026-12-13, `F1-reponses.md` |
| `CA` nommés par un test | **partielle** | `tables.md` §2 : 2 sur 91 nommés ; reliquat avant production |
| N1 à N3 ; `E2E_VISUAL=app` | couples existants recalés ; 12 états sans couple | `06b` §7 (F1 Q3, Q8 b) ; passes ci-dessous |
| axe 0, `pnpm check`, `pnpm test:e2e`, budget | verts ; **budget dépassé** | mesures ci-dessous |
| Vitrine, RUH-T1 | tenue | `vitrine-unchanged`, `frozen-keys` verts |
| Modules supprimés, reliquat | tenue | `tables.md` §1 ; `21` §8 |
| Revue soldée, I-4 | tenue | § Revue, § Relecture ; corps du commit de clôture, `check-security-review.ts` |

### Mesures
- `pnpm check` (2026-12-13) : vert ; 4 188 tests base (166 fichiers), unitaires : domain 217, contracts 194, test-kit 313,
  backoffice 546, web 1 631, api 2 138 ; `test:artifacts` vert.
- `pnpm test:e2e` (pile Supabase locale) : **363/363** (13,5 min), planchers tenus.
- CI : run 49166815433 (`aa063b8c`), vert.
- **Budget e2e (CI)**, durées cumulées des 3 éclats lues des journaux, run 49166815433 contre le run de clôture de RUG
  48582519751 ; bruit (specs non touchées) × 0,863 : total 746,8 s (351 parcours) → 726,3 s (359). Specs touchées :
  **+54 s bruts, +82 s corrigés** (`brand-creator-search` +23,1, `brand-creator-shortlists` +19,1, `brand-profile` +16,9,
  `creator-profile` +16,7, `creator-portfolio` +6,9, `creator-campaigns` +5,7, `state-board` −9,9, autres +3,6), pour
  **+29 s à la fiche** (invariant 18), et environ +21 s déclarés par les lignes `fix` et R6c à R6e ; R1 à R5 et R7 sans budget.
  Tenu à la revue R (+17 s) ; le dépassement vient des lignes postérieures. **Entérinement écrit du fondateur à donner.**
  `brand-profile` et `creator-profile` portent aussi des parcours des recettes (D106, D107).
- **Intermittents non corrigés** : `brand-profile.spec.ts:1111` (course d'adresse `?step=1`), `verification-creator.spec.ts:916`,
  `backoffice.spec.ts:1409`, `member-shell.spec.ts:1191`.
- **`E2E_VISUAL=app`** : première passe 54/75, 21 couples rouges ; 20 recalés par cause (77 écarts en 8 causes, `RUH_CAUSES`,
  `06b` §7 ; couples E03.3 rendus exécutables sur la liste de D100), puis **75/75 à deux passes consécutives** (2026-12-14). Le
  21e, `E08.2:fiche`, rouge une fois et vert aux trois passes suivantes sans changement : le rouge isolé (~4,81 px) déjà connu de RUG.
  `E20.1:hub`, cité à F1, n'est pas rouge. 12 états de RUH sans couple (`06b` §7).
