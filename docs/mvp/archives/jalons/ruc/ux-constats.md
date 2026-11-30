# RUC-U — Constats UX/UI (fait foi)
> `expert-ux` (skill `design-system-influx`), 2026-11-29, arbre à `9083948c` (état de travail lu). Aucun code modifié, aucun commit.
> `B` = `apps/backoffice/src/`. Verdict : **0 bloquant**. Aucun constat ne touche une couleur ni une règle réservée au fondateur : pas d'arrêt F0.

## 0. Méthode et limites
**Aucun navigateur ouvert, aucun test lancé, axe non exécuté, aucune mesure prise par moi.** Le « axe 0 sur les écrans revus » demandé par `ux.md` **n'est donc pas prouvé par cette passe** : il repose sur des specs que j'ai lues, à confirmer par leur exécution (revue R, CI).

Sources, citées par constat :
- **[code]** fichier lu.
- **[test]** assertion lue, non exécutée.
- **[capture]** PNG trouvés dans le dossier temporaire de la session, produits par d'autres agents, commit et heure inconnus : `queue.png`, `queue-1024.png` (état de la ligne 03, avant la coquille), `shell-1440.png`, `shell-900.png`, `shell-dialog.png` (après 04), `board.png`, `dialog.png` (planche, 07). Elles ne prouvent pas l'état courant au pixel.
- **[estimé]** calcul ou déduction, à vérifier à l'écran.

Non vérifié : cadre de décision (aucune capture), C67 dans ses deux états (aucune capture), vue identifiée sur l'écran réel (planche seule), Safari et Firefox, lecteur d'écran, zoom 200 %, contraste élevé Windows, mouvement réduit à l'œil, contrastes recalculés, planche avant / maquette / application (`R05` §8).

## 1. Bloquant
Aucun.

## 2. Jalon (lignes `fix-n`)

### U-J1 — La bande de tête recouvre la colonne de décision collée
- **Écran** : tous les cadres C59, dès 1 024 px, après défilement. `B/components/ui/decision-layout-classes.ts:51` (`lg:top-9`, 64 px, sans `z-index`) ; `B/components/shell-classes.ts:25-29` (bande collante, `z-(--z-header)`, bandeaux compris, `Shell.tsx:338-352`).
- **Règle** : `17b` §1.4 (bande « jamais recouverte », donc bandeaux permanents) ; `02b` C59 (colonne en vue) ; `R05` §6, TD5.4 (focus jamais couvert).
- **Preuve** : [capture] bande d'environ 41 px sans bandeau (`shell-1440`), 99 px avec le bandeau « contrôle par les pairs » (`queue`). [estimé] avec un bandeau, 35 px de la colonne passent dessous ; avec les deux (environ 150 px), environ 85 px : le bandeau de verrou disparaît, « Prolonger » peut être couvert, focus compris. EC-RUC-05-1 justifie 64 contre 68 px, pas les bandeaux. [test] RUC-T5 ne vérifie que 352 px et `position: sticky`.
- **Correctif** : CSS seul, aucune mesure en JavaScript. Piste recommandée, à confirmer avec `architecte` : la zone de travail défile sous la bande (rangées `auto 1fr`), la colonne se cale sur cette zone. Ne pas passer la colonne devant la bande, ne pas rendre les bandeaux défilants.
- **Preuve attendue** : e2e avec bandeau, après défilement : haut de la colonne sous le bas de la bande.

### U-J2 — Colonne de décision sans hauteur bornée ni défilement propre
- **Écran** : C59, `decision-layout-classes.ts:48-52`.
- **Règle** : `ruc/modele-ux.md` §5.1 (« défilement propre si elle dépasse la fenêtre ») ; `E05` §5 l. 121.
- **Preuve** : [code] ni `max-height` ni `overflow`. [estimé] une fenêtre de 500 à 700 px avec verrou, hors délai, expiration, levée ou rappel des touches ouvert peut dépasser : le bas n'est atteint qu'en fin de dossier. Aggravant [code] : le rappel des touches reprend `DL_CLASSES` (`bo-classes.ts:100-101`, deux colonnes égales dès 768 px de **fenêtre**), dans une colonne d'environ 300 px, puis dans une carte imbriquée (`ClaimedEntryFrame.tsx:82-101`) : sens très comprimé, colonne allongée.
- **Correctif** : borne dérivée en jeton `-bo-` (fenêtre moins le décalage, aucune valeur neuve), `overflow-y` dès `lg` ; rappel des touches en `auto 1fr` (forme de `SHORTCUT_ROWS_CLASSES`) dans les adaptateurs.

### U-J3 — File : deux formes de focus superposées, anneau de ligne non fermé
- **Écran** : les files (C58). `B/components/ui/dense-table-classes.ts:41-42` (contour sur `tr`), `:81-99` (cellule collante opaque ; lien sans neutralisation) ; `B/app/globals.css:25-28` (anneau global sur le lien).
- **Règle** : `E16.1-S18` et CA07 (un anneau autour de la ligne).
- **Preuve** : [capture `queue`] un carré blanc autour de l'icône d'état, qui chevauche le filet vert, puis deux traits haut et bas qui commencent après la cellule collante ; côté droit hors vue. [estimé] la cellule collante peint par-dessus le contour du `tr`. Le focus reste visible (2.4.7 tenu) : c'est sa lecture qui est brouillée. Le comportement clavier accepté pour 03 n'est pas rouvert, seul son dessin l'est.
- **Correctif** : une seule forme, portée par les cellules (traits haut et bas sur chacune, bord gauche sur la première). **Ne pas retirer l'anneau du lien sans remplaçant vérifié dans Safari et Firefox** : le contour d'un `tr` n'y est pas garanti (non vérifié).

### U-J4 — C67 « page gardée » : la phrase annonce une prise en charge qui peut ne pas exister
- **Écran** : fenêtre trop petite, état gardé. `B/messages/fr.ts:221` ; `Shell.tsx:285-291, 386` (toute saisie dans `main` retient la page).
- **Règle** : RU-20 ; `modele-ux` §7.2 (la phrase dit la vérité). Le défaut vient de mon modèle, qui a oublié le cas « saisie seule ». Signalé au titre de la règle, bien que les effets de 08 soient acceptés.
- **Preuve** : [test `backoffice.spec.ts:1224-1233`] une simple recherche sur « Inscrits » affiche `kept` : « votre saisie et votre prise en charge sont conservées, jusqu'à l'heure d'expiration prévue ». [estimé] même effet après un filtre de file (liste native, chemin inchangé). L'agent peut croire tenir une entrée.
- **Correctif** (une chaîne, FR seul) : « Votre page reste ouverte derrière ce message : votre saisie est conservée, ainsi que votre prise en charge éventuelle, jusqu'à son heure d'expiration. Agrandissez la fenêtre pour reprendre. » Amender dans le même commit `17b` §1.7 et `modele-ux` §7.2.

### U-J5 — Espacements de C59 et de C67 différents des fiches
- **Règle** : `R05` §3 N2 (espacements : tolérance 0). Échelle lue dans `packages/ui/src/styles/tokens.css:326-330` : 5 = 24, 6 = 32, 8 = 48 px.
- **C59** [code `decision-layout-classes.ts:36-39`] : `gap-5` partout (24 px). Attendu (`E05` §2 l. 38, CA14) : 32 px en une colonne, 48 px dès 1 024 (704 + 48 + 352 à 1 440 ; [estimé] le dossier fait aujourd'hui 728 px). Correctif : `gap-6 lg:gap-8`.
- **C67** [code `small-screen-guard-classes.ts:22-25`] : `gap-6 pt-6 pb-8` (32, 32, 48). Attendu (`E19` §2 l. 36) : 24, 24, 32. Correctif : `gap-5 pt-5 pb-6`. [estimé] l'excédent d'environ 40 px compte à 844 × 390.

### U-J6 — Couleur des retards : pas « un seul endroit »
- **Règle** : critère de fin (`ruc/annexe.md`, RU-39 : la valeur retenue est celle de `--color-bo-sla-overdue-text`, un seul endroit) ; D91.
- **Preuve** [code] : `QueueCells.tsx:30, 61` et `QueueTemplate.tsx:588` lisent `feedback-error-*` ; le rail et le cadre lisent le jeton. Rouge dans les deux cas, mais un changement du jeton ne suivrait pas les files.
- **Correctif** : texte et drapeau sur `bo-sla-overdue-text` ; aucun jeton de couleur neuf (le contour de `OVERDUE_LIST_CLASSES` peut rester un contour d'erreur).

## 3. Avant production
- **U-P1** — Files à 1 440 : [capture `shell-1440`] « Responsable » coupé, « Verrou » (le nom du tenant) hors vue ; [capture `queue-1024`] une fois la table défilée, seule l'icône d'état reste collée : nom et échéance disparaissent. `17b` §1.7 admet le défilement ; la maquette tient en 1 104 px grâce au regroupement `E16` §2 (première colonne = nom). À solder par RUJ (écran 16) ; l'acceptation de 03 notée dans `run.md` ne nomme pas ce défilement.
- **U-P2** — Deux boutons « Raccourcis » de même nom et d'effets différents (pied du rail : dialogue `g` ; file ou décision : touches de l'écran) ; la touche `?` écrite au rail ouvre la liste de l'écran sur une file, rien ailleurs. [capture `shell-1440`, code `BoShortcuts.tsx:3-6`, `QueueTemplate.tsx:620-628`, test `.first()`]. Le renvoi CA10 à RUJ est accepté ; signalé ici pour les libellés (WCAG 2.4.6) : noms distincts à fixer par RUJ.
- **U-P3** — Hors colonne aussi, un élément qui prend le focus peut finir sous la bande collante (aucun `scroll-padding` ni `scroll-margin` dans `B`) : Maj+Tab, `j`/`k`, en-tête de table. WCAG 2.4.11, TD5.4. [code ; non reproduit]. Le correctif de U-J1 peut le solder : à revérifier.
- **U-P4** — C67 jamais relu à l'œil, et axe absent à 844 × 390 (`E19.1-CA09`) : [test] la boucle `backoffice.spec.ts:1114-1134` y vérifie la présence et le débordement sans axe ; axe porte sur 375 × 812 et sur la page gardée à 767 px. Relire les deux états à 375 × 812 et 844 × 390 (bouton atteignable, bande, identité longue coupée par `break-all`) et ajouter axe à 844 × 390.

## 4. Plus tard
- **U-T1** — 768 à 1 023 px : [capture `shell-900`] la navigation prend environ 340 px sur 700, le pied flotte à mi-hauteur à droite ; la forme n'est pas la « seconde ligne » simple de `17b` §1.7. RU-19, non dessinée, écart accepté.
- **U-T2** — Fonds de photo 4:3 vides (ligne 07) : [capture `board`, code `IdentifiedResults.tsx:147`, `PhotoCard.tsx:293`] environ 255 px sans information par carte [estimé à 1 440], fond `aria-hidden`, aucune identité portée. Aucun défaut d'accessibilité ni de règle : **effet accepté, non rouvert**. À reprendre quand les visuels sont servis (E13-Q01) ou à RUK ; le lien étiré rend aussi ce vide cliquable, donc ouvre une lecture journalisée.
- **U-T3** — Barre de filtres : [captures `shell-1440`, `queue-1024`] séparateur orphelin en bout ou début de ligne ; listes sans contour, chevron loin de son libellé (largeur de l'option la plus longue).
- **U-T4** — Chapeau identifié : [captures `board`, `dialog`] losange creux au lieu de ⬥ plein (`modele-ux` §6.4).
- **U-T5** — À traiter avec RUJ : cartes dans la carte de la colonne ; `#decision-panel` sans nom accessible alors qu'il recevra le focus par « Aller à la décision ».
- **U-T6** — C67 gardé : [estimé] au retour en grand, le focus ne revient pas forcément au champ (dialogue démonté sans `close()`) ; se déconnecter depuis cet écran perd la saisie sans avertissement (`E19.1-CA05`).

Déjà routé vers R par `run.md`, non compté : second `<nav>` et boutons désactivés de la pagination identifiée (`IdentifiedResults.tsx:346-371`) ; réduction pendant l'ouverture non testée.

## 5. Périmètre vérifié
| Point de `ux.md` | Résultat | Preuve |
|---|---|---|
| Rail, bande, fil d'Ariane, sous-entrées actives (D74) | conforme à 1 440 | capture `shell-1440`, code `BoNav`, `bo-nav` |
| Compteur et « hors délai » (CA15) | rouge, drapeau, nombre, texte lu ; **non visible dans RUC** (non servi, accepté) | code, test `bo-nav-ui.test.ts:199-229` |
| Cadre : deux issues, au dossier jusqu'à RUJ ; message sous le motif | conforme sur lecture | code ; test RUC-T5 (issues) ; effet E2 |
| Ordre des blocs, en-tête | ordre actuel gardé (accepté) ; en-tête conforme à `modele-ux` §5 | code `DecisionLayout.tsx` |
| Colonne 352 px | largeur couverte par test ; voir U-J1, U-J2, U-J5 | test, code |
| Vue identifiée : barre, chapeau, violet nulle part ailleurs | deux seuls lecteurs du violet ; aucun dans `apps/web/src` | recherche dans le code ; gardes et specs lues ; captures de planche |
| Fenêtre trop petite, RU-20 | logique conforme ; U-J4, U-J5, U-P4 | code, tests ; aucun rendu vu |
| Densité, cibles ≥ 24 px | lignes 36 px, contrôles 28, pastilles 36, croix et case 24 | code, captures ; non mesuré |
| Mouvement réduit (AN-1) | tests RUC-AN2 présents | non exécutés |
| **U-P2 de RUB (chevron C30)** | **soldé** : chevron au repos sur pastille à menu et liste, 180° à l'ouverture ; « Filtres » sans chevron (écart accepté) | code `ui/FilterBar.tsx:88-99, 239` ; test RUC-T3 |
| axe | **non exécuté par cette passe** | specs lues : coquille 1 024 à 1 440 et 375, décision 1 024 et 1 440, lecture 700, fiche (planche) 1 024 à 1 440 ; manque 844 × 390 |

## 6. Pour F1 (fondateur, sur `staging`, après les `fix-n`)
Défiler une décision avec un bandeau permanent affiché ; réduire la fenêtre à 600 px de haut, rappel des touches ouvert ; parcourir une file au clavier ; voir C67 à 375 × 812 et 844 × 390, à l'arrivée puis avec une page gardée. Aucune couleur ni règle nouvelle à valider.

BILAN: bloquant=0 jalon=6 avant-prod=4 plus-tard=6
