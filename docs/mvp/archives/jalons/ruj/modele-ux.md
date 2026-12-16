# RUJ-B — UX (`expert-ux`), 2026-12-14
> Composants de `BO/ui/` ; `-x` = token `--x`. **Aucune couleur ni token
> neuf** (contrastes : `20` §11.4). Jumeaux d'apps/web inchangés : ce qu'ils ne savent pas
> dessiner se compose au backoffice avec leurs classes. Français seul.

## 1. Commun
- **Retard** (liste, tableau, rail, faits) : drapeau, mots, `text-bo-sla-overdue-text` (F0 2). En
  `feedback-warning` : alertes, verrou, Brevo et Apollo sous l'objectif.
- Icônes manquantes ajoutées à `ui/icons.ts`.
- **Troisième niveau du fil** : décision = nom servi de l'entrée (marque, alias, titre), sans préfixe ni
  « : à valider » (sinon « Entrée sans nom ») ; version soumise = **« Version soumise »**, constant.
- **Raccourcis** (U-P2) : un seul bouton (rail), un seul dialogue ; les boutons d'écran partent. Lignes déclarées par
  l'écran, sinon globales ; titre « Raccourcis », décision « Raccourcis de la décision » (libellés `-size-bo-label-decision`).

## 2. Tableau de bord (`proto-bo-accueil`)
Ordre : en-tête ; À traiter ; Files ; Alertes ; Aujourd'hui ; revue. `Section` `bo`, `gap-5`.

| Maquette | Composant et jeton |
|---|---|
| en-tête | `PageHeader` ; `Button` secondaire avec icône |
| `.urgent`, `.today` (`PropertyList`) | deux colonnes `xl:gap-8`, une en dessous |
| `.mini li` | lignes `-size-tag` (36), filet `border-subtle`, lien étiré, survol `surface-raised` et `-effect-bo-row-indicator` ; composées hors `RowList` |
| `.tbl` | `DenseTable` ; « vide » sur 4 colonnes ; « 0 », « — » tertiaires |
| `.alerts` | icône 16 `feedback-warning-icon`, code mono 12 `-size-bo-alert-code`, phrase, âge à droite insécable ; comptes : `Disclosure` `group` |

- **SÉCU** : cadenas, phrase courte de la maquette (« Connexion de {nom} depuis un nouveau navigateur ({navigateur}). »),
  « Ce n'était pas moi » (bouton d'aspect lien), date à droite ; la démarche actuelle passe dans le dialogue (texte : S).
- **Dialogue F0 8** : `Dialog` `confirm`, titre = le lien, étapes numérotées, « Fermer » focalisé, focus rendu.
- **Seuil d'ancienneté** : sous le tableau, triangle d'alerte, phrase et lien actuels, sans cadre.
- **Revue** : `Disclosure` `group` fermé, administrateur.
- **Par bloc** : squelette sans balayage ; `ErrorNotice` actuel sous son titre, « Actualiser » relance. Calme : coche
  `feedback-success-icon` et phrase. Aucune alerte : phrase actuelle.
- **Éclair** : après « Actualiser » seul, `animate-flash-strong` sur l'heure et chaque nombre changé (tableau, rail), un
  « 0 » écrit secondaire le temps de l'éclair (RU-11) ; mouvement réduit : aucun, l'annonce suffit.

## 3. Listes (`proto-bo-listes`)
**Résumé** 14 px : nombres gras, retard nul sans drapeau.

**Filtres**, un seul groupe qui passe à la ligne : bascule « Hors délai seuls » (drapeau) ; séparateur ; communs puis
propres ; « Période de dépôt » (calendrier). Pastilles `filterPillClasses("bo")`, 36 px (F8) :
- liste : `select` natif dans la pastille, « Nom : valeur », chevron ;
- active : pastille `active` « Nom : valeur » et croix, à la même place ; puis « Réinitialiser » (`Button` texte, icône).
  La barre « Filtres actifs » disparaît ;
- période : ouvre `Dialog` `confirm`, deux `DateField`, « Appliquer », « Annuler » ; erreur dans le dialogue.

**Tableau** `DenseTable` : alerte et ancienneté (12 px, triangle `-size-icon-dense`) à côté du nom dès 1 280, dessous en
deçà, au-dessus du lien étiré ; « libre », « aucun » tertiaires ; cadenas et « nom · heure ».
- **U-P1** : la file 1 tient à 1 440 sans défilement (à prouver). Autres files : la région défile, nom collé, Échéance en
  2e ; les cellules à plusieurs valeurs (champs, réseaux, badges, motif) passent à la ligne, jamais tronquées.
- **E16-Q09** : première colonne collante dès que la région défile.

**Pied** : « Page n » et notes à gauche (« raison sociale non demandée » seulement si aucune ligne n'en sert) ; touches
et `Pager` à droite (« Première page » dès la page 3).

**Vides** (`EmptyState`) : file vide comme dessinée ; filtré = loupe, phrase actuelle,
« Réinitialiser » ; page vide = boîte, phrase, « Première page ». Chargement : cinq lignes fixes. Erreur : `ErrorNotice`,
« Réessayer ».

**Inscrits** : ligne des échecs (cercle d'alerte erreur, lien) ; recherche en pastille avec loupe et texte indicatif,
anneau sur la pastille ; « Chercher » `sr-only focus:not-sr-only` (jamais de focus invisible) ; pastilles ci-dessus ; règle
12 px. Huit colonnes, sans adresse (F0 3) : **« suspendu » / « supprimé » en 2e ligne** 12 px secondaire, en mots, sans
couleur ; ligne simple sinon. Synchronisation : sablier « en file », cercle et « échec » erreur gras, « synchronisé » nu,
reste tertiaire. **Vue des échecs** : même gabarit, plus la sélection, `BatchBar` et le compte rendu actuels.

## 4. Décision E05.1 (`proto-bo-decision`), cadre des neuf files
- **En-tête** : h1 à gauche, « Rendre la main `l` » et « Fiche du compte ▮ » à droite ; **une ligne de faits** qui
  porte prise en charge et retard (leurs bandeaux quittent la colonne) ; « Aller à la décision » sous 1 024.
  « Consultation enregistrée » : retirée là où le chapeau C62 la dit, gardée ailleurs ; ▮ du h1 lu, non dessiné.
- **Dossier** : dans l'ordre E05-Q01 (P), `Section` `bo`.
- **À contrôler** : `LayerBadge` public, lien externe à droite (« nouvel onglet » lu). `ReviewChecks` : `-grid-bo-check` dès
  1 280, `gap` 4 × 24, filets `border-subtle` ; valeur `font-display` 16 ou texte 16 ; métadonnées et motifs 12 px
  tertiaires. **E05-Q12** : trois colonnes à 1 280, la valeur passe à la ligne ; une colonne en deçà.
- `.badge--info` : `StatusBadge` `info` ; `.was` : « Avant : » et `<s>` ; `.nologo` : `LogoPlate` 48 `dashed` ;
  `.idv` : `IdentifiedView` `block` (⬥, écart acquis RUC) ; sous 1 280, ses libellés `-size-bo-label-compact` (à 1 024 la
  maquette coupe l'adresse lettre à lettre).
- **Historique** : `Disclosure` `fold`, « n événements », `Timeline` `bo`.
- **Colonne** (`DecisionPanel`, `-spacing-bo-panel-w`, collante) : une seule carte, volets en `InnerPanel` (trois niveaux de
  surface au plus) ; `section` nommée par son h2 « Décision » (**U-T5**). Contenu et ordre : la maquette.
- **Volets** : publier, motif (`ChoiceGroup` dense, message servi), rendre la main : ordre visuel de la maquette,
  **focus sur « Garder la main »** (E05c-Q07).
- **Décidé** : `Notice` success, « Entrée suivante : {nom} » pleine largeur, focalisée, « Revenir à la file » ; « Rendre la
  main » et touches retirés. **Second avis, réexamen** (E05c-Q08) : même volet, phrase actuelle de l'acte. Dernière
  entrée : phrase et retour seul.

## 5. États non dessinés (F7, D88) ; textes actuels
| État | Forme |
|---|---|
| Verrou bientôt expiré | tête de colonne, `Notice` warning, horloge, « Prolonger » |
| Expiré ; levé par un administrateur | idem, cadenas ; « Reprendre l'entrée » si expiré |
| Lecture seule | faits : « En cours — {nom}… » ; colonne : `Notice` info (œil), « Vous pouvez lire… » ; en-tête : « Lever le verrou » (administrateur) à la place de « Rendre la main » |
| Périmé, modifié après examen | tête de colonne, `Notice` warning ; badge warning (stylo) sur chaque ligne changée ; relecture actuelle, aucun bouton ajouté |
| Clos | colonne : `Notice` et bloc actuel, sans issues ni touches |
| Alertes | À savoir : une ligne par alerte et l'introduction actuelle ; badge « Alerte » (triangle) sur la ligne du champ que l'alerte nomme |
| Erreur d'action, hors ligne | `ErrorNotice` dans le volet, saisie gardée |
| Ouverture | h1 de la file, squelette à hauteur fixe ; échec : phrase, « Réessayer », retour |

## 6. E05.2 à E05.9 : même cadre, « À savoir » d'abord, puis
- **.2** : Ce qui a changé (badge et « Avant », sans motifs, E05c-Q04) ; Portfolio ; Réseaux et chiffres (C62) ; Profil.
- **.3** : Brief ; Campagne ; Marque. **.4** : Visuel ; Grille ; Légende ; Profil.
- **.5** : Demande ; Pièces ; Ce qu'il faut constater (C65) ; Ce que je constate ; Écarts. **.6** : de même, sans Pièces ni Écarts.
- **.7** : Contestation ; Décision contestée ; Pièces du refus. **.8** : Changement (C62) ; Badges. **.9** : Demande ; Critères ; Message.
- Constats dans le dossier ; colonne : commentaire et issues seuls.
- « À savoir » n'existe que s'il a un contenu ou une phrase actuelle « aucune alerte ».

## 7. Version soumise (E05b.2, `proto-marque` `soumise`)
- `PreviewFrame` `strip` (œil, contour tireté info), premier contenu, texte de la
  maquette ; puis `BrandHero`, `KeyFigures`, Présentation, Ce qu'elle recherche (`ChipList`, deux colonnes dès 640),
  Façon de travailler (libellé `-size-property-label-reading`, « Site web » avec `LayerBadge` interne). Colonne de lecture
  seule, sans encadré.
- **Badge « Marque vérifiée » sans `InfoTip`** : pastille statique, comme dessinée ; aucun jumeau `InfoTip` ni phrase
  de badge copiée (A §6 ; C65 n'en porte pas).
- **Attente** (2 s au plus) : squelette, sans texte visible.
- **Sans réponse** (onglet de décision fermé, parti ailleurs, ou réponse invalide) : `EmptyState` (œil barré), titre
  « L'aperçu n'est pas disponible », texte « Il se lit depuis l'écran de décision de l'entrée, qui doit rester affiché
  dans son onglet. Ouvrez cet écran, puis réessayez. », « Réessayer » (renvoie la demande), « Revenir
  à la file ». **Aucun lien vers l'entrée** : il la prendrait en charge.

## 8. Habillage seul (F0 10)
Connexion, activation : contenu, ordre, textes actuels ; colonne étroite, halo, carte `surface-card` `radius-card`, h1
`title-section`, champs et pilule de la charte. Erreurs : `EmptyState`, textes actuels. E19.1 : relu, RUC-B §7 acquis.

## 9. Écarts pour `R06b` §7 (hors F0 et P)
Chevron sur l'historique (seul signe qu'il s'ouvre) ; libellés C62 sous 1 280 ; glyphe ⬥ ; focus « Garder la main » ;
icône d'À savoir alignée au texte ; badge sans infobulle ; version soumise sans retour, faits, campagnes ni encadré.
