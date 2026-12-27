# L4H-U — constats UX : avertissement, signalement, blocage, file 10, détections
Grille `expert-ux`, skill `design-system-influx`. Lu : `12` RG43, RG87, §D, §G ; `17:1299-1330` ; `17b` §2.7 ; code de 08,
09, 10. Pas de shell : contrastes calculés sur les tokens ; mesure à 375 px et 1 024-1 440 px à demander à `dev-react-node`.

## D46, D30, RG50 : aucun constat bloquant ne les touche
- **D30 / RG43** : conforme. Texte de RG43 mot pour mot (FR, EN), aucune sanction ni clause de non-contournement, teinte
  d'avertissement (pas de rouge), rien masqué (`segmentsOf` : les segments remis bout à bout redonnent le texte).
- **RG50** : conforme. Aucun composant membre ne lit une détection ; le destinataire voit une bulle ordinaire ; le
  signalant lit « traité » sans la mesure.
- **D46** : conforme. File 10, détections, alertes : ni compte, ni e-mail, ni téléphone, ni auteur d'un message d'agent
  (C(27)). Aucun montant ni taux (D48, D78).

## Bloquant (1)
### B1 — La file « Coordonnées détectées » ne mène ni au message ni au fil : on classe à l'aveugle
- **Fichiers** : `apps/backoffice/src/components/DetectionsQueueScreen.tsx:111-138` (colonnes Type, Position,
  Avertissement, Date, Classement) ; `contact-detections-view.ts:165-183` (`messageId` porté, jamais utilisé) ;
  `messages/fr.ts:6812` (« se lit dans le fil… ; jamais ici », sans route).
- **Scénario** : Léa, commerciale, ouvre la file. Ligne : « numéro de téléphone, caractères 12 à 31 — envoyé malgré
  l'avertissement ». Pour dire « légitime » ou « suspicion » (RG50) elle doit lire le passage ; la ligne n'a ni `MER-…`
  ni lien. Elle cherche le fil à la main, ou clique les trois boutons sans contexte.
- **Correctif** : la lecture des détections d'un message (ou l'alerte AL9) renvoie `conversationId` et
  `introductionReference` (identifiants, jamais le contenu : RG70) ; colonne « Fil » = `MER-…` en lien vers le fil avec
  ancre sur le message (voir J2) ; classement inchangé dans la ligne. Sans l'identifiant, la file n'est qu'un tableau
  de chiffres : à traiter avant la clôture.

## Jalon (6)
### J1 — AL75 et AL36 ne désignent pas leur objet et n'ouvrent rien
- **Fichiers** : `EventAlertsScreen.tsx:242` (« Un blocage (a1b2c3d4) », 8 caractères d'un UUID) ;
  `contact-detections-view.ts:224-238` (lien pour AL9 et AL11 seulement).
- **Scénario** : RG87 alerte le commercial responsable pour qu'il tranche (clôture ou médiation). L'alerte n'affiche
  qu'un identifiant et « Classer l'alerte » : il la classe « traitée » sans avoir ouvert le fil.
- **Correctif** : `EventAlertRow` porte `introductionReference` et `conversationId` pour AL75 ; Objet = « Blocage ·
  MER-… » en lien vers le fil ; supprimer l'identifiant tronqué. AL36 : « Chaîne d'audit · séquence n », sans lien.

### J2 — Un signalement sur un message ouvre le fil, pas le message
- **Fichiers** : `reports-view.ts:154-158` (`threadAddressOf`, toujours `common`, sans ancre) ; `ReportsBlocks.tsx:51-58`.
- **Scénario** : « Un message du fil » ; « Ouvrir le fil » charge tout le fil, l'agent fait défiler pour retrouver le
  message (contenu illicite, SLA 1 jour ouvré).
- **Correctif** : lien `#message-<messageId>` si `messageId` n'est pas nul ; le fil défile jusqu'à lui, l'entoure d'un
  filet et l'intitule « Message signalé » (texte, pas la couleur seule).

### J3 — Aucun écran pour lever (ni poser) un blocage au backoffice
- **Fichiers** : aucun appel à `…/block` ni `…/block/lift` dans `apps/backoffice/src` ; seule la décision
  `blocage_impose` (`ReportsDecision.tsx:116-137`) en pose un.
- **Scénario** : un blocage `influx` n'est pas levable par les parties (`liftAllowed` faux). Après une médiation par
  aparté réussie, le commercial ne peut pas rouvrir l'écriture : fil fermé sans issue visible, alors que l'API le permet.
- **Correctif** : dans l'en-tête du fil agent, « Lever le blocage » (motif typé `lift_reason_code`) et « Bloquer cet
  échange » (motifs `influx`). Sinon l'inscrire explicitement au Lot 5.

### J4 — « Signaler » et « Bloquer » sont derrière « Voir la fiche »
- **Fichiers** : `ThreadScreen.tsx:313-338, 556-566` (`SafetySection` dans la fiche `hidden`) ; `fr/conversations.json:170`.
- **Scénario** : un créateur sur mobile reçoit une demande insistante de passer sur WhatsApp. Rien dans l'en-tête ne
  parle de signalement ; le bouton se nomme « Voir la fiche ». Seul « Signaler » par message se voit.
- **Correctif** : bouton « Fiche et sécurité » / « Profile and safety », ou lien d'en-tête « Un souci ? » qui ouvre la
  fiche à la section « Un souci avec cet échange ? ».

### J5 — `role="alert"` sur tout le panneau d'avertissement lit le brouillon entier
- **Fichier** : `Composer.tsx:152-158` ; le panneau contient le brouillon (jusqu'à 10 000 caractères) ; le focus part en
  plus sur « Modifier » (`:94-103`), ce qui coupe l'annonce.
- **Correctif** : `role="group"` + `aria-labelledby` ; une région `role="status"` sr-only de deux phrases (« Avant
  d'envoyer. Votre message contient un numéro de téléphone. ») ; le brouillon se lit à la demande (groupe déjà focalisable).

### J6 — L'avertissement « lien » omet l'essentiel
- **Fichiers** : `locales/{fr,en}/conversations.json:217-233`, type `url`.
- **Scénario** : une marque colle un lien de brief ; elle lit « ce qui ressemble à un lien… INFLUXX ne peut plus vous
  accompagner ». Rien ne lui dit que les adresses web ne sont **pas cliquables** pour l'autre (RG41). L'avertissement
  perd sa crédibilité pour les vrais numéros.
- **Correctif** : pour `url` seul, dire « Les liens ne sont pas cliquables ici : l'autre personne devra le copier »,
  la règle de RG43 en second. Amende RG43 pour ce type : `product-owner`.

## Avant production (4)
- **P1** `Composer.tsx` / `thread-classes.ts:258` : sur petit téléphone, le panneau (boîte `8rem`, deux boutons de 44 px)
  écrase la liste de messages ; boîte à `5rem` sous lg, à mesurer sur un iPhone SE.
- **P2** Passage surligné : `text-primary` sur `feedback-warning-border` ≈ 4,7:1, AA tout juste ; recalculer si ce token change.
- **P3** `ContactDetections.tsx:54-69` : après un classement la ligne disparaît et le focus tombe sur `body` ; le renvoyer à la ligne suivante et annoncer le reste.
- **P4** `SafetyDialog.tsx` : un signalement de message ne rappelle pas lequel ; ajouter « Message de {auteur}, {heure} ».

## Plus tard (5)
- L1 Aucun filtre ni tri sur la file des détections et les alertes (type, « malgré l'avertissement »).
- L2 Les `lead` de ces trois écrans font 3 à 4 lignes en usage quotidien : à replier.
- L3 `Envoyer quand même` est l'action pleine (17 §4.7) ; poids égal avec `Modifier` à décider par le fondateur.
- L4 Le classement d'une détection est définitif en un clic : prévoir « Annuler » dix secondes.
- L5 L'encart « écriture fermée » ne dit pas « Vous avez bloqué cet échange » à celui qui a posé (RG87).

## Vérifié, conforme
Surlignage = fond + soulignement + libellé caché · conséquence du blocage dite avant la confirmation · encart annoncé,
brouillon gardé · RG81, RG85, motifs fermés · file 10 sur `QueueTemplate` · états vide, chargement, erreur · FR/EN
externalisés · aucune valeur en dur relevée.

## À valider par le fondateur
Aucune couleur nouvelle. Poids des deux actions (L3) ; texte propre au type « lien » (J6, amende RG43).
