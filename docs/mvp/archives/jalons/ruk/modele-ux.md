# RUK-B — UX (`expert-ux`), 2026-12-17
> Composants de `BO/ui/` ; `-x` = token `--x`. `fc`, `cp`, `rc`, `ad` = `proto-bo-{fiche-compte,campagne,recherche,admin}.html`,
> `keo` = `assets/keo.css` ; `:n` = ligne. **Aucune couleur ni token neuf** (contrastes : `20` §11.4). Jumeaux
> d'apps/web inchangés : ce qu'ils ne dessinent pas se compose au backoffice, par classes aux tokens.

## 1. Mesures relevées
| Mesure | Jeton, composant | Source |
|---|---|---|
| Zone : 32 px, gouttière, écart 24, largeur bornée, halo | `MAIN_CLASSES` inchangé | keo:320 |
| Fiche : écart 24 puis 48 dès 1 280, colonne 352 | `-grid-bo-panel` (`RecordLayout`) | fc:14-15, cp:14 |
| En-tête : écart 12 ; identité et actions 12 × 32 ; logo 56 | `RecordLayout`, `-size-thumb` | fc:23-26 |
| Section : filet, 24 haut et bas, écart 12 | `Section` `bo` | fc:18 |
| Phrases datées : date 120, écart 12 ; faits 8 × 32 | `-grid-bo-timeline`, `spacing-2` `spacing-6` | fc:40, 45 |
| Vignettes 112 au moins, 4:3, écart 8 | `-size-bo-thumb-min` | fc:60-61 |
| Colonne : carte dès 1 280, `padding` 24 ; libellés 120, identifiés 96 | `-size-bo-label-side`, `-size-bo-label-identified` | fc:66-72, 93 |
| Synchronisation : nom 64, écart 8 | `-grid-bo-sync` | fc:76 |
| Repli de geste rare et « Changer » : 44 px | `-size-touch-target`, passé à `Disclosure` `rare`, `change` | fc:86, ad:75 |
| Campagne : libellés 176 | `PropertyList` `summary` | cp:94 |
| Recherche : barre 4, retrait 24 ; chapeau 12 × 16 | `IdentifiedView` `zone` | rc:14-15 |
| Filtres : pastille 36, séparateur 1 × 24 | `FilterBar` `bo` | rc:22-24 |
| Cartes : `minmax(18rem, 1fr)`, 32 × 24, photo 4:3, corps écart 2 | `-grid-photo-cards`, `PhotoCard` | rc:37, 40, 61 |
| Dialogue des filtres 672, 85 dvh | `-container-filters` (`FiltersDialog`) | rc:103 |
| Panneau 832 ; `sec2` 960, filet, `padding` 24 ; double validation 832, libellés 160 | `-container-bo-form`, `-container-bo-page`, `-size-bo-label-dual-control` | ad:58, 68-70 |
| Champ extensible 288 ; « Second facteur » 256 | `-container-field-sm`, `-container-field-xs` | ad:60, 264 |
| Lignes 36 (44 avec case de 24), tête 30 | `DenseTable`, `-size-checkbox` | keo:331-332, ad:49 |
| Vues 32 ; barre de lot 8 × 16, bouton 36 ; étiquette 32 | `SegmentedControl`, `BatchBar` (`-size-tag`), `spacing-6` | ad:52-54, 74, 184 |

## 2. Fiches de compte
- **E06-Q09**, repliés, ouverts au geste comme le brouillon. « Lancer la vérification » (en-tête, `aria-expanded`, absent
  sans cible) : panneau `InnerPanel` `form` sous le tableau des Badges, focus sur la première cible, contenu actuel
  d'`AccountOpeningBlock`. Retrait : dernière colonne (`sr-only` « Action »), bouton texte « Retirer » (nom lu « Retirer
  {badge} ») ; même panneau : motif, message, confirmation. Un panneau à la fois ; « Annuler » rend le focus. Demande
  vivante : badge warning et lien actuel ; contestation : lien actuel. Aucune ligne à geste : pas de colonne.
- **E06-Q10** : `StatusBadge` « Compte suspendu » (warning) ou « Compte supprimé » (neutral) ; `Notice` datée (textes de P)
  en tête de la colonne principale, `warning` puis `info`. Supprimé : ni action d'en-tête, ni geste de badge, ni repli sauf
  « Données personnelles » avec demande non close.
- **Libellé de lecture** sans heure (non servie, EC-RUK-A-2) : « Consultation enregistrée à votre nom. » ; créateur :
  « Vue identifiée · nom légal et chiffres exacts · consultation enregistrée à votre nom ».
- **Aperçus** (E06-Q05, E17-Q03), forme RUJ-B §7 : attente 2 s au plus en squelette sans texte ; sans réponse ou réponse
  invalide : `EmptyState` (œil barré), « L'aperçu n'est pas disponible », « Il se lit depuis la fiche, qui doit rester
  affichée dans son onglet. Ouvrez-la, puis réessayez. », « Réessayer » ; aucun lien vers la fiche (lecture journalisée).
  Image absente : même cadre `surface-raised`, icône image barrée et « Image non chargée » (photos, vignettes) ; logo :
  `LogoPlate` à initiales.

## 3. Campagne
- **E17-Q04** : « L'offre » ajoute Messages clés et Restrictions sous Brief ; Produit envoyé, conservé, Frais d'envoi sous
  Produit et secteur ; photos (`CampaignPhotosBlock`, au geste) en fin. « Le travail attendu » : Éléments demandés aux
  candidats après Livrables, territoire avec les droits. « Pour qui » : Âges, Répartition en fin. Section « Alertes » (C60,
  doublon RG95 compris) après À traiter, seulement avec contenu ou phrase actuelle. Colonne : groupe « Marque » (compte
  vérifié, pays, langue, campagnes publiées) entre cycle et bloc interne. Ligne sans valeur : « non renseigné ».
- **E17-Q07** : brouillon, badge neutral « Brouillon » (crayon) ; refusée, badge error « Refusée » (croix cerclée). À
  traiter sans nombre : phrase de P, même icône ; refusée : motif servi dessous. Sans « Créateurs compatibles » ; cycle
  « pas encore » ; gestes : « Corriger un champ » seul.
- **E17-Q11** : sans version, aucune mention au titre ; la colonne garde « aucune pour l'instant ».

## 4. Recherche identifiée
- **E13-Q09** : accepté (D58) ; à 768, une colonne, rien de collant ni de replié.
- **E13-Q10** : `j`, `k` carte suivante, précédente ; `Entrée` ouvre la fiche ; `?`. `useListKeys` reçoit les mots de
  l'écran (« Carte suivante, précédente », « Ouvrir la fiche »), lien du nom en `data-entry-link`, anneau sur la carte.
- **E13-Q11** (F0 3) : densité `bo` pour rail, bande, pied et boutons (28 px, 14 px ; « Retirer » du vide compris) ; cartes
  à la maquette : nom `text-md`, audience `text-sm`, raisons `text-xs`, flèches et pastilles inchangées.
- **Couverture au geste** (A §4, RU-42) : cadre 4:3 `surface-raised`, `radius-card`, badge conservé ; au centre « Voir le
  visuel » secondaire et ▮ (nom lu : « Voir le visuel de {nom}, lecture enregistrée »). En cours : `Skeleton` ; échec :
  « Visuel indisponible. », « Réessayer » ; sans visuel ou paire bloquée : fond vide, sans bouton. Une seule image : ni
  flèches ni points. **U-T2** : le lien étiré couvre le corps, jamais le cadre.

## 5. Administration
- **E21.1** : cause `configuration_missing` : la cellule nomme le réglage (`setting`, 06a), mots de la fiche.
- **E21-Q18** (gabarit E21.4), sur Comptes internes : en-tête, notice de secours, panneau, tableau des comptes,
  « Invitations récentes ». « Inviter une personne » (`aria-expanded`) ouvre `InnerPanel` `form` : titre et aide actuels ;
  Adresse, Rôle, Motif ; « Créer l'invitation », « Annuler ». Créée : bloc lien à sa place (C52), et pour un admin la
  phrase d'attente et « Ouvrir la double validation ». Liste C58 : Adresse, Rôle, Créée le, Expire le, État, action.
- **Révoquer** (E21-Q16, membres et internes) : motif fermé en ligne de note sous la rangée, « Annuler », focus sur Motif.
- **E21-Q25** : « Commercial », « Administrateur » (`messages.roles`) partout où un rôle paraît.

## 6. Écrans sans maquette (relus à F1, F0 4) ; ordre des blocs
- **Réglages de recherche** : fil, h1, phrase ; `Notice` info (sablier) par demande en attente, avec lien ; `sec2` dans
  l'ordre actuel : Alertes, Ouverture, Masse critique (tableaux C58, courbe, seuils), Seuil d'anonymat, Autres réglages.
  Par réglage : valeur semi-gras, aide `xs`, repli « Changer » (champs, Motif, « Demander ce changement »). Aucun mode
  dégradé.
- **Sources de registre** : fil, h1, phrase, « Ajouter une source » à droite (admin) ; panneau d'ajout ou de modification
  `InnerPanel` `form` sous l'en-tête (relecture actuelle gardée) ; « À confirmer ou désactivées », puis « Sources
  actives », deux C58, « Modifier » en fin de ligne (admin).
- **Six autres actions** (rôle attribué, créateur vers marque, invitation d'admin, demande « mes données », réglage et
  facette de recherche) : cadre E21.3 ; `dvprops` : Action, objet (lignes actuelles d'`ActionTarget`), « Valeur actuelle »
  avant « Valeur demandée », Motif, Commentaire, Portée, Conséquences, Réversible, « Ouvrir la fiche » ; ligne sans
  donnée omise ; objet introuvable : `Notice` warning avant les boutons.
- **Confirmation d'identité** : hors E21.3, `InnerPanel` sous le geste, dans son repli ou sa section (`-container-field-md`).
  Sur E21.3, à la place du « Second facteur » (ad:264), deux champs empilés (`-container-field-xs`). Focus sur le premier ;
  saisie et comportement d'`ActionFeedback` constants ; moment de la demande (E21-Q07) : A §5 et S.
- **E21.3 dégradé** : notice, propriétés, identité, décompte, « Justification écrite » (C18), boutons, note.

## 7. États non dessinés (vocabulaire RUJ-B) ; textes actuels
| Famille | Forme |
|---|---|
| Chargement | fiches, campagne : h1 et blocs en `Skeleton` à hauteur fixe, `aria-busy` ; tableaux : cinq lignes ; `sec2` : un squelette par section |
| Erreur | `ErrorNotice`, « Réessayer » ; fiche refusée : h1 « Fiche d'inscrit » ; bloc seul en échec : dans sa section |
| Action en échec, hors ligne | `ErrorNotice` dans le panneau ou le repli, saisie gardée (RG116) |
| Envoi | bouton « Envoi en cours… », `aria-disabled` |
| Vide | section : phrase tertiaire ; tableau : phrase de `DenseTable` ; file des échecs : `EmptyState` boîte ; filtrée : loupe, « Réinitialiser » |
| Refus | `EmptyState` actuel ; entrées d'administrateur absentes pour un agent |
| Verrou | À traiter : « libre » ou « En cours — {nom} » ; campagne en validation : phrase `correct.pending` et lien |
| Hors délai | drapeau, mots, `-color-bo-sla-overdue-text` |

## 8. Écarts pour `R06b` §7
Hors délai rouge (D91) ; lecture sans heure ; couverture au geste, sans carrousel ; lien de carte hors photo ; identité
demandée par le formulaire commun ; lignes, groupe « Marque » et Alertes de la campagne ; colonne « Action » des badges.
EC-RUK-B-1 : aucun bouton de visuel sur une paire bloquée.
