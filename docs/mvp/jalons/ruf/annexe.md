# Jalon RUF — annexe

## Tests
Identifiants des fiches (`E03.1-T01`… : `E03a` §7 l. 173-186, `E03b` §7 l. 117-127, `E03c` §7 l. 74-81 ;
`E10.1-T01`… : `E10a` §7 l. 130-139, `E10b` §7 l. 118-128) ; ce tableau en donne le niveau et le commit. Le
`wizard-visual.spec.ts` des fiches E10 n'est pas créé : leur visuel passe par les couples de `e2e/visual/app.spec.ts`
(RUF-T4). `RUF-Tn` : cas propres au jalon.

| Id | Niveau | Commit | Ce qu'il prouve |
|---|---|---|---|
| E03.1-T01 à T05 | e2e, visuel, axe | 02 | Cadre C41, compteur, segments en liens, Continuer et Précédent, focus et annonce au changement d'étape, reprise (`?step=`, première étape incomplète), échec d'enregistrement et « Réessayer » (C25, RG111), champs de l'étape 1, zone interne C24 |
| E03.2-T01 | e2e | 03 | Jetons, limites, sept tons ; résidence, langue, déplacements selon F0 Q4 |
| E03.3-T01 à T03 | e2e, unitaire, axe | 04 | Lignes C44, tranches du seul principal, étoile unique annoncée, retrait en deux temps, chiffres confirmés et datés, ligne d'état vers E14.1 (`tests/creator-networks-view.test.ts`) |
| E03.4-T01 | unitaire, e2e | 05 | Un réseau à la fois, reliquat servi, total > 100, 4 autres pays au plus (`tests/creator-audience-view.test.ts`) |
| E03.5-T01, T02 | e2e | 06 | Formats, trois droits, exclusivité, contrepartie, aucun montant ; C45 : dépôt, remplacement, ordre, retrait, légende, consentement, refus (`e2e/creator-portfolio.spec.ts`) |
| E03.6-T01 à T03 | e2e, visuel, axe | 07 | C42 complet, manques C20 en liens par étape (`data-publish-missing`), envoi, double clic, 409, échec |
| E03.7-T01, T02 ; E03.8-T01 | e2e, unitaire, visuel | 07 | Liste C06, état par ligne (`tests/creator-profile-view.test.ts`), interrupteur de visibilité, modification d'une étape et retour |
| E10.1-T01 à T03 ; E10.2-T01 ; E10.3-T01 | e2e, unitaire, visuel, axe | 08 | Trois étapes, logo (dépôt, refus, retrait), C46 formats par réseau (`tests/brand-profile-form.test.ts`), zone interne, fonction en liste fermée publique |
| E10.4-T01 ; E10.5-T01 ; E10.6-T01 à T03 ; E10.7-T01 | e2e, unitaire, visuel, axe | 09 | Manques, envoi unique, page envoyée, liste de tâches à lien étiré, ligne du badge (`e2e/verification-brand.spec.ts`), huit états (`tests/brand-profile-view.test.ts`), modification |
| RUF-T1 | unitaire | 02 à 09 | Clés réglementaires de S : valeurs FR et EN égales à celles d'avant le jalon (`tests/frozen-keys.test.ts`, instantané `fixtures/frozen-keys-ruf.json`) |
| RUF-T2 | unitaire | 02 à 09 | Aucun champ perdu : chaque champ modifiable des schémas `PATCH` créateur et marque (`packages/contracts`) a son étape (table de A) ; complétée commit par commit, entière en 07 et 09 |
| RUF-T3 | e2e | 07, 09 | Serveur inchangé : appels et charges de la soumission et de l'envoi interceptés ; format décoché non envoyé ; aucun appel neuf |
| RUF-T4 | visuel | 02 à 09 | Couples N1 à N3 des 16 états de maquette (+ `etape-2`, `etape-4`), `E2E_VISUAL=app`, 4 largeurs de `R05` §2 |
| RUF-T5 | e2e | 07, 09 | États sans maquette : `E03b` §5 (l. 76-99), `E10b` §5 (l. 84-101), selon B (familles F1 à F8, D88) |
| RUF-T6 | base | 02, 08 | Champs C24 absents des lectures de l'autre partie : T1 et TM11 rejoués, ou cas ajouté selon S (RUBS-4) |
| RUF-AX | axe | 02 à 09 | 0 règle à 375 et 1 440 sur chaque écran, FR et EN |

Planchers : `e2e/case-floors.ts`, `e2e/visual/app-case-floors.ts`, `tests/case-floors.ts` relevés au commit.
Budget e2e (CI) : 02 +4 s, 03 +1 s, 04 +3 s, 05 +2 s, 06 +3 s, 07 +2 s, 08 +3 s, 09 +2 s = **+20 s**, mesuré par
spec contre la clôture de RUI (run 47510731311, étapes Playwright 337 s) ; un dépassement est un arrêt (le fondateur
accorde ou on regroupe les cas). Visuel : local (+0 s CI).

## Critère de fin
- [ ] Les 15 écrans refondus en entier, FR et EN : table écran → commit → spec dans `run.md` § Mesures de clôture.
- [ ] **Aucun champ perdu** : RUF-T2 vert ; table « Contrôle champ par champ » (`E03a` l. 24-46) et « À préserver »
  de E03a, E03b, E03c, E10a, E10b soldés ligne à ligne dans `run.md`.
- [ ] **Publication et envoi inchangés côté serveur** : RUF-T3 vert ; `git diff <ouverture>~1..HEAD --stat` des
  chemins de l'invariant 2 vide, hors exceptions écrites.
- [ ] Parcours sur `staging` par le fondateur, FR et EN : réponse F1.
- [ ] Chaque `CA` de E03 et de E10 nommé par un test : table `CA` → test dans `run.md`.
- [ ] N1 à N3 : écarts accordés à F1 écrits en `R06b` §7 ; passage `E2E_VISUAL=app` de clôture.
- [ ] axe 0 (RUF-AX) ; `pnpm check` vert ; `pnpm test:e2e` vert ; budget mesuré en CI.
- [ ] Vitrine intacte ; RUF-T1 vert.
- [ ] Anciens composants sans appelant supprimés (liste de A) ; reliquat repris soldé ou reporté par écrit.
- [ ] Revue groupée soldée ; I-4 au commit de clôture si S l'exige ; `check-security-review.ts` sur la plage du
  jalon : aucun commit sans marqueur.

## Écarts, décisions ouvertes, risques
- Questions des fiches (E03-Q1 à Q21, E10-Q1 à Q23) : soldées par F0, P, A, B, S et 00 (D96). Déjà tranchées :
  RU-23 (site interne, `RUD-07a`), RU-26 (principe), RU-27 (D88), RU-31 (fonction), RU-32, RU-33, RU-36 (D87, D89) ;
  E10-Q17 servie (`RUD-07` : `GET /v1/me/brand-profile/creator-view`).
- Sans service d'API (RUF n'en ajoute aucun), soldé : domaine attendu par réseau non servi (message actuel, RUF-P) ; réseau
  d'un format de marque par le préfixe du code (RUF-A §4) ; secteurs réglementés non servis au profil (`06b` §8) ; tranches au
  seul compte principal (RUF-P).
- Reliquat repris (`21` §8 ; `lot3bis-plan.md` l. 42-48) : L2BT-4 (échec d'enregistrement de M2, e2e) et L2BT-5
  (largeurs de M2, FR et EN) en 08 ; EC-L2C-15-1 (libellés membres) en 01 ; RUBS-4 (C24 : filtre de sortie ou RLS et
  test serveur) en 02, 08 ; RUBS-5 (`href`, `src` en https dans les contrats) au premier `href` servi, selon A et S ;
  copies `SaveStatus` (RUB) en 02, 08 ; `ErrorNotice` sous un champ (`VerificationLineState`,
  `BrandVerificationBlock`) en 04, 09 ; « à compléter » par la seule couleur (C41) selon F0 Q6 ; AP4 (« À corriger »
  contre « Refusé ») soldé : « À corriger » (RUF-P) ; RUET-13 (`--color-border-selected`) soldé : gardé (RUF-B, `EC-RUF-B-1`) ; `ScoreGauge` gardé pour RUF (RUE).
- Avis à venir : juriste (D34), RGPD (Lot 6 : étiquettes de couche, visibilité dans la recherche, consentement de
  marque) ; aucun ne bloque `main`.
- Risques : route partagée par deux rôles et huit commits (forme de transition, soumission à chaque commit) ;
  assertions perdues dans `creator-profile.spec.ts` (799 l.), `brand-profile.spec.ts` (916 l.),
  `creator-portfolio.spec.ts` (251 l.), `member-shell.spec.ts` (1 385 l.) ; liens de l'accueil vers les ancres
  (`CreatorHome.tsx:229`, `:499`) ; saisie perdue au changement d'étape (pause de 600 ms) ; budget e2e ; débordement
  du pied à 375 (RU-36).
- Micro-écarts `EC-RUF-*` : inscrits ici en fin de commit, au choix le plus sûr.
- EC-RUF-01-1 à 6 : `textes.md` l. 15-20 (textes de 01, pour P et F1) ; EC-RUF-B-1 : ci-dessus.
- EC-RUF-02-1 à EC-RUF-09-6 (44), **reconstitués le 2026-12-06** d'après les comptes rendus des sous-agents (aucun corps de commit
  ne les portait ; `jalon-commit` les note dans la seule réponse). Choix le plus sûr pris sans arrêt, à relire à F1 :
  - 02 : -1 titres et intros des étapes 2 à 5 ajoutés dès 02 (le cadre en a besoin) ; -2 « Enregistré » court sous 768 px non branché ;
    -3 `trust.missing` et `trust.go` changés (le lien va vers « Mes vérifications ») ; -4 C24 intact (garde des jumeaux, invariant 2),
    span caché au lieu de `titleId` ; -5 sur la revue, « Publier » nomme ce qui manque, chaque nom étant un lien vers son étape.
  - 03 : -1 clé `recap.toComplete` (E03.7) ajoutée en avance (alerte de pays de résidence manquant) ; -2 axe de l'étape 2 en FR 375 et
    EN 1440 seulement ; -3 corrections de l'étape 1 (téléphone, compteur du titre, espacement du repli) ; -4 écarts visuels des étapes 1 et 2
    laissés `submitted` ; -5 le couple visuel force l'alias 93JMS4 (stabilité) ; -6 `member-shell.spec.ts` attend l'assistant avant « retour »
    (course introduite par 02). Assertion de `visual-compare.test.ts` assouplie (`submitted` admis pour `E03.*` et `RUF-*` jusqu'à F1).
  - 04 : -1 suivi de contestation lu sur E14.1 seulement ; -2 l'ancre `#reseau-{code}` peut ne pas défiler (E14.1 rend après chargement, non vérifié) ;
    -3 avis visible « compte principal déplacé » remplacé par une annonce ; -4 « Retirer » visible mais inactif sur profil gelé ;
    -5 libellés courts (E03-Q11) hors du nom accessible, risque WCAG 2.5.3, à arbitrer (AP7) ; -6 pas de bouton « Ajouter ».
  - 05 : -1 **à valider** : `05.md` arrêtait sur « un total ou un reliquat calculé par le front », mais E03c (CA03), B §3 et les textes exigent
    « Total saisi » : le total reprend la somme existante `audienceSumOf` (EC-L2D-13-1), « Autres » vient toujours de l'API ; -2 « Autres » masqué
    tant que la saisie diffère de l'enregistré ; -3 refus de groupe en C19, annoncés par la région de page ; -4 autres pays empilés, mention
    « publique » sous chaque liste ; -5 test du badge réduit à son icône déplacé vers la planche d'états.
  - 06 : -1 visuels refusés dans la grille sous « Visuel refusé n » et listés sous la grille (`refusedTitle`) ; -2 disponibilité : libellés courts
    comme nom accessible, longs pour l'aperçu ; -3 le repli compte 5 (droits en un seul groupe), secteurs refusés dans leur repli interne
    (`sectorsFold`) ; -4 compte sous la grille (B §6), la maquette le met sous le titre ; -5 profil gelé : l'étape 5 se gèle, les vignettes
    s'ouvrent, dialogue en lecture seule.
  - 07 : -1 portée et audience « à enrichir » lues sur le compte principal ; -2 `recap.countryShare` réemployée pour âges et genres ;
    -3 conséquence de visibilité dite par l'annonceur, plus par `role=status` ; -4 « Ce que voit une marque » sur E03.7 seul ;
    -5 C20 accepte `href` et un motif facultatif ; -6 retour d'E03.8 au-dessus du cadre, retour d'E03.7 masqué dès `lg`.
    Course « ‹ Compte » corrigée (`use-leaving-page.ts`), sans test permanent (budget).
  - 08 : -1 revue et profil restent une page de transition jusqu'à 09 (bloc 4 de vérification à `?step=review`, `verification-brand.spec.ts`
    redirigée) ; -2 pas de groupe « Secteurs réglementés » (données de référence sans ce marqueur), secteurs triés selon la langue ;
    -3 profil suspendu ouvert à `?step=n` affiché figé ; -4 score RG58 prouvé par l'API (plus de jauge), note du logo à 12 px (E10.1-S16) ;
    -5 ligne d'écart accordée pour E01.1:marque-neuve dit « taille de l'entreprise » (conséquence d'un texte de 01).
  - 09 : -1 le lien de la ligne du badge est son titre, `brandBlock.cta.*` conservées non affichées ; -2 suspendu = page seule, quelle que soit
    l'adresse ; -3 l'heure d'envoi suit Intl (« 10:25 ») alors que la maquette écrit « 10 h 12 » (variable dans le couple) ; -4 `submit.done`
    conservée mais inutilisée ; -5 les couples écrivent la marque par l'API : pas de logo, donc « À enrichir : logo » là où la maquette dit
    « Complet » ; -6 URL de la revue en FR `?step=verifier`. Le shell lit une fois `GET /v1/me/brand-profile` (état seul) pour la colonne :
    à soumettre à la revue sécurité (l'arbitrage S disait « jamais »).

## Revue UX (U)
`expert-ux`, 2026-12-06, `HEAD` = `9d3b7efe`. **Lecture de code seule** : l'agent n'avait ni navigateur ni shell ;
**rien n'a été vu à l'écran**, aucun constat n'est déclaré vérifié à l'écran, aucune capture ; `ux-constats.md` non écrit,
ce qui suit condense son rapport (fichiers et lignes relus à la rédaction). La recette visuelle de `ux.md` (375, 768,
1 024, 1 440, FR et EN, `forced-colors`, mouvement réduit, libellés longs, maquettes en regard) reste à faire à F1.
Décompte : 0 bloquant, 2 jalon (J1, J2 : fix-1, fix-2, à valider), 7 avant production (AP1 à AP7), 3 plus tard (PT1 à PT3).

### À corriger dans le jalon
- **J1 · jalon · `fix-1`.** Sous 768 px, le pied fixe de C41 passe sous la barre du bas et cache le champ qui a le
  focus (E03.1-CA07, E10.1-CA05 ; `R05` §6 l. 69 ; WCAG 2.4.11) ; écrans E03.1 à E03.5, E03.8, E10.1 à E10.3, E10.7.
  `wizard-classes.ts:119-123` place le pied à `bottom: --size-nav-bottom-height` sans `env(safe-area-inset-bottom)`, que
  la barre ajoute (`globals.css:55-57`, `shell-classes.ts:58`) en `viewportFit: "cover"` (`(space)/layout.tsx:17`) :
  avec ≈ 34 px de zone de geste, la barre (z 90) couvre le pied (z 10), 26 des 44 px de « Continuer » cachés.
  `[data-action-bar]` (`globals.css:78-87`) l'évitait, retiré en 02 et 08 sans remplaçant. `html:has([data-member-nav])`
  (l. 66-71) réserve 80 px, le haut du pied est à 117 px (≈ 139 sur deux lignes) : un champ atteint au clavier par le
  bas n'a que 7 px visibles, ou est caché. `--size-mobile-space-wizard` (`page-frame-classes.ts:46`) n'est appliquée
  nulle part, `PROFILE_PAGE_CLASSES` (`brand-profile-classes.ts:14`) ne la porte pas : ≈ 13 px du dernier contenu sous
  le pied. Libellés sur deux lignes à confirmer sur capture (« Continuer : Votre interlocuteur », « Continue: What you
  are looking for » à 375 ; tous à 320). Correctif : attribut sur le pied (`Wizard.tsx:220`) et règle de base dans
  `globals.css`, `bottom: calc(barre + env(safe-area-inset-bottom))` ; réserve et `scroll-padding-bottom` sur la hauteur
  mesurée du pied (comme `--cookie-banner-height`, `CookieBanner.tsx:64-70`) ; aucun token ni texte neuf ; un test e2e à
  375 (`boundingBox`, +2 s au plus). Même défaut hors jalon sur C39 (`sticky-aside-classes.ts:12`) : redit, non corrigé.
- **J2 · jalon · `fix-2`.** « Enregistrer et reprendre plus tard » dit « enregistré » avant confirmation (E03.1-CA04,
  CA05 ; `textes.md` l. 84 : « jamais montré sur un échec »). `CreatorProfileScreen.tsx:657-661` et
  `BrandProfileScreen.tsx:579-583` annoncent `leaveAnnounce` dès le clic ; la notice (`:711`, `:648`) n'est masquée
  qu'à `retrying`, visible pendant `saving`. Scénario : hors ligne ou PATCH en échec, C25 dit « Non enregistré », le
  membre clique, le lecteur d'écran annonce « Votre profil est enregistré », la notice paraît pendant la nouvelle
  tentative puis disparaît. Correctif : `flush`, notice et annonce au retour à `saved` ou `idle`, rien à `retrying`
  (C25 dit l'échec), clés existantes ; cas d'échec à `creator-profile.spec.ts:442` et dans `brand-profile.spec.ts`
  (+2 s au plus).

### Avant production
- AP1 : segment courant dessiné « fait » (vert ; contour épais en `forced-colors`) : avec RU-32, revenir à l'étape 1 le
  rend indiscernable, seul le compteur le dit (`R05` §6) ; proposer `current`, au moins sous `forced-colors`.
- AP2 : en `forced-colors`, un segment `gap` est identique à un `todo`.
- AP3 : segment `todo` à 1,4:1 sur la carte, 1,5:1 sur la page, lien sans texte (WCAG 1.4.11 à risque) ; proposer un
  contour d'un token existant (`text-tertiary`, 5,8:1), à valider par le fondateur (écart N2).
- AP4 : bascule de C44 : l'état (« Complet », « Lien à corriger », date) n'est ni dans le nom ni dans la description ;
  proposer `aria-describedby`.
- AP5 : « À demander » (badge) en ton alerte comme la maquette, alors que le badge n'est jamais un manque (P E10-Q20) ;
  proposer un ton neutre, à trancher en F1.
- AP6 : le repli « Facultatif, à compléter plus tard » côtoie « n étapes à compléter » (même mot, deux sens) ; proposer
  « Facultatif ({n}) », texte à valider en F1.
- AP7 : EC-RUF-04-5 (libellés courts hors du nom accessible, WCAG 2.5.3) à arbitrer.

### Plus tard
- PT1 : E03.6 sans « Revenir à l'étape 5 », qu'E10.4 a.
- PT2 : l'aperçu s'ouvre dans un nouvel onglet pour la marque, dans le même onglet pour le créateur.
- PT3 : tête d'E10.6 : un nom de 120 caractères sans espace n'est pas coupé (`min-w-0 break-words`).

### Écarts N1 à N3 (avis pour F1)
Environ 300 entrées `submitted` dans `e2e/visual/app-deviations.ts`, en 41 causes (`RUF_CAUSES`, l. 903-973), par ligne
RUF-02 à RUF-09. Avis `expert-ux` : chacune découle d'une décision écrite (RU-32, F0 Q4 à Q6, B, `textes.md`) ou d'un
composant livré ; acceptables sous réserve de fix-1 (cause `foot`). Autres reports : couples visuels dépendants du jour
(E03.5:etape-5, E14.1:hub, E14.3:audience-accordee ; E03.3:etape-3-tout, à vérifier) à rendre indépendants du jour avant
F1 ; E03.3 et E03.8 instables en capture ; l'aperçu de marque lit une fois `GET /v1/me/brand-profile` pour la colonne du
shell (état seul), alors que l'arbitrage S disait « jamais » : à soumettre à la revue de sécurité (ligne R).

### Réponse du fondateur à F1 (2026-12-06)
« oui à tout, écarts accordés, textes anglais validés » : 15 écrans, places des champs, écarts N1 à N3, textes anglais, états sans maquette, EC-RUF-05-1 et écarts de `06b` §8 acceptés (inscrits en `06b` §7). Propositions AP3 (contour des segments `todo`), AP5 (ton neutre de « À demander »), AP6 (« Facultatif ({n}) ») adoptées : à joindre aux correctifs de la ligne R. Lecture de `GET /v1/me/brand-profile` par l'aperçu : à trancher par la revue de sécurité (R).

## Revue
`testeur` et `expert-cybersecurite`, 2026-12-06, plage `eae625fe..53d10968` (code arrêté à `95a49e3a`, CI verte).
**Décompte : 0 bloquant ; 9 « jalon »** (RUFT-1 à RUFT-8, RUFS-1) **+ AP3, AP5, AP6** (revue UX, adoptés à F1) →
`fix-3` à `fix-8` ; **5 avant production** (RUFT-9 à 12, RUFS-4) ; **6 plus tard** (RUFT-13 à 16, RUFS-2, RUFS-3).
Conforme (`testeur`) : diff serveur limité à `db-tests/t1-anonymisation.test.ts` et `case-floors.ts` (RUF-T6 accordé) ;
e2e 325 s en CI (RUI : 340 s selon `testeur`, 337 s selon § Tests ; borne retenue 357 s) ; planchers relevés
(brand-profile e2e 11, visuel 54, profile-steps 28) ; tolérances et masques intacts, aucune image ; 18 couples ; RUF-T1
FR et EN ; anciens composants supprimés ; `data-*` présents ; invariant 7 côté créateur (`creator-profile.spec.ts:905`).
Non couvert : `E2E_VISUAL=app`, `db-tests` et e2e non rejoués en local ; assertions retirées des specs de vérification
pas toutes relues. Contrôles (sécurité) : `frozen-keys`, `client-links`, `profile-steps` 79/79 ; RUF-T1 rejoué contre
`2533fdde` : 0 écart ; `check-security-review` ok ; diff serveur vide hors cas accordé ; aucune dépendance.

### À corriger dans le jalon
- **RUFT-1 · `fix-4`.** Garde visuelle assouplie, jamais refermée après F1 : `ruf()` (`e2e/visual/app-deviations.ts:976-983`)
  marque 286 écarts `submitted` ; `tests/visual-compare.test.ts:774-777` les admet pour tout `E03.*`, `E10.*` d'identifiant
  `RUF-*` (l'assertion d'origine exige `granted` et `(<id>)` dans `06b` §7). `06b` §7 l. 293 accorde en bloc, sans
  identifiant par écart. Correctif : `ruf()` en `granted` ; assertion stricte rétablie, satisfaite pour `RUF-*` par la
  clé de cause (`RUF_CAUSES`, 41) et une borne épinglée, jamais par un identifiant par écart.
- **RUFT-2 · `fix-8`.** RUF-AX (invariant 15) très partiel : ~15 passes `expectNoAxeViolation` ; aucune sur E03.8, E10.3,
  E10.4, E10.5, E10.7 ; une combinaison pour E03.6 (FR 375), E10.2 et E10.6 (FR 1 440) ; étape 5 en FR 1 440 (+ dialogue
  375) ; EC-RUF-03-2 a réduit l'étape 2 à deux combinaisons. Correctif : boucle langue × largeur sur les 15 écrans, dans
  les pages déjà ouvertes ; budget insuffisant : mesuré, arrêt, accord du fondateur.
- **RUFT-3 · `fix-6`.** Échecs de publication et d'envoi sans test (E03.6-T03 : « double clic, 409, échec ») :
  `use-creator-publication.ts:76-81` (409 puis `failed`), `CreatorReview.tsx:146` (`publish.failed`), `BrandReview.tsx:165-173`
  (`submit.unavailable`, `unsaved`, `locked`), interrupteur (`use-creator-publication.ts:95`). Seul le double clic est
  testé. Correctif : `page.route` dans les parcours existants (échec, puis passage), +2 s.
- **RUFT-4 · `fix-5`.** Balayage « aucun montant » (invariant 7) réduit : l'ancien `expectScreen` appliquait
  `/\b(tarifs?|prix|price|rates?|net|fee)\b|[€$]/i` en FR et EN, à 375 et 1 440 ; restent l'étape 1 FR
  (`creator-profile.spec.ts:394`) et l'étape 5 FR (`:902`) ; étapes 2 à 4, revue, E03.7, E03.8 et l'anglais jamais
  (`shown`, l. 1017-1128, ne sert qu'à l'absence de français). Correctif : sur `shown`, la revue et « Mon profil »,
  `[€$£]|\b(tarifs?|prix|montants?|price|fee|amount)\b`, sans faux positif sur « engagement rate ».
- **RUFT-5 · `fix-6`.** Risque nommé ci-dessus (« saisie perdue au changement d'étape », pause de 600 ms) et historique
  non prouvés : aucun test ne tape puis change d'étape aussitôt ; aucun `goBack`/`goForward`, alors que l'étape passe par
  `pushState` (`CreatorProfileScreen.tsx:308`, `flushAll` l. 388 ; marque l. 274, `flush` l. 334). Correctif : un cas
  créateur, un cas marque (taper, « Continuer » aussitôt, base lue par `poll`, `goBack` : valeur et étape), +1 s.
- **RUFT-6 · `fix-6`.** Course « ‹ Compte » corrigée sans test (EC-RUF-07-6, `member/use-leaving-page.ts:14`) ;
  `client-links.test.ts` ne teste que la fonction pure. Correctif : e2e créateur et marque, clic juste après un changement
  d'étape, URL finale = compte ; rouge sans le crochet.
- **RUFT-7 · `fix-4`.** Couples dépendants du jour (E03.5:etape-5, E14.1:hub, E14.3:audience-accordee ; E03.3:etape-3-tout
  à vérifier) et captures instables (E03.3, E03.8), signalés par `expert-ux` ; `e2e/support/visual/couples.ts` inchangé
  depuis `9d3b7efe` (couples locaux). Correctif : dates semées tirées de l'horloge figée (`MOCKUP_INSTANT`,
  `neutralize.ts:18`) ; deux passes `E2E_VISUAL=app` consécutives, la seconde un autre jour (clôture).
- **RUFT-8 · `fix-7`.** Identifiants absents des titres de tests (E03.4-T01, E03.5-T01/T02, E03.6-T0x, E03.7-T0x e2e,
  E03.8-T01, E10.4 à E10.7-T0x, RUF-T4, RUF-T5) : la table `CA` → test de la clôture ne se construit pas mécaniquement.
  États créateur sans maquette (`E03b` §5) sans e2e : sans alias (`CreatorProfileScreen.tsx:242`), modification refusée
  d'un profil publié (`refusalViewOf`), chargement, indisponible, hors ligne. Correctif : titres par identifiants ; trois
  cas courts dans `creator-portfolio.spec.ts`.
- **RUFS-1 · `fix-5`.** Garde RUBS-5 absente là où les adresses saisies sont réaffichées : `creator-portfolio.spec.ts:280-302`
  (E03.6, E03.7), `:327-373` (EN 1 440), `brand-profile.spec.ts:398-412` (E10.4 à E10.6), `verification-brand.spec.ts:170`
  (E10.6, ligne du badge) ; champs `creator-recap.ts:151` (`profileUrl`), `brand-recap.ts:100` (`website`), `:182`
  (`contactUrl`). `main a[href^="http"]` n'est vérifié qu'aux étapes de saisie (`creator-profile.spec.ts:483`, `:733` ;
  `brand-profile.spec.ts:79`) et sur l'aperçu (`:594`) ; S §3 l'exige dans chaque spec. Impact nul aujourd'hui (rendu en
  `<span>`). Correctif : `toHaveCount(0)` sur E03.6, E03.7, E10.4, E10.5, E10.6, une valeur `https://` réellement semée ;
  +0 s ; tests seuls, pas d'I-4.

### Correctifs adoptés à F1 · `fix-3`
- AP3 : contour du segment `todo` en `text-tertiary` (aucun token neuf) ; axe ne mesure pas 1.4.11 : contraste du contour
  calculé, ≥ 3:1 contre la carte et la page.
- AP5 : « À demander » en ton neutre (`BrandBadgeRow.tsx:77`, aujourd'hui `warning`) : test unitaire de la vue, e2e sans
  la classe d'alerte.
- AP6 : « Facultatif ({n}) » : `creator:wizard.fold`, `brand:wizard.fold`, FR et EN (`textes.md` l. 93, 469) ; les specs
  lisent `copy.wizard.fold` ; parité FR/EN, aucune collision avec `wizard.toComplete`, `frozen-keys` intact.
`E2E_VISUAL=app` rejoué en `fix-4` (contours et ton changent N1 à N3).

### Avant production
- RUFT-9 : RUF-T2 prouve la table étape par clé, pas le rendu d'un champ dans son étape (`STEP_OF_*` lu par les seuls tests) ;
  C solde « Contrôle champ par champ » avec une preuve DOM.
- RUFT-10 : `creatorRecapOf` (`creator-recap.ts:278`) sans test unitaire (la marque en a 6) ; « aucun nom de fichier,
  aucun lien » non prouvé côté créateur.
- RUFT-11 : `forced-colors` (AP1, AP2) et mouvement réduit non testés.
- RUFT-12 : logique dupliquée `creator-profile-steps.ts:262-299` et `brand-profile-steps.ts:205-240` (`StepState`,
  `stepsToCompleteOf`, `minutesLeftOf`…), à extraire sous `member/`.
- RUFS-4 : site et nom légal de marque partent vers Apollo (`apollo/mapping.ts`, `apollo-connector.test.ts:659`), le libellé
  gelé disant « Visible uniquement par l'équipe INFLUX » ; porté par D33 et la revue RGPD du Lot 6, rien dans RUF.

### Plus tard
- RUFT-13 : specs de plus de 700 lignes en peu de tests (`creator-profile` 2, `creator-portfolio` 1).
- RUFT-14 : corps de commit listant les assertions remplacées par catégories seulement.
- RUFT-15 : CI rouge sur `a363e9d5` pendant que `06f5f040` était poussé par-dessus.
- RUFT-16 : l'assertion négative du test de fix-2 (`creator-profile.spec.ts:512-518`, `brand-profile.spec.ts` vers l. 468)
  n'attend pas la fin de la nouvelle tentative.
- RUFS-2 : `modele-secu.md` §4 (l. 68-69) à reformuler à la clôture (ci-dessous).
- RUFS-3 : `brand-profile.spec.ts:586-591` : balayer `body`, non `main` (+0 s).

### Verdict
Aucun veto. Lecture de `GET /v1/me/brand-profile` par la coquille sur l'aperçu de marque : **admise** par
`expert-cybersecurite` (antérieure au jalon : L2B-13, `MemberShell.tsx:114`, `use-brand-summary.ts:19-22` ; réduite à
l'état par `summaryOf`, `brand-profile-view.ts:522-530` ; l'aperçu ne lit que `creator-view` et le logo en vigueur ; test
`brand-profile.spec.ts:586-600`) ; aucun correctif de code. Clôture sur `main` après `fix-3` à `fix-8`, attestation I-4
dans C. `production` : aucun bloquant RUF ; portes générales D33, D34, D63 ouvertes.

### À la clôture (C)
- I-4 : aucun commit de la plage ne touche un chemin contrôlé automatiquement ; à couvrir (engagement S §6) : 02
  `7a228796`, 04 `06f5f040`, 06 `cf622b28`, 07 `424bbff6` (ajouté par R), 08 `dac9f6ee`, 09 `9d3b7efe`. Non requis : 03,
  05, `e1b44b0b`, `a52a107d`, fix-1, fix-2, docs ; `fix-3` à `fix-8` non plus, sauf s'ils touchent `audit.*`, une
  politique, un `GRANT` ou `supabase/config.toml`. Corps du commit C, mot pour mot (le script refuse une attestation sans
  le marqueur simple) :
  ```
  security-reviewed: 2026-12-06
  security-reviewed: 2026-12-06 covers 7a228796 06f5f040 cf622b28 424bbff6 dac9f6ee 9d3b7efe
  ```
- RUFS-2 : `modele-secu.md` l. 68-69 devient « l'écran d'aperçu ne lit jamais `GET /v1/me/brand-profile` ; la lecture
  d'état de la coquille (`summaryOf`) est admise ».
- RUFT-7 : seconde passe `E2E_VISUAL=app`, un autre jour que `fix-4`.

## Extension RUF-X (demande du fondateur, 2026-12-06)
**Demandes** : profil complet = l'aperçu « Ce que voit une marque » avec « Modifier » ; étapes en sous-menu de « Mon profil » pendant l'assistant et la
modification seulement ; entête C44 avec icônes et statuts. Maquette `maquettes/profil-definitif.html`, variante A partout.
**Réponse** : « oui aux trois (décisions, lignes fix-11 à fix-13, source des icônes à l'architecte), refusé et suspendu comme proposé » ; refusé : aperçu avec
« Modifier » ; en attente et suspendu : aperçu sans « Modifier ». **Décision** : D97 (amende D74 SN-B, D96) ; écarts : `06b` §7 (8 lignes du 2026-12-06).
**Hypothèses 1 à 15 de la maquette : toutes validées** : 1 « Vérifier et publier » au moment 1 seul · 2 segments gardés sous 1 024 px · 3 E10.7 sans segments ·
4 « Mon profil de marque » · 5 icônes à E03.3, E03.4 seules · 6 aucune mention juridique ajoutée · 7 « à reprendre » par niveau · 8 tailles du `h1` gardées
(Lot 6bis) · 9 moment 2 sans étapes · 10 aperçu à la place d'E03.6, E03.7, redirection · 11 en attente, suspendu sans « Modifier » · 12 moment 3 : colonne et
pied « Revenir à mon profil » · 13 moment selon l'état serveur · 14 marque : moments 1 et 3, aperçu de marque après RUF · 15 champs internes hors aperçu.
**Code** (`fix-11` à `fix-13`) : maquette § 7 ; aucune lecture serveur, route, champ, migration ni token neufs ; clés gelées (16, 26, 67) intactes.
**Juriste (D34), avant `production`** : `creatorProfile:networks.verif.requested` (« Vérification du compte / de l'audience demandée le {date} ») et
`networks.verif.resume` (« … à reprendre »), FR et EN ; question : le logo du réseau près de « Compte vérifié » peut-il faire croire à une certification par le réseau ?
**Ouvert** : source et emplacement des glyphes (`architecte`, avant la ligne qui les pose) ; jalon de l'aperçu de marque (`chef-de-projet` puis fondateur) ;
icônes ailleurs, décision d'ensemble après recette ; `visibility.on` sur un profil publié (relecture D48). Aucune question en attente du fondateur pour le code.
