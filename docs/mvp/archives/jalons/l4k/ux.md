# L4K-U — constats UX : campagne corrigée, accueils et cloche, vues téléphone
`expert-ux`, 2026-12-29. Lecture du code seule : les rendus à 320 et 375 px restent à confirmer en L4K-E1 à E3.
**Arrêt D45/D46/D58 : aucun constat ne les touche. Aucun « bloquant ».** Cinq « jalon ».

## Conforme (code lu)
- Régime dit avant l'envoi (`CampaignLiveNotice.tsx:17-41`, en tête de chaque étape ; `CampaignReview.tsx:316-322`) ; « la version
  publiée reste affichée » écrit partout ; refus 409 dits en mots ; aucun montant.
- « À traiter » absent à zéro (`BrandHome.tsx:336`, `CreatorHome.tsx:471`), squelette, erreur + « Réessayer », lignes de 44 px avec mot d'action.
- Cloche : nom avec le compte en lettres (« : rien » à zéro), pastille masquée aux lecteurs d'écran, sans `aria-live`, Échap rend le focus.
- Téléphone : écran « poste de travail » et liens de 44 px, bandes RUCS-4 sur la page et en tête de chaque feuille, « Hors délai » écrit
  avec drapeau, aucune identité, « Rendre la main » et dossier du compte masqués (`decision-layout-classes.ts:34`), gestes de fil absents dits.

## Jalon

### J1. Une modification refusée mène à une impasse
- **Fichiers.** `member/attention-view.ts:23-28` (`revisions_rejected` mène à la liste des campagnes) ; `contracts/src/campaign.ts:623,672`
  (`refusal` servi « while it is `rejected` » seulement).
- **Scénario.** INFLUXX refuse la révision d'une campagne publiée. L'accueil dit « 1 modification refusée, l'ancienne version reste en
  ligne · Voir ». La liste montre la campagne « Publiée », sans motif ni suite ; la ligne dure jusqu'à un nouvel envoi.
- **Correctif.** `feature-spec` : servir le dernier refus de révision (code de motif et suite, jamais le commentaire interne) ; Notice sur
  la fiche et la ligne de liste, « Modification refusée : {motif}. La version publiée reste en ligne. » + « Corriger » ; la ligne d'accueil
  mène à la fiche quand il n'y a qu'une campagne. EN : « Change declined: {reason}. The published version stays live. »

### J2. Les modifications en attente disparaissent après rechargement
- **Fichiers.** `campaign/CampaignRecord.tsx:387-420` (fiche identique avec ou sans révision) ; `CampaignReview.tsx:197-198` et
  `campaign-regime.ts:41-58` (le compte vient de la réponse du PATCH de la visite) ; aucun état de révision dans le contrat.
- **Scénario.** La marque corrige le brief d'une campagne publiée, l'enregistrement part seul, elle ferme l'onglet sans « Envoyer les
  modifications ». Le lendemain la fiche dit « Publiée » : elle croit sa correction en ligne, les créateurs lisent l'ancienne version. La
  revue rouverte affiche le texte générique. Une révision déjà envoyée est aussi muette : le 409 `revision_pending` ne tombe qu'après saisie.
- **Correctif.** `feature-spec` : servir l'état de révision (aucune, non envoyée avec ses champs, en validation depuis une date). Notice
  permanente sur fiche et liste : « {n} modification(s) non envoyée(s). Les créateurs lisent la version publiée. » + « Vérifier et envoyer » ;
  « Modifications en validation depuis le {date}. La version publiée reste affichée. », « Modifier » alors en lecture seule avec sa raison.
  La revue compte depuis cet état. EN : « {n} change(s) not sent yet. Creators read the published version. »

### J3. Refus d'une révélation sur téléphone : l'erreur tombe hors de l'écran
- **Fichiers.** `IntroductionReviewEntryScreen.tsx:185-188` (un refus ferme la feuille) ; `IntroductionPhoneDecision.tsx:78-80` (erreur dans la
  colonne) ; `decision-layout-classes.ts:3-4` (colonne après le dossier) ; le focus revient au bouton de la barre fixe.
- **Scénario.** À 375 px, « Je confirme la révélation », le serveur refuse (entrée déjà décidée). La feuille se ferme, l'erreur s'écrit
  au pied d'un long dossier, la barre fixe reste seule à l'écran : l'agent retouche « Valider et révéler » sans rien lire. Sur Valider et
  Refuser l'erreur reste dans la feuille : seule la révélation est touchée.
- **Correctif.** Garder la feuille ouverte avec l'erreur en tête, comme `validate` ; test : refus 409 de la révélation, erreur visible à 375 x 667.

### J4. Ouvrir prend en charge, et rien ne dit comment lâcher sur téléphone
- **Fichiers.** `IntroductionPhoneList.tsx:126-131` ; `use-claimed-entry.ts:188-206` (aucune libération en quittant) ; `ClaimedEntryFrame.tsx:288`.
- **Scénario.** Parcourir la file pour « voir » est le geste naturel au pouce : trois lignes ouvertes, trois entrées verrouillées 30 min pour
  l'équipe, sans mot sur la page ni geste pour les rendre (SLA d'un jour ouvré).
- **Correctif.** Sous le titre de l'entrée : « Prise en charge jusqu'à {heure}. Elle se libère seule ; pour la rendre avant : au poste de
  travail. » Un « Rendre la main » sur téléphone serait un troisième geste (D58) : décision du fondateur, non prise ici.

### J5. La ligne de la file est lue en partie par un lecteur d'écran
- **Fichier.** `IntroductionPhoneList.tsx:129` : `aria-label` remplace le contenu du lien.
- **Scénario.** « Hors délai : 2 h », origine, alias, campagne et verrou, écrits à l'écran, ne sont jamais annoncés.
- **Correctif.** Retirer `aria-label`, ou ajouter `aria-describedby` vers les trois lignes ; le nom accessible garde le texte visible.

## Avant production
- Compositeur du fil (`AgentThreadScreen.tsx:437`) : la bande d'environnement a défilé et l'envoi n'a pas de feuille ; ajouter RECETTE près d'« Envoyer ».
- `regimeOfKey` (`campaign-regime.ts:27`) n'est lu par aucun composant : étiqueter « Effet immédiat » les 5 champs concernés ; la liste en une phrase est dense.
- `Notice success announce` à chaque enregistrement automatique (`CampaignLiveNotice.tsx:30-37`) : n'annoncer que le changement de régime.
- `live.refused.*` : « Elle a retrouvé sa valeur » ne dit pas laquelle ; écrire la valeur précédente.
- Cloche à 320 px, menu à `lg`, barre à deux boutons à 375 px (« Valider et révéler ») : à constater en E2 et E3.
- Ligne C8 « Campagne modifiée le… » (`ApplicationsScreen.tsx:356`) : la porter au niveau du texte d'état.

## Plus tard
- « À traiter » (cloche) et « À faire » (accueil créateur, EC-L4K-B-2) : un seul titre au Lot 5.
- `phone.queue.loading` défini, inutilisé (`IntroductionPhoneList.tsx:108`). EN `live.refused.*` : « It was reset to its previous value ».
- Relevés du fil toutes les 5 et 15 s sur téléphone : coût en batterie. `KeysLine` : confirmer son masquage sous `bo-small:`.

## À valider par le fondateur
- J4 : le troisième geste sur téléphone relève de D58. Aucune couleur ni token nouveau. `design-taste-frontend` indisponible ici : revue
  faite avec `design-system-influx` seul.
