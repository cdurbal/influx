# 06b — Écarts, anomalies, données et spécifications

> Constats de l'analyse du 2026-11-24 et du 2026-11-25. **Rien n'est corrigé dans cette mission.**
> Décisions associées : `06a-decisions.md`. Journal des écarts accordés pendant le lot : §7.

## 1. Contradictions transverses

| ID | Constat | Décision |
|---|---|---|
| X1 | Tailles fluides interdites sous KEO, employées par 2b, 5b, 8, 15, 18 | RU-01 |
| X2 | Coche « vérifié » seule, badges sans date (`20` §11.3, `08` RG4, RG10) | RU-02 |
| X3 | Seuils 640 et 1 536 px hors points de rupture | RU-03 |
| X4 | `rgba` et opacités littérales, voiles sur photo | RU-04, RU-09 |
| X5 | Ombre au repos sur l'encadré collant | RU-05 |
| X6 | Onglets segmentés hors conversation (D74) | RU-10 |
| X7 | `surface-active` étendu, texte tertiaire dessus | RU-11 |
| X8 à X11 | Défauts d'accessibilité des maquettes (§3) | RU-12 |
| X12 | Étoile `data-3` réservée aux graphiques | RU-13 |
| X13 | Textes en français seulement | RU-14 |

## 2. Anomalies des maquettes elles-mêmes

| # | Anomalie | Où | Traitement |
|---|---|---|---|
| M1 | Étapes 2 et 4 du profil créateur et 7 autres états absents du sélecteur (atteints par l'ancre) | `proto-profil`, `-profil-marque`, `-entree` | Ajoutés au relevé (`05` §1) |
| M2 | Pied d'assistant à 395,9 et 396,3 px pour 375 px ; compteur de recherche recouvert | 3, 7, 2 | RU-36 |
| M3 | Densité `bo` oubliée (corps 16 px) | `proto-bo-recherche` | RU-15 |
| M4 | `color-action-primary-text` et `color-surface-input` inexistants | 13, 11 | RU-08, `03` §3.4 |
| M5 | Débordement horizontal à 375 px : `proto-marque#soumise` (477 px) | 5b | Page du backoffice : sans objet si RU-24 |
| M6 | Liens et boutons morts (« Voir la page publique », « Inviter une personne », « Ce n'était pas moi ») | 5, 6, 10, 17, 21, 4 | RU-24, RU-39, RU-41 |
| M7 | 6 motifs de refus montrés sur 8 servis ; entrées d'administrateur montrées à un commercial ; retards en orange (le code et `17b` §6.3 : rouge) | 4, 5 | RU-39 ; fiches E04, E05 |
| M8 | Écrans hors sujet dans un état (« version soumise » dans la coque créateur) | 5b | RU-24 |
| M9 | « Vues en onglets gris » validées (07) puis retirées le 2026-11-24 : règles CSS restées | 16 | E16-Q12 |

## 3. Accessibilité des maquettes (axe 4.13, 138 états, 375 et 1 440)

| Règle | Gravité | Occurrences | Où | Correction (sans effet visuel sauf mention) |
|---|---|---|---|---|
| `region` | modérée | 35 | `m-state`, pied, `mbar`, `selbar`, `bo-band` | Repères nommés |
| `scrollable-region-focusable` | sérieuse | 21 | Carrousels, galerie, tableaux | `tabindex="0"`, nom |
| `dlitem`, `definition-list` | sérieuse | 19 et 2 | `.ess` (8, 18) | `dl` valide |
| `target-size` | sérieuse | 8 | Liens de 18,6 px (13), « Vider » et tri | 24 px (effet visuel minime) |
| `color-contrast` | sérieuse | 6 | Opacités (15, 13), compteur d'onglet (21) | RU-09, RU-11 |
| `aria-prohibited-attr` | sérieuse | 6 | Marque ▮, « non lue » | Texte hors écran |
| `heading-order` | modérée | 1 | 14 propriété | Niveau `h3` sous `h2` |
| `page-has-heading-one` | modérée | 1 | 19 décidé (Lot 4) | Hors lot |

## 4. Spécifications à amender avant le code (règle d'or)

| Document | Objet | Décision |
|---|---|---|
| `20` §11.3, §11.5, §11.8 | Tokens, tailles, ombre, mouvements, composants, onglets, étoile | RU-01 à RU-13, RU-17 |
| `04-DIRECTION-ARTISTIQUE` §9, `03-PROPOSITIONS` §C | Exceptions « Filtres » et galerie ; assistant au lieu de collecte progressive | validées (07) |
| `17` §2.2, §2.5, §3.1, §4.1 à §4.4, §4.9, §5.1 à §5.3, §5.6, §6.2 à §6.7, §7.1 | Accueils, entrée, profils, campagne, recherche, compte | RU-26 à RU-38 |
| `17b` §1.2 à §1.7, §2.5, §2.6, §3.3, §3.5 à §3.15, §4.9, §4.11 | Rail, files, décision, fiches, administration | RU-19, RU-20, RU-28, RU-39 à RU-41 |
| `05` RG6, RG59, RG97, RG101 ; `15` RG41, RG60 | Mention, inscrits, rejeu, ordre de la fiche | RU-30, RU-28, RU-41 |
| `06` RG15, RG17, RG73 à RG75 | Site web, page publique | RU-23, RU-24 |
| `07` RG21, RG104, RG112 | Étiquettes de couche, aperçu | RU-30, RU-43 |
| `08` RG4, RG10, RG66 | Badge daté, file hors délai | RU-02, RU-28 |
| `09` CA2-bis, RG4, RG55, RG66 | Brouillon (D86), étapes, public ou interne | D86, RU-31 |
| `10` RG47, RG50, RG61.1 à RG61.6 ; `11` RG15, RG27, RG33 | Carte, visuels, sélection jointe, fil | RU-34, RU-22, RU-35 |
| `18` | Familles `E..-T..`, N1 à N3, AN-1 à AN-4 | `05` |
| `17b` §1.7, §2.5, §3.3, §4.9, §6 ; `02a` C30, C32 ; `02b` C58, C59, C62, C67 ; `02c` ; `20` §11.8 (compteurs). **Amendés par `RUC-00`**, 2026-11-28 | Coquille, cadre de décision, vue identifiée, petite fenêtre, jetons | D91, D88, D87 |
| `06` RG15, RG17, RG73, RG74 ; `09` RG98 ; `15` RG42, RG50 ; `02` §9.4 ; `03` §3.7, P7 ; `04` §4.3, §5.5, §11 ; D40. **Amendés par `RUD-00`**, 2026-11-30 | Lectures additives, site web interne, page de marque, sélection jointe, visuels au geste | D93, D87 |
| `17` §0, §2.3 à §2.5, §3.1, §3.4, §3.5, §4.1, §5.1, §6.0 à §6.4 ; `05` RG2, RG67, RG115 ; `20` §11.5, §11.8 ; `18` §12.8. **Amendés par `RUE-00`**, 2026-12-02 | Accueils au statut servi, entrée, E11.7, compte, composants C43, C50, C65, familles RUE-T1 à T4 | D94, D87 |
| `17` §4.2, §5.3, §5.6, §6.0 ; `08` §J ; `18` §12.8. **Amendés par `RUI-00`**, 2026-12-04 | « Mes vérifications », demande au geste, page de marque, « Marque vérifiée » au gabarit E14, familles RUI-T1 à T5 | D95, D87 |
| `17` §4.2, §5.2, §5.3 ; `07` RG2, RG4, RG21, RG43, RG89 à RG91, RG112 ; `06` RG2, RG5, RG9, RG15, RG27, RG57, RG61, RG62, RG84, RG85 ; `18` §12.8. **Amendés par `RUF-00`**, 2026-12-05 | Profils en assistants, écran par état, action en fin d'assistant, jauge retirée des profils, étiquettes par étape, familles RUF-T1 à T6 | D96, D87 |
| `17` §4.3, §4.9, §5.5, §5.6 ; `09` RG4, RG6, RG16, RG80, RG110, CA2-bis ; `11` RG15, RG16 ; `02` §21.5 ; `20` §11.8 ; `18` §12.8. **Amendés par `RUG-00`**, 2026-12-07 | Campagne en assistant, envoi sur « Vérifier » seul, explication D86, colonne à trois niveaux, liste, fiche, fil, carte RG15, familles RUG-T1 à T7 | D98, D86, D87 |

## 5. Données affichées et non servies

| Écran | Donnée | Aujourd'hui | Suite |
|---|---|---|---|
| E01 | Sélections, nombre, campagne | partiel : `campaignId` sans titre (`shortlists.ts:74`) | titre joint côté front avec la liste des campagnes |
| E01 | Délai d'examen « 8 heures ouvrées » | non (file interne) | voir E01-Q2 |
| E02 | « Nouveau profil » | en partie : `vigilance = recent_profile`, une seule note par carte | E02-Q6 |
| E02 | Nombre de pages | non, jamais (RG59) | E02-Q1 |
| E02b | Audience par réseau | non : audience du seul réseau principal | retirée (D93) : réseau principal seul |
| E02b | Ancienneté sur INFLUXX | non | E02b-Q5 |
| E04b | Prénom et initiale de l'agent | non : `me` = `email`, `role` (`backoffice-auth.ts:266-277`) | `RUD-01` : prénom ; initiale retirée (D93) |
| E04b | Noms des comptes d'une alerte AL21 | non : `accountId` seul (`backoffice-actions.ts:673`) | `RUD-01` : `brandName` (nom commercial) |
| E04b | Regroupement par code | non : une alerte par compte | calcul d'affichage, aucune règle métier |
| E05 | Nom de l'entrée suivante | non : `next.entryId` seul (`:541`) | `RUD-03` : `label` |
| E05 | Historique complet | non : dépôt, prise actuelle, dernière levée, décision seulement | retiré en partie (D93) : prises antérieures |
| E05 | Réseaux et formats liés | non : deux listes sans lien (`lists.networks`, `lists.formats`) | aucune lecture (D93) : deux propriétés |
| E05 | Libellés des codes (secteurs, thèmes, rythmes) | non : `humanCode` (`queue-review-facts.ts:60`) | Q10 |
| E05 | Page publique, version soumise | aucune route | `RUD-07` : `creatorPreview`, lecture seule |
| E05b | Accroche | non, champ inexistant | E05b-Q4 |
| E05b | Ancienneté | non | E05b-Q4 |
| E05b | Campagnes ouvertes de la marque | non ; `GET /v1/open-campaigns` n'a ni filtre ni identifiant de marque | `RUD-07` : porte `0337`, 10 au plus |
| E06 | Entrées « À traiter » | Non ; seule la file des visuels accepte `account` (`creator-queues.ts:200`) | `RUD-02` : `accounts/:id/entries` |
| E06 | Campagnes d'un compte | Non ; aucune route de liste (`campaign-record-routes.ts`) | `RUD-02` : `accounts/:id/campaigns/search` |
| E06 | Nom public, logo, secteur de la marque | Non (`companyName` seul, `accounts/repository.ts:225`) | nom déjà servi ; secteur `RUD-02` ; logo `RUD-05` |
| E06 | Auteur d'un badge | Non, `grantedAt` seul (`accountBadgeRowSchema`) | `RUD-02` : `grantedBy` |
| E06b | Nom légal, alias, thématique, pseudos, parts d'audience du créateur | Non ; contrat explicite « No handle » | `RUD-03`, journal RG40 (F0 4-i) |
| E06b | État, complétude, champs modifiés, décisions du profil créateur | Non (`accountCreatorSchema`) | `RUD-03` |
| E06b | Vignettes du portfolio | Non, comptes seuls (L2G) | `RUD-03` : au geste (RU-42, S-1) |
| E06b | Invitant et date d'invitation | Non, booléen `viaInvitation` | `RUD-03` |
| E06b | Auteur d'un badge | Non, `grantedAt` seul | `RUD-02` |
| E09 | Date de modification, « hier » | non : `createdAt` seul | `RUD-06` : dernier ajout, jamais « modifiée » |
| E09 | Vignettes de la liste | non : lire chaque liste, puis les images | `RUD-06` : 3 au plus |
| E09 | Sélection jointe à la demande | non : `selectionRequestBodySchema` n'a pas `shortlistId` ; `0325` et `0330` l'excluent (`0330:55`) | `RUD-08` (F0 2a) |
| E09 | Sélection jointe côté agent | non : `selections-equipe` ne la montre pas | `RUD-08` : `joinedSelection` |
| E13 | Visuels, titre, thématiques, pays du profil | Non (`identifiedCreatorRowSchema`) | `RUD-04` ; pays déjà servis |
| E13 | Liste des campagnes liables, avec marque | Non | `RUD-04` |
| E13 | Pays d'audience multiples | Non, F6 = un pays | décision |
| E13 | Ville en texte libre | Non, G9 = pays et régions | décision |
| E13 | Dernière publication | Non | retirer de l'exemple |
| E16 | Total des inscrits, rang de page | non : `nextCursor` seul (`backoffice-accounts.ts:299-306`) | retiré (D93) : « Page n » |
| E16 | Nom ou alias, adresse masquée | non, exclus par contrat : « NO address and NO name » (`backoffice-accounts.ts:6-7, 176`) | `RUD-01` : nom public, aucune adresse (F0 4-ii, S-2) |
| E17 | Référence `CMP-2026-…` | Non (`campaignRecordResponseSchema`, `campaign-review.ts:422`) | retirée (D93) |
| E17 | Langue de la campagne | Non ; langue du compte (`brand.preferredLanguage`) | retirée (D93) |
| E17 | Logo de la marque | Non | `RUD-05` |
| E17 | Échéance, verrou de l'entrée | Non, `entries` sans SLA ni détenteur | `RUD-05` |
| E17 | Soumissions passées | Non affichées, `createdAt` de l'entrée présent | calculable |
| E17 | Vue créateur de la campagne | Non au backoffice | `RUD-07` : `creatorView` |
| E21 | Liste (compte, destination, cause) | Partiel, `POST /v1/bo/accounts/search` `syncState=failed`, une ligne par compte, sans nom (`accountRowSchema`) | `RUD-08` : `sync-failures/search` |
| E21 | Filtre par cause, plus ancien, total des cas normaux | Non | `RUD-08` : cas normaux à part |
| E21 | Alias « Profil 7K3MQA » dans l'objet | Non, niveau et réseau seuls (`dualControlTargetSchema`, jamais un identifiant) | retiré (D93) |
| E21b | Adresse masquée | Non, adresse entière (`memberInvitationsResponseSchema`) | aucune lecture (D93) ; RU-30 |
| E21b | Dernière connexion d'un compte interne | Non (une session n'est lisible que de son titulaire) | retirée (D93, EC-RUD-A-2) |
| E21b | Désactivation, transfert | Aucune route | Lot 5 (F0 3, D93) |

Détail et autres écarts (compteurs par file, manques d'une campagne, constaté face au déclaré, audience par
réseau) : §8 de chaque fiche. Écritures ou migrations : sélection jointe et désactivation (RU-22). Retrait de
champ : site web (RU-23).

## 6. Anomalies de l'existant relevées au passage (non corrigées)

| # | Constat | Référence |
|---|---|---|
| A1 | Sélection jointe à une demande (RG61.1 à RG61.6) décidée pour L3G, absente du contrat et de la file 9 | `0330` l. 55, E09-Q1 |
| A2 | `GET /v1/bo/queues/counters` ne couvre pas les 9 files ; l'accueil compose plusieurs chemins | E04-Q01 |
| A3 | « Session expirée » (`17` §6.7) et destination mémorisée non réalisées | `MemberShell.tsx:130`, E11b §10 |
| A4 | Texte de 404 membre différent de `17` §6.7 | E11b §10 |
| A5 | Site web de la marque servi au créateur malgré la décision du 2026-11-24 | `campaign-creator-view.ts:101` |
| A6 | Brouillon de campagne masqué avant publication (D86, tranchée, non réalisée) | E12, E01 |
| A7 | Libellés et structures du compte, de la recherche BO et des fiches lus par des specs e2e : sélecteurs à migrer dans le même commit | §7 des fiches |

## 7. Journal des écarts accordés

Un écart à une maquette n'existe qu'inscrit ici, avec l'accord du fondateur.

| Date | Écran, élément | Écart | Motif | Accord |
|---|---|---|---|---|
| 2026-11-25 | 7 (étape 4), 18 : encadré interne | Valeur du produit dans l'encadré interne ; nature et nombre de créateurs hors de l'encadré | D78, `09` RG30, RG55, RG66, RG98 | Fondateur, D87 (RU-31) |
| 2026-11-25 | 10 (étape 3) : fonction | Liste fermée, publique, hors de l'encadré | `06` RG35, RG36 | Fondateur, D87 (RU-31) |
| 2026-11-25 | 18 : commercial ; 5b : phrase | « Votre commercial INFLUXX » sans nom ; phrase corrigée | D45, D47 | Fondateur, D87 (RU-37) |
| 2026-11-25 | 19 : fenêtre rétrécie | Page déjà montée avec verrou ou saisie gardée, masquée | Perte de saisie | Fondateur, D87 (RU-20) |
| 2026-11-25 | 3, 11, 14, 16, 20, 21 : textes réglementaires | Textes en vigueur gardés mot pour mot et visibles | RU-30, jusqu'à avis écrit | Fondateur, D87 (principe) |
| 2026-11-25 | 2, 2b, 3, 4, 5, 6, 9, 13, 16, 17, 21 : contenus ajoutés | Contenus obligatoires ou opérationnels absents des maquettes, ajoutés | RU-26, place validée sur capture | Fondateur, D87 (principe) |
| 2026-11-25 | 5, 6, 10, 17 : « Voir la page publique » | Aperçu interne au backoffice, pas d'onglet vers `apps/web` | `17b` §2.5, RU-24 | Fondateur, D87 (principe) |
| 2026-11-25 | 8 : ligne de filtres du fil | Non rendue dans ce lot | API, EC-L3D-2, Lot 6bis | Fondateur, D87 (RU-35) |
| 2026-11-25 | 2b, 5b, 8, 15, 18 : tailles de titre et de chiffre | Trois paliers fixes, 3,6 px d'écart au plus | `20` §11.5, TK7.3 | Fondateur, D87 (RU-01) |
| 2026-11-25 | 15, 21 : éléments inertes | État désactivé de la charte, sans opacité | Contraste AA | Fondateur, D87 (RU-09) |
| 2026-11-25 | 13 : liens ; divers : repères, listes, noms | Liens de 24 px ; corrections sans effet visuel | axe | Fondateur, D87 (RU-12) |
| 2026-11-25 | 13 : densité ; 6 : badge de rôle | Densité `bo` ; graisse du badge | Divergence entre maquettes | Fondateur, D87 (RU-15) |
| 2026-11-25 | BO, 768 à 1 023 px | Bande horizontale gardée | `02` §21.5, `17b` §1.7 | Fondateur, D87 (RU-19) |
| 2026-11-25 | 5b, 8 : « Ce qui vous concerne » | Section absente tant que non servie | D11, donnée non servie | Fondateur, D87 (RU-25) |
| 2026-11-25 | 1, 7 : délais | Lus dans la configuration, sinon sans chiffre | `EC-L3B-10-2` | Fondateur, D87 (RU-29) |
| 2026-11-25 | 3, 7, 10 : segments et mémoire d'étape | Navigation libre, étape dans l'adresse | `17` §4.3 | Fondateur, D87 (RU-32) |
| 2026-11-25 | 3 : « Complet », champs indispensables, tranches | Selon `missingRequired` ; compte principal seul | `07` RG4, RG22, RG56 | Fondateur, D87 (RU-33) |
| 2026-11-25 | 2, 2b, 9 : tranches, pastille, ancienneté | Tranches servies ; pastille et ancienneté retirées | Anonymat, `17` §7.1 | Fondateur, D87 (RU-34) |
| 2026-11-25 | 2, 3, 7 : pied et barre à 375 px | « Précédent » réduit à son chevron nommé ; lien raccourci | Débordement de la maquette | Fondateur, D87 (RU-36) |
| 2026-11-25 | 10, 11, 20 : règles du compte et de l'entrée | Selon `06a` RU-38 et les fiches | `05`, `17`, D72 | Fondateur, D87 (RU-38) |
| 2026-11-25 | 4, 5, 6, 17 : règles des gestes d'agent | Motif obligatoire, états figés, brief entier | `15`, `17b`, API | Fondateur, D87 (RU-39) |
| 2026-11-25 | 21 : rejeu, confirmation, invitations internes | Motif, aperçu, mot de passe et code ; formulaire interne ajouté | RG101, B-5, D84 | Fondateur, D87 (RU-41) |
| 2026-11-25 | 6 : vignettes du portfolio | Au geste seulement | D82, L2G | Fondateur, D87 (RU-42) |
| 2026-11-25 | 15 : aperçu | Décor annoncé, aucune donnée reconstituée | `07` RG104 | Fondateur, D87 (RU-43) |
| 2026-11-25 | C17 (notices) | Trois tons seulement : « alerte » rendu en warning, « neutre » en info (EC-RUA-06-1) | Pas de ton d'erreur ni de couleur nouvelle (D6) | Fondateur, D88 (RU-27, F1) |
| 2026-11-25 | U46 : notice sous un badge d'état durable | Notice posée sous le badge, malgré « jamais pour un état durable » (EC-RUA-06-2, F2) | Fiches de domaine, `06a` RU-27 | Fondateur, D88 (RU-27, F1) |
| 2026-11-25 | C08 : filtre actif | « Réinitialiser » et non « Effacer » (EC-RUA-06-3, F8) | Fiche et `17b` §4.2 | Fondateur, D88 (RU-27, F1) |
| 2026-11-25 | Backoffice à 375 px : F7, F8 | Aucun rendu à cette largeur (EC-RUA-06-4) | Sous 768 px aucune page montée (RU-20) | Fondateur, D88 (RU-27, F1) |
| 2026-11-25 | 2b, 15 : avatar | Disque `surface-active` uni, initiales `text-primary` ; ni dégradé `data-1` ni pastille chiffrée | `20` §11.3 (`data-*` : graphiques seuls), `17` §7.1 | `expert-ux`, D88 (RU-07, RUA-A) ; confirmation du fondateur à la validation de l'écran (`05` §8) |
| 2026-11-25 | 2, 13 : points de carrousel inactifs | `text-secondary`, l'actif en `text-primary` et plus large (opacité de la maquette retirée) | Contraste AA, `20` §11.8 (désactivé sans opacité) | Fondateur, D87 (RU-09) ; détail `expert-ux`, D88 |
| 2026-11-25 | 13 : photo d'une carte bloquée | Rendue entière, non assombrie ; l'état est dit par `.blk` et la case ronde (contour `text-disabled`) | Contraste AA, `20` §11.8 (désactivé sans opacité) | Fondateur, D87 (RU-09) ; détail `expert-ux`, D88 |
| 2026-11-25 | Écrans membres actuels : composants partagés qui évoluent (RUB) | Seuls effets listés par `archives/jalons/rub/modele-archi.md` §1 : mesures ramenées à `02a`, messages de champ en C19 (`Field`), coquille et cadres (E01.0, pages étroites alignées à gauche, 672 → 768 px dès 1 280) ; acceptés en F1 le 2026-11-27 (« 3 acceptés ») | EC-RUB-4, `08` §1.4 | Fondateur, D89 (F0 Q4 « oui a toutes les questions ») |
| 2026-11-25 | 21 : ligne de secours (avertissement à 50 %) | Fond `feedback-warning-bg` opaque ; l'icône et le mot portent l'état (EC-RUA-A-1) | Aucun fond translucide (D72, K3), contraste AA | `expert-ux`, D88 (RUA-A) ; confirmation du fondateur à la validation de l'écran (`05` §8) |
| 2026-11-27 | E01.0-S05, 375 et 768 px : langue de l'en-tête | Lien et non bouton (RUB-11-D1) | L'adresse change (`17` §3.1) ; même pilule | Fondateur, F1 de RUB, 2026-11-27 (« 2 accordés »), D89 |
| 2026-11-27 | E01.0-S03 : lien INFLUXX | Rayon de 12 px, absent de la maquette, vu au seul focus (RUB-11-D2) | Forme de l'anneau de focus | Fondateur, F1 de RUB, 2026-11-27 (« 2 accordés »), D89 |
| 2026-11-27 | E01.0-S11, S12, S14 à S16, 1 280 et 1 440 px : état et pied de la colonne | `aside` « Votre compte » à la place du `contentinfo` ; paragraphes à la place de `b` et `span` ; langue en lien (RUB-11-D3) | `17` §2.3, axe `region` (§3, RU-12) ; même aspect | Fondateur, F1 de RUB, 2026-11-27 (« 2 accordés »), D89 |
| 2026-11-27 | E01.0-S13, 1 280 et 1 440 px, états neufs : « Compléter mon profil » | `relative` et rayon de 12 px ; cible de 44 px en pseudo-élément (RUB-11-D4) | `20` §11.8 ; même boîte, même aspect | Fondateur, F1 de RUB, 2026-11-27 (« 2 accordés »), D89 |
| 2026-11-28 | RUC : 38 jumeaux du catalogue partagé (EC-RUC-1) | Répartition par commit : 01 ×19, 02 ×10, 03 ×2, 06 ×4, 07 ×3 ; C04 et C20 sans jumeau | Fermeture des imports (`modele-archi` §1) | `architecte`, RUC-A |
| 2026-11-28 | RUC : forme des jumeaux (EC-RUC-2) | `.tsx` identique, `*-classes.ts` propre au backoffice ; sélecteurs de motif redessinés, non fusionnés (RUJ, RUK) | G3f, G8 ; brouillons et vues différents (`modele-archi` §0.6, §2) | `architecte`, RUC-A |
| 2026-11-28 | BO : retards (EC-RUC-3) | Rouge, et non l'orange des maquettes ; jeton créé par `RUC-04` | D72, `17b` §6.3 | Fondateur, F0 Q2 (D91) |
| 2026-11-28 | BO, 768 à 1 023 px (EC-RUC-4) | Non dessiné : liste horizontale gardée, restylée | RU-19 | Fondateur, D87 (RU-19) |
| 2026-11-28 | BO : écrans non migrés (EC-RUC-5) | Seuls effets : liste fermée E0 à E8, M1, M2 de `archives/jalons/ruc/modele-archi.md` §5, corrigée par `modele-ux.md` §8 ; tout autre effet arrête le jalon | `08` §1.4 | Fondateur, liste validée par « /jalon-run ruc valider 00 » (F0 Q4, D91) |
| 2026-11-28 | C32 sans page voisine (EC-RUC-6, RUBT-10) | Ligne seule si `total` est donné ; rendu membre inchangé | Le pied du backoffice dit son volume | Fondateur, liste validée par « /jalon-run ruc valider 00 » (F0 Q4, D91) |
| 2026-11-28 | C30 : pastille « Filtres » | Sans chevron, alors que toute pastille à menu en porte un au repos | L'entonnoir est son signe (`modele-ux` §1.2) | Fondateur, liste validée par « /jalon-run ruc valider 00 » (F0 Q4, D91) |
| 2026-11-28 | 4 (coquille) : tableau de bord | « Files » replié, contre la maquette dépliée ; trois surtitres ; aucun écran déplacé d'« Administration » | D74 | Fondateur, liste validée par « /jalon-run ruc valider 00 » (F0 Q4, D91) |
| 2026-11-28 | 5 : cadre de décision pendant RUC | « Rendre la main », « Lever le verrou » et la ligne de faits dans l'en-tête ; colonne avant le dossier sous 1 024 px, sans « Aller à la décision » | La colonne ne porte pas encore les issues | Fondateur, liste validée par « /jalon-run ruc valider 00 » (F0 Q4, D91) |
| 2026-11-28 | 13 : vue identifiée | Zone sans fond ; ⬥ et non l'œil ; groupe interne du dialogue dans C62 `block` | `17b` §6.2 ; un glyphe, un sens | Fondateur, liste validée par « /jalon-run ruc valider 00 » (F0 Q4, D91) |
| 2026-11-28 | 19 : fenêtre trop petite | `--measure-text` et non 30 rem ; seconde phrase quand la page est gardée | Aucune valeur neuve ; la phrase dit vrai (RU-20) | Fondateur, liste validée par « /jalon-run ruc valider 00 » (F0 Q4, D91) |
| 2026-11-28 | 4 : compteurs du rail | Absents tant qu'aucune lecture transverse n'est servie (RUD-01) | Rien n'est inventé (`modele-archi` §7) | `architecte`, RUC-A |
| 2026-11-29 | RUC-02 : formulaires du backoffice | Le champ refusé prend le focus ; chaque radio d'un sélecteur de motif garde sa note, masquée si vide, non grasse | Jumeaux C19 et C21 ; choisir ne remonte jamais la radio | Fondateur, 2026-11-29, « effets de 02 acceptés » |
| 2026-11-29 | RUC-03 : files (période, focus) | Deux textes hors liste du champ de période (modèle « jj/mm/aaaa » et phrase de refus) et effet sur le focus | C47 : un jour se saisit en texte | Fondateur, 2026-11-29, « effets de 03 acceptés » |
| 2026-11-29 | RUC-04 : coquille | Effets et renvois de la ligne : compteurs non servis ; E04.1-CA04 renvoyé à RUD (la bande garde l'adresse e-mail), CA10 (`?`) et CA12 à RUJ ; trois jetons alias | Aucun prénom ni compteur servi ; écrans à RUJ | Fondateur, 2026-11-29, « effets et renvois de 04 acceptés » |
| 2026-11-29 | RUC-07 : vue identifiée (E13) | Une paire bloquée garde les raisons et valeurs d'aujourd'hui (E13-CA10 à RUK) ; second `<nav>` ancien laissé à la revue (soldé par `fix-6`) | RU-26 | Fondateur, 2026-11-29, « effets et renvois de 07 acceptés » |
| 2026-11-29 | RUC-08 : fenêtre trop petite (C67) | Sur une page gardée, C67 est une modale, les touches sont arrêtées, et la page gardée est liée à son adresse | Un `<dialog>` natif rendait la déconnexion inerte ; le raccourci `l` masqué levait le verrou | Fondateur, 2026-11-29, « effets de 08 acceptés » |
| 2026-11-29 | BO dès 1 024 px : défilement (D92, E-a, E-b) | La molette sur le rail ou la bande ne fait plus défiler la page ; à l'arrivée sans focus, les touches de défilement n'agissent qu'après un clic ou un Tab dans la zone | La zone de travail défile sous la bande, pas la fenêtre | Fondateur, 2026-11-29, « /jalon-run ruc A2 oui, E-a et E-b acceptés » |
| 2026-11-29 | E13 : pied des résultats identifiés (`fix-6`) | C32 : position au centre, boutons aux bords ; aucun pied sans page voisine | Un seul `<nav>` | Fondateur, 2026-11-29, « pagination P », puis « effets de fix-6 acceptés » |
| 2026-11-29 | RUC, validation F1 sur `staging` | Coquille, cadre de décision, fenêtre trop petite : écarts de ce journal accordés, effets sur les écrans non migrés acceptés | `05` §8 | Fondateur, 2026-11-29, « /jalon-run ruc F1 oui, écarts accordés, effets acceptés » |
| 2026-11-30 | 4, 16 : identité de l'agent, responsable | « Prénom · rôle », sans initiale du nom (EC-RUD-1) | Aucune colonne de nom (E04-Q07) | `architecte`, RUD-A (fiche RUD : donnée refusée retirée de l'écran, D93) |
| 2026-11-30 | 16 : pied de la liste des inscrits | « Page n », sans total ni « 1 sur n » (EC-RUD-2) | RG34, `03` C(17) (E16-Q10) | `architecte`, RUD-A (fiche RUD : donnée refusée retirée de l'écran, D93) |
| 2026-11-30 | 16 : nom ou alias des inscrits | Nom public seul, aucune adresse ; nul sur une recherche par adresse ou fragment (EC-RUD-3) | A10, `15` RG50 (E16-Q06) | Fondateur, F0 4-ii (D93) ; `expert-cybersecurite`, S-2 |
| 2026-11-30 | 5 : historique de l'entrée | Dépôt, prise vivante, dernière levée, décision ; prises antérieures retirées (EC-RUD-4) | `read_subject_history` refuse `queue_entry` (E05-Q08) | `architecte`, RUD-A (fiche RUD : donnée refusée retirée de l'écran, D93) |
| 2026-11-30 | 5 : réseaux et formats | Deux propriétés, « Instagram : publication » retiré (EC-RUD-5) | Deux listes sans lien (E05-Q10) | `architecte`, RUD-A (fiche RUD : donnée refusée retirée de l'écran, D93) |
| 2026-11-30 | 6, 17 : langue de campagne | Retirée ; la fiche porte la langue du compte (EC-RUD-6) | Aucune colonne (E06-Q02, E17-Q02) | `architecte`, RUD-A (fiche RUD : donnée refusée retirée de l'écran, D93) |
| 2026-11-30 | 6 : consultations | Regroupées par jour sur la page servie, sans total (EC-RUD-7) | Registre lu par page, `audit_events` à l'admin (E06-Q03) | `architecte`, RUD-A (fiche RUD : donnée refusée retirée de l'écran, D93) |
| 2026-11-30 | 17, 18 : référence `CMP-…` | Retirée ; date de création et référence interne restent (EC-RUD-8) | Ni colonne ni règle (E17-Q02, E18-Q1) | `architecte`, RUD-A (fiche RUD : donnée refusée retirée de l'écran, D93) |
| 2026-11-30 | 2b : audience par réseau (S26) | Audience du réseau principal seule, réseau nommé (EC-RUD-9) | Couche A, P5 (E02b-Q2) | `architecte`, RUD-A (fiche RUD : donnée refusée retirée de l'écran, D93) |
| 2026-11-30 | 14, 15 : « Déclaré par vous » | Aucune valeur constatée côté créateur ; chiffres de la ligne et leur source (EC-RUD-10) | Droits `0221`, P5 (E14-Q4, E15-Q3) | `architecte`, RUD-A (fiche RUD : donnée refusée retirée de l'écran, D93) |
| 2026-11-30 | 9 : date d'une sélection | « Dernier ajout », jamais « modifiée » ; vignettes des seuls créateurs visibles (EC-RUD-11) | Aucune date de modification ; S-5 (E09-Q2) | `architecte`, RUD-A (fiche RUD : donnée refusée retirée de l'écran, D93) |
| 2026-11-30 | 21 : objet d'une action à valider | Sans alias : action, badge, réseau, rôle, pays (EC-RUD-12) | PD1, J8S-2 (E21-Q05) | `architecte`, RUD-A (fiche RUD : donnée refusée retirée de l'écran, D93) |
| 2026-11-30 | 21b : dernière connexion d'un interne | Retirée (EC-RUD-13) | `last_seen_at` jamais écrite (EC-RUD-A-2) | `architecte`, RUD-A (fiche RUD : donnée refusée retirée de l'écran, D93) |
| 2026-11-30 | 21.5 : désactivation, transfert d'un compte interne | Geste absent jusqu'au Lot 5 (EC-RUD-14) | Aucune route (E21-Q17, RU-22) | Fondateur, F0 3 (D93) |
| 2026-12-02 | E01.1-S30, E01.2-S22 : badge « vérifié » des accueils (E01-Q20) | Badge daté dans les deux accueils, phrase entière `brandProfile.badge.label` ou `.toRefresh`, aucun libellé court | `08` RG4, RG10 ; D34 (juriste) | `product-owner`, RUE-P (D94) ; accord du fondateur : F1 de RUE, 2026-12-03 (« je valide la recette ») |
| 2026-12-02 | E11.5 (variante marque) : champs (E11-Q15) | Ni statut ni 18 ans, affichés ou envoyés ; corps limité à `advertiserSignupBodySchema` | `05` RG11, RG22 ; RUE-T2 | `product-owner`, RUE-P (D94) ; relu par `expert-cybersecurite`, RUE-S ; accord du fondateur : F1 de RUE, 2026-12-03 (« je valide la recette ») |
| 2026-12-02 | E11.5 : « Changer » à l'étape 3 (E11-Q18) | Gardé dans la méta : porte choisie après le code, adresse vérifiée gardée, aucun nouveau code ; décoche et efface comme le code actuel | `05` RG3, RG4, RG51 ; D66 | Fondateur, D87 (RU-38) ; détail `product-owner`, RUE-P, `expert-cybersecurite`, RUE-S (D94) |
| 2026-12-03 | RUE-02 · E11.1 à E11.6 : langue de l'en-tête | Langue en lien et non en bouton ; (RUE-02-D1) | E11.1-CA05, E01-Q8 ; l'adresse change (`17` §3.1) | Fondateur, F1 de RUE, 2026-12-03 (« je valide la recette ») |
| 2026-12-03 | RUE-02 · E11.1 : portes | Une porte est une carte-bouton, non un lien ; (RUE-02-D2) | E11-Q14, `rue/modele-archi.md` §1 : choisir une porte change l'étape, non la page | Fondateur, F1 de RUE, 2026-12-03 (« je valide la recette ») |
| 2026-12-03 | RUE-02 · E11.2, E11.3 : mention de l'adresse | Mention RG6 visible (titre, texte, lien de la politique), jamais repliée ; écran plus haut de ce qu'elle déplie ; (RUE-02-D3), (RUE-02-D3b), (RUE-02-D3c) | E11-Q1, RU-30 (D87), `05` RG6 | Fondateur, F1 de RUE, 2026-12-03 (« je valide la recette ») |
| 2026-12-03 | RUE-02 · E11.2 : « Changer » | Bouton (C11 sans adresse) et non lien ; cible de 44 px en pseudo-élément, rayon pour l'anneau de focus ; (RUE-02-D4) | E11-Q18, `rue/modele-archi.md` §1 ; `20` §11.8 | Fondateur, F1 de RUE, 2026-12-03 (« je valide la recette ») |
| 2026-12-03 | RUE-02 · E11.2 (adresse refusée) | Refus de l'adresse en C19 dans un `role=alert`, texte existant `emailErrors.format` ; champ gardé au focus avec son anneau, filet d'erreur de la largeur du contour ; (RUE-02-D6), (RUE-02-D7) | E11-Q7, E11-Q8 (RUE-B) ; C18 (RUB) | Fondateur, F1 de RUE, 2026-12-03 (« je valide la recette ») |
| 2026-12-03 | RUE-02 · E11.2, E11.4 à E11.7 : ligne de méta, lueur du bouton | Méta en pile sous 640 px, sans « · » ; lueur du bouton primaire écrite par Tailwind (même ombre, autre chaîne calculée) ; (RUE-02-D5), (RUE-02-D8) | E11-Q25 (`rue/modele-ux.md`) ; C10 (RUB) | Fondateur, F1 de RUE, 2026-12-03 (« je valide la recette ») |
| 2026-12-03 | RUE-02 · E11.3 : connexion | Aucune ligne de méta (paragraphe vide de la maquette retiré) ; carte de l'application autour de l'en-tête et du formulaire ; (RUE-02-D9), (RUE-02-D9b), (RUE-02-D9c), (RUE-02-D10), (RUE-02-D10b), (RUE-02-D10c) | E11-Q11 (RUB-B), E11.3 | Fondateur, F1 de RUE, 2026-12-03 (« je valide la recette ») |
| 2026-12-03 | RUE-03 · E11.4 (code, connexion, erreur, aide) | Phrase neutre `code.sent` visible (notice C17) ; « Modifier » bouton qui termine le parcours ; bloc de la phrase en région nommée ; compte à rebours masqué aux lecteurs d'écran, dit toutes les dix secondes ; adresse d'une boîte de la pile ; « Je ne reçois pas le code » en ActionLink ; (RUE-03-D1), (RUE-03-D1b), (RUE-03-D1c), (RUE-03-D2), (RUE-03-D3), (RUE-03-D6), (RUE-03-D7), (RUE-03-D8) | E11-Q5, E11-Q6, E11-Q8, E11-Q10 ; RG48, RG50, RG112, RG113 ; RU-30 | Fondateur, F1 de RUE, 2026-12-03 (« je valide la recette ») |
| 2026-12-03 | RUE-03 · E11.4 (code refusé) | Six cases dessinées pour l'œil et masquées aux lecteurs d'écran, un seul champ lu ; refus du code en C19 dans un `role="alert"` ; (RUE-03-D4), (RUE-03-D5) | C49 (`17` §3.2) ; E11-Q7, E11-Q12 (RUE-B) | Fondateur, F1 de RUE, 2026-12-03 (« je valide la recette ») |
| 2026-12-03 | RUE-03 · E11.4 (aide) | Panneau d'aide en région nommée par son titre, trois gestes en étapes numérotées de C51, « Corriger mon adresse » bouton ; (RUE-03-D9), (RUE-03-D9b) | `17` §3.3, C51 (`rue/modele-archi.md` §5) | Fondateur, F1 de RUE, 2026-12-03 (« je valide la recette ») |
| 2026-12-03 | RUE-04 · E11.5, E11.6 : détails d'inscription | Méta gardant « Changer » après l'adresse vérifiée ; 249 pays de l'ISO 3166-1 triés dans la langue ; consentement `consent.*.label` figé, envoyé comme preuve ; six réponses de « comment nous avez-vous connus » ; liste native `select` ; (RUE-04-D1), (RUE-04-D1b), (RUE-04-D1c), (RUE-04-D4), (RUE-04-D7), (RUE-04-D7b), (RUE-04-D7c), (RUE-04-D8), (RUE-04-D9) | E11-Q18, E11-Q16, E11-Q19 ; `05` RG14, RG31, RG32, RG120 ; D63 | Fondateur, F1 de RUE, 2026-12-03 (« je valide la recette ») |
| 2026-12-03 | RUE-04 · E11.5 : variante marque | Ni statut ni 18 ans, affichés ou envoyés (corps `advertiserSignupBodySchema`) ; contour des champs par `outline` transparent au repos ; (RUE-04-D2), (RUE-04-D10) | E11-Q15, `05` RG11, RG22, RUE-T2 ; C18 (RUB) | Fondateur, F1 de RUE, 2026-12-03 (« je valide la recette ») |
| 2026-12-03 | RUE-04 · E11.6 : variante créateur | Récapitulatif en groupe nommé qui prend le focus après un refus ; message sous chaque réponse manquante (C19, jamais la couleur seule) ; statut en `radiogroup` ; (RUE-04-D3), (RUE-04-D5), (RUE-04-D6), (RUE-04-D6b), (RUE-04-D6c) | E11-Q21, E11-Q20, E11-Q7 (`17` §3.5) ; C21 (RUB) | Fondateur, F1 de RUE, 2026-12-03 (« je valide la recette ») |
| 2026-12-03 | RUE-04 · E11.7 : autre rôle | Deux actions en boutons (sortie par `router.replace` avec focus au h1 ; « Utiliser une autre adresse » : déconnexion puis e-mail) ; notice sans autre langue, en-tête plus bas de la pastille ; (RUE-04-D11), (RUE-04-D12) | E11-Q22 ; `rue/modele-archi.md` §4, `rue/modele-secu.md` ; `17` §3 | Fondateur, F1 de RUE, 2026-12-03 (« je valide la recette ») |
| 2026-12-03 | RUE-04 · E11.5 à E11.7 : suite des écarts | Les lignes sous un écart ci-dessus bougent de ce qu'il ajoute ou retire ; la zone de N3 suit ; (RUE-04-D13), (RUE-04-D13b), (RUE-04-D13c), (RUE-04-D13d) | Conséquence des écarts de RUE-04 | Fondateur, F1 de RUE, 2026-12-03 (« je valide la recette ») |
| 2026-12-03 | RUE-05 · E01.1 : tête de page, tâches, barre | En-tête C02 (marges de 16 px) ; chaque ligne dit son état en mots pour un lecteur d'écran ; barre de C43 en SVG décoratif de largeur d'attribut ; lueur du bouton primaire ; (RUE-05-D1), (RUE-05-D2), (RUE-05-D3), (RUE-05-D4), (RUE-05-D5), (RUE-05-D6), (RUE-05-D7), (RUE-05-D8), (RUE-05-D9), (RUE-05-D10) | C02, C10 (RUB) ; E01-Q1, E01-Q16, RU-29 (RUE-P, RUE-B) ; CA22 | Fondateur, F1 de RUE, 2026-12-03 (« je valide la recette ») |
| 2026-12-03 | RUE-05 · E01.1 : « Créer un brouillon » | Geste (POST `/v1/me/campaigns`, occupé, double clic sans effet) et non lien ; (RUE-05-D11), (RUE-05-D12), (RUE-05-D13), (RUE-05-D14) | E01.1-CA07, D86 | Fondateur, F1 de RUE, 2026-12-03 (« je valide la recette ») |
| 2026-12-03 | RUE-05 · E01.1 : conséquences des lignes de C43 | Lignes de C43 sur une ligne qui s'enroule, 4 px plus basses ; tout ce qui est dessous de 16 à 48 px plus bas, la zone de N3 de même ; (RUE-05-D15), (RUE-05-D16), (RUE-05-D17), (RUE-05-D18) | Conséquence de RUE-05-D1 à D5 | Fondateur, F1 de RUE, 2026-12-03 (« je valide la recette ») |
| 2026-12-03 | RUE-07 · E20.1 : menu du compte | Titre de ligne en lien dans un paragraphe ; titre C02 sur 26 px ; méta en `div` ; ligne 4 px plus haute ; phrase de ligne en `div` ; chevron de 20 px en texte secondaire ; « Se déconnecter » dans la page sous 1 024 px ; conséquences sur la hauteur et sur la zone de N3 ; (RUE-07-D1), (RUE-07-D2), (RUE-07-D3), (RUE-07-D4), (RUE-07-D5), (RUE-07-D6), (RUE-07-D7), (RUE-07-D8), (RUE-07-D9), (RUE-07-D10), (RUE-07-D11), (RUE-07-D12), (RUE-07-D13), (RUE-07-D14), (RUE-07-D15), (RUE-07-D16), (RUE-07-D17), (RUE-07-D18), (RUE-07-D19) | C06, C02 (RUB) ; E20-Q4, E20-Q5 ; RowList livré égal à son jumeau du backoffice | Fondateur, F1 de RUE, 2026-12-03 (« je valide la recette ») |
| 2026-12-03 | RUE-07 · E20.2 : mes informations | Raison sociale en lecture seule avec sa clé d'aide et « Modifier dans mon profil » ; tous les pays ; retour en C11 de 44 px par zone tactile ; état d'enregistrement en paragraphe de l'en-tête ; titres de section C03 de 20,8 px ; liste native sans chevron ; panneau `readonly` ; « Changer d'adresse » en bouton ; conséquences et zone de N3 ; (RUE-07-D20), (RUE-07-D21), (RUE-07-D22), (RUE-07-D23), (RUE-07-D24), (RUE-07-D25), (RUE-07-D26), (RUE-07-D27), (RUE-07-D28), (RUE-07-D29), (RUE-07-D30), (RUE-07-D31), (RUE-07-D32), (RUE-07-D33), (RUE-07-D34), (RUE-07-D35), (RUE-07-D36), (RUE-07-D37), (RUE-07-D38), (RUE-07-D39), (RUE-07-D40), (RUE-07-D41), (RUE-07-D42), (RUE-07-D43) | E20-Q1, E20-Q6 ; C02, C03, C05, C10, C11, C18, C25 (RUB) ; `05` RG14 | Fondateur, F1 de RUE, 2026-12-03 (« je valide la recette ») |
| 2026-12-03 | RUE-07 · E20.4 : préférences | Panneau `readonly` en texte portant l'état, la date et l'origine ; en-tête C02 ; titres de section C03 ; conséquences et zone de N3 ; (RUE-07-D44), (RUE-07-D45), (RUE-07-D46), (RUE-07-D47), (RUE-07-D48), (RUE-07-D49), (RUE-07-D50), (RUE-07-D51), (RUE-07-D52), (RUE-07-D53), (RUE-07-D54), (RUE-07-D55), (RUE-07-D56), (RUE-07-D57), (RUE-07-D58), (RUE-07-D59), (RUE-07-D60) | C05, C02, C03 (RUB) ; C65 | Fondateur, F1 de RUE, 2026-12-03 (« je valide la recette ») |
| 2026-12-03 | RUE-07 · E20.5 : sessions | Nom de session en paragraphe, dates en texte portant le badge ; titre de liste lu et non vu ; deux sessions, toutes deux d'ordinateur ; RG143 entière en deux phrases ; résumé de la zone de danger de C26 ; bouton `sm` de 140 px ; conséquences et zone de N3 ; (RUE-07-D61), (RUE-07-D62), (RUE-07-D63), (RUE-07-D64), (RUE-07-D65), (RUE-07-D66), (RUE-07-D67), (RUE-07-D68), (RUE-07-D69), (RUE-07-D70), (RUE-07-D71), (RUE-07-D72), (RUE-07-D73), (RUE-07-D74), (RUE-07-D75), (RUE-07-D76), (RUE-07-D77), (RUE-07-D78), (RUE-07-D79), (RUE-07-D80), (RUE-07-D81), (RUE-07-D82), (RUE-07-D83) | C06 `sessions`, C02, C10, C26 (RUB) ; E20-Q15, RG143, RU-30 | Fondateur, F1 de RUE, 2026-12-03 (« je valide la recette ») |
| 2026-12-03 | RUE-08 · E20.3 : changement d'adresse, étape 1 | Raison sociale en lecture seule ; tous les pays ; état de chaque étape écrit pour un lecteur d'écran (C51) ; champ vide jusqu'à la frappe ; « Annuler » en bouton de la page ; focus du champ à l'arrivée ; lueur du bouton ; conséquences et zone de N3 ; (RUE-08-D1), (RUE-08-D2), (RUE-08-D3), (RUE-08-D4), (RUE-08-D5), (RUE-08-D6), (RUE-08-D7), (RUE-08-D8), (RUE-08-D9), (RUE-08-D10), (RUE-08-D11), (RUE-08-D12), (RUE-08-D13), (RUE-08-D14), (RUE-08-D15), (RUE-08-D16), (RUE-08-D17) | E20-Q1, E20-Q11 ; E20.3-CA03, E20.3 §5 ; C10, C51 (RUB) | Fondateur, F1 de RUE, 2026-12-03 (« je valide la recette ») |
| 2026-12-04 | E14.2-S08, E14.3-S07, E14.2-CA06 : délai | Aucun « 1 jour ouvré » : la phrase dit qui examine | RU-29, `EC-L3B-10-2` | Fondateur, D87 (RU-29) ; D95 |
| 2026-12-05 | RUI-02 · E14.1:hub : « Mes vérifications » | Retour nommé et « Mon compte » ; pseudos du jeu de données ; bandeau en liste, niveau nommé ; libellés datés et mention gelés entiers, plus larges ; badge à rafraîchir en état d'alerte et non en pastille ; titres et liens du catalogue ; conséquences et zone de N3 ; (RUI-02-D1), (RUI-02-D2), (RUI-02-D3), (RUI-02-D3b), (RUI-02-D3c), (RUI-02-D4), (RUI-02-D5), (RUI-02-D6), (RUI-02-D7), (RUI-02-D8), (RUI-02-D9), (RUI-02-D9b), (RUI-02-D9c), (RUI-02-D10), (RUI-02-D19), (RUI-02-D19b), (RUI-02-D19c), (RUI-02-D19d), (RUI-02-D20) | RG4, RG10, E14-Q2, E14-Q7 ; C03, C13, C17 (RUB) | Fondateur, F1 de RUI, 2026-12-05 (« les quatre points sont acceptés ») |
| 2026-12-05 | RUI-02 · E14.1:hub-vide : aucun compte vérifié | Retour nommé ; données ; libellés et mention gelés ; titre de carte du catalogue ; condition de niveau en paragraphe ; conséquences et zone de N3 ; (RUI-02-D1), (RUI-02-D2), (RUI-02-D4), (RUI-02-D5), (RUI-02-D6), (RUI-02-D10), (RUI-02-D19), (RUI-02-D19b), (RUI-02-D19c), (RUI-02-D19d), (RUI-02-D20) | RG4, RG10, E14-Q7 ; C03 (RUB) | Fondateur, F1 de RUI, 2026-12-05 (« les quatre points sont acceptés ») |
| 2026-12-05 | RUI-02 · E14.2:propriete | Retour nommé ; quatre affirmations et cinq négations entières et ouvertes ; code en C52 avec « Copier » ; étapes de C51 ; icône info de C17 ; repli C26 ; gestes en plus (aperçu des marques, nouveau code, annuler) et envoi en bouton ; tête C02 ; conséquences et zone de N3 ; (RUI-02-D1), (RUI-02-D11), (RUI-02-D12), (RUI-02-D12b), (RUI-02-D12c), (RUI-02-D13), (RUI-02-D13b), (RUI-02-D13c), (RUI-02-D13d), (RUI-02-D13e), (RUI-02-D13f), (RUI-02-D14), (RUI-02-D15), (RUI-02-D16), (RUI-02-D16b), (RUI-02-D18), (RUI-02-D19), (RUI-02-D19b), (RUI-02-D19c), (RUI-02-D19d), (RUI-02-D20) | RG1, RG2, RG96, E14-Q3, E14-Q6 ; `08` §C ; C02, C17, C26, C51, C52 | Fondateur, F1 de RUI, 2026-12-05 (« les quatre points sont acceptés ») |
| 2026-12-05 | RUI-02 · E14.2:propriete-envoyee | Retour nommé ; code gardé avec « Copier » ; icône info de C17 ; phrases gelées de l'étape envoyée, sans délai chiffré ni titre « Votre code » ; tête C02 ; conséquences et zone de N3 ; (RUI-02-D1), (RUI-02-D12), (RUI-02-D12b), (RUI-02-D12c), (RUI-02-D14), (RUI-02-D17), (RUI-02-D17b), (RUI-02-D17c), (RUI-02-D18), (RUI-02-D18b), (RUI-02-D18c), (RUI-02-D19), (RUI-02-D19b), (RUI-02-D19c), (RUI-02-D19d), (RUI-02-D20) | RU-29, L2FU-1, `rui/textes.md` ; C02, C17, C52 | Fondateur, F1 de RUI, 2026-12-05 (« les quatre points sont acceptés ») |
| 2026-12-05 | RUI-03 · E14.3:audience : dépôt | Retour nommé ; condition remplie datée sous le titre ; tête C02 ; affirmations et aperçu des marques ouverts avant le dépôt ; consignes de capture en trois listes ; fichiers sans nom, « Écarter » ; « Annuler la demande » et envoi en bouton ; conséquences et zone de N3 ; (RUI-03-D1), (RUI-03-D2), (RUI-03-D3), (RUI-03-D3b), (RUI-03-D3c), (RUI-03-D3d), (RUI-03-D3e), (RUI-03-D3f), (RUI-03-D3g), (RUI-03-D4), (RUI-03-D5), (RUI-03-D6), (RUI-03-D6b), (RUI-03-D6c), (RUI-03-D7), (RUI-03-D11), (RUI-03-D11b), (RUI-03-D11c), (RUI-03-D11d), (RUI-03-D12) | RG1, RG2, RG4, RG34, RG96, E14-Q3, F0 Q4 ; C02, C64, C65 | Fondateur, F1 de RUI, 2026-12-05 (« les quatre points sont acceptés ») |
| 2026-12-05 | RUI-03 · E14.3:audience-examen | Retour nommé ; condition datée ; tête C02 ; pièces lues seules, sans nom ; phrases gelées de la demande envoyée, sans délai chiffré, retour et annulation ; conséquences et zone de N3 ; (RUI-03-D1), (RUI-03-D2), (RUI-03-D3), (RUI-03-D3b), (RUI-03-D3c), (RUI-03-D3d), (RUI-03-D3e), (RUI-03-D3f), (RUI-03-D3g), (RUI-03-D6), (RUI-03-D8), (RUI-03-D11), (RUI-03-D11b), (RUI-03-D11c), (RUI-03-D11d), (RUI-03-D12) | RU-29, F0 Q4, RG4 ; C02, C64 | Fondateur, F1 de RUI, 2026-12-05 (« les quatre points sont acceptés ») |
| 2026-12-05 | RUI-03 · E14.3:audience-refusee | Retour nommé ; condition datée ; tête C02 ; date, motif gelé et suite chacun sur sa ligne ; « Redéposer une capture » en bouton ; lien « Contester » nommant réseau et délai ; icône de C17 ; conséquences et zone de N3 ; (RUI-03-D1), (RUI-03-D2), (RUI-03-D3), (RUI-03-D3b), (RUI-03-D3c), (RUI-03-D3d), (RUI-03-D3e), (RUI-03-D3f), (RUI-03-D3g), (RUI-03-D9), (RUI-03-D9b), (RUI-03-D9c), (RUI-03-D11), (RUI-03-D11b), (RUI-03-D11c), (RUI-03-D11d), (RUI-03-D12) | RG4, RG77, E14-Q2 ; C02, C17 | Fondateur, F1 de RUI, 2026-12-05 (« les quatre points sont acceptés ») |
| 2026-12-05 | RUI-03 · E14.3:audience-accordee | Retour nommé ; condition datée ; tête C02 ; aucun chiffre constaté (ni « Déclaré par vous ») ; titre d'étape, badge daté et période gelés, échéance et retour ; conséquences et zone de N3 ; (RUI-03-D1), (RUI-03-D2), (RUI-03-D3), (RUI-03-D3b), (RUI-03-D3c), (RUI-03-D3d), (RUI-03-D3e), (RUI-03-D3f), (RUI-03-D3g), (RUI-03-D10), (RUI-03-D10b), (RUI-03-D10c), (RUI-03-D11), (RUI-03-D11b), (RUI-03-D11c), (RUI-03-D11d), (RUI-03-D12) | EC-RUI-03-1, E14-Q4, RG4, RG10 ; C02 | Fondateur, F1 de RUI, 2026-12-05 (« les quatre points sont acceptés ») |
| 2026-12-05 | RUI-04 · E14.4:contestation : formulaire | Retour nommé ; tête C02 ; motif gelé entier et fenêtre en jours avant l'échéance ; raisons en radiogroupe, compteur, phrase sans pièce jointe et lueur du catalogue ; conséquences et zone de N3 ; (RUI-04-D1), (RUI-04-D2), (RUI-04-D2b), (RUI-04-D2c), (RUI-04-D2d), (RUI-04-D2e), (RUI-04-D2f), (RUI-04-D3), (RUI-04-D4), (RUI-04-D9), (RUI-04-D9b), (RUI-04-D9c), (RUI-04-D9d), (RUI-04-D10) | `rui/textes.md` S01 ; C02, C10, C18, C21 | Fondateur, F1 de RUI, 2026-12-05 (« les quatre points sont acceptés ») |
| 2026-12-05 | RUI-04 · E14.4:contestation-envoyee | Retour nommé ; tête C02 ; motif entier ; titre du suivi gardé et focalisé ; suivi en une colonne sous 480 px ; retour final ; conséquences et zone de N3 ; (RUI-04-D1), (RUI-04-D2), (RUI-04-D2b), (RUI-04-D2c), (RUI-04-D2d), (RUI-04-D2e), (RUI-04-D2f), (RUI-04-D3), (RUI-04-D5), (RUI-04-D7), (RUI-04-D8), (RUI-04-D9), (RUI-04-D9b), (RUI-04-D9c), (RUI-04-D9d), (RUI-04-D10) | `17` §2.2, E14-Q10, `rui/textes.md` S09 ; C02, C07 | Fondateur, F1 de RUI, 2026-12-05 (« les quatre points sont acceptés ») |
| 2026-12-05 | RUI-04 · E14.4:contestation-maintenue | Retour nommé ; tête C02 ; motif entier ; icône d'alerte de C17, motif confirmé gelé, « Redemander » nommant son réseau ; une colonne sous 480 px ; retour final ; conséquences et zone de N3 ; (RUI-04-D1), (RUI-04-D2), (RUI-04-D2b), (RUI-04-D2c), (RUI-04-D2d), (RUI-04-D2e), (RUI-04-D2f), (RUI-04-D3), (RUI-04-D6), (RUI-04-D7), (RUI-04-D8), (RUI-04-D9), (RUI-04-D9b), (RUI-04-D9c), (RUI-04-D9d), (RUI-04-D9e), (RUI-04-D10) | E14-Q10, `rui/textes.md` S09 ; C02, C07, C17 | Fondateur, F1 de RUI, 2026-12-05 (« les quatre points sont acceptés ») |
| 2026-12-05 | RUI-04 · E14.4:contestation-infirmee | Retour nommé ; tête C02 ; motif entier ; suivi en une colonne sous 480 px ; retour final ; conséquences et zone de N3 ; (RUI-04-D1), (RUI-04-D2), (RUI-04-D2b), (RUI-04-D2c), (RUI-04-D2d), (RUI-04-D2e), (RUI-04-D2f), (RUI-04-D3), (RUI-04-D7), (RUI-04-D8), (RUI-04-D9), (RUI-04-D9b), (RUI-04-D9c), (RUI-04-D9d), (RUI-04-D10) | E14-Q10, `rui/textes.md` S09 ; C02, C07 | Fondateur, F1 de RUI, 2026-12-05 (« les quatre points sont acceptés ») |
| 2026-12-05 | RUI-05 · E05b.1:createur : page de la marque | Retour nommé ; C34 tel que livré ; données de recette ; « Ce qui vous concerne » absent sans fait comparé et barre sous 1 024 px ; « En bref » sur C35, terme « Contrôle INFLUXX » visible, sans case absente ni « sur INFLUXX depuis » ; campagnes en titre et échéance seuls ; groupes et libellés des référentiels ; encadré et barre ; icônes, conséquences et zone de N3 ; (RUI-05-D1), (RUI-05-D1b), (RUI-05-D1c), (RUI-05-D1d), (RUI-05-D1e), (RUI-05-D2), (RUI-05-D2b), (RUI-05-D2c), (RUI-05-D2d), (RUI-05-D2e), (RUI-05-D2f), (RUI-05-D2g), (RUI-05-D3), (RUI-05-D4), (RUI-05-D4b), (RUI-05-D5), (RUI-05-D5b), (RUI-05-D5c), (RUI-05-D5d), (RUI-05-D5e), (RUI-05-D5f), (RUI-05-D5g), (RUI-05-D6), (RUI-05-D6b), (RUI-05-D6c), (RUI-05-D7), (RUI-05-D8), (RUI-05-D9), (RUI-05-D9b), (RUI-05-D9c), (RUI-05-D9d), (RUI-05-D9e), (RUI-05-D9f), (RUI-05-D10), (RUI-05-D10b), (RUI-05-D11), (RUI-05-D11b), (RUI-05-D11c), (RUI-05-D11d), (RUI-05-D12) | EC-RUI-05-1, EC-RUI-05-2, `06` RG15, D93, `rui/textes.md` ; C34, C35, C39, RowList | Fondateur, F1 de RUI, 2026-12-05 (« les quatre points sont acceptés ») |
| 2026-12-05 | E05b.1-S06, S11 : accroche, ancienneté ; « En bref » | Accroche et ancienneté retirées ; encadré de 3 cases au plus, une case sans donnée absente | E05b-Q4 : aucun champ servi (E05b.1-CA02, CA04) | Fondateur, F1 de RUI, 2026-12-05 (« les quatre points sont acceptés ») |
| 2026-12-05 | E05b.1-S04, S08, S12 : badge de marque | `brandProfile.badge.label` avec sa date, mot pour mot, ni libellé court ni « par INFLUXX » ; 3e ligne de S12 retirée | E05b-Q6, `08` RG4, RG10, `06` RG53 ; D34 (juriste) | Fondateur, F1 de RUI, 2026-12-05 (« les quatre points sont acceptés ») |
| 2026-12-05 | E05b.1 : « Façon de travailler » | Fonction de l'interlocuteur, marchés visés et secteurs secondaires ajoutés en lignes, absentes si vides ; ni prénom ni contact | E05b-Q11, RU-26, `06` RG73, RG74 | Fondateur, F1 de RUI, 2026-12-05 (« les quatre points sont acceptés ») |
| 2026-12-05 | E14.1-S05 : badges des vérifications | Libellés `verif.badge.*` mot pour mot, aucun « Compte vérifié · le {date} » abrégé | RU-02, `08` RG4, RG10 | Fondateur, F1 de RUI, 2026-12-05 (« les quatre points sont acceptés ») |
| 2026-12-05 | E05b.1-S17 : ligne de campagne | Sans « réseau · format · pays » ; aucune lecture par campagne pour la compléter | `brand-campaigns` ne sert que titre, échéance, publication (seau `brand_page`) | Fondateur, F1 de RUI, 2026-12-05 (« les quatre points sont acceptés ») |
| 2026-12-05 | E14.1 : colonne des niveaux | Largeur `--size-property-label-reading-compact`, une colonne sous 480 px, et non `--grid-verification-row` (EC-RUI-02-5) | `rui/modele-ux.md` §3 ; aucun token neuf | Fondateur, F1 de RUI, 2026-12-05 (« les quatre points sont acceptés ») |
| 2026-12-05 | E14.2 : colonnes « affirme / n'affirme pas » | Teintes livrées de C65, et non le bleu et le gris de la maquette | `rui/modele-ux.md` §4 ; aucun token neuf | Fondateur, F1 de RUI, 2026-12-05 (« les quatre points sont acceptés ») |
| 2026-12-05 | E14.2, étape 2 : code | Code gardé avec « Copier » et la consigne du réseau | L2FU-1 | Fondateur, F1 de RUI, 2026-12-05 (« les quatre points sont acceptés ») |
| 2026-12-05 | E14.3-CA02 : repli avant le dépôt | Repli maquetté abandonné : ce que le badge affirme et n'affirme pas et ce que les marques verront sont en section ouverte avant le dépôt | RG96, RU-30 ; la demande s'ouvre depuis E14.1 (`rui/modele-ux.md` §4, `rui/modele-secu.md` §2) | Fondateur, F1 de RUI, 2026-12-05 (« les quatre points sont acceptés ») |
| 2026-12-05 | E14.3 : ajout d'une capture | Clés actuelles du geste d'ajout, et non les libellés de la maquette | `rui/modele-ux.md` §4 | Fondateur, F1 de RUI, 2026-12-05 (« les quatre points sont acceptés ») |
| 2026-12-05 | E14.3 : envoi avec une pièce en échec | Envoi permis quand des pièces valides sont à côté de l'échec | `rui/modele-ux.md` §4 | Fondateur, F1 de RUI, 2026-12-05 (« les quatre points sont acceptés ») |
| 2026-12-05 | E05b.1 : en-tête | C68 tel que livré : fond uni, sans halo | `rui/modele-ux.md` §5 ; aucun token neuf | Fondateur, F1 de RUI, 2026-12-05 (« les quatre points sont acceptés ») |
| 2026-12-05 | E05b.1 : marque sans logo | Initiales de C33 telles que livrées, et non « T& » de la maquette ; nom accessible = nom | E05b-Q8, précédent E01-Q14 | Fondateur, F1 de RUI, 2026-12-05 (« les quatre points sont acceptés ») |
| 2026-12-05 | E05b.1 : « En bref », rangées | Le badge occupe seul la première rangée à toutes les largeurs, puis campagnes et taille | E05b-Q8 : en une rangée, 112 px par case à 1 024 px | Fondateur, F1 de RUI, 2026-12-05 (« les quatre points sont acceptés ») |
| 2026-12-05 | E03.1 à E03.8 : places de ce que les maquettes ne dessinent pas | État de vérification par réseau et manque « compte vérifié » vers « Mes vérifications » ; champs absents en replis ; « Confirmer mes chiffres » et visuel en dialogue ; interrupteur de visibilité dans « Mon profil » ; validées sur capture à F1 | RU-26 ; E03-Q1, Q3, Q8, Q15 | Fondateur, F0 de RUF, 2026-12-05 (« oui à tout ») ; D96 |
| 2026-12-05 | C41 : étapes « à compléter » | Dites en mots (« {n} étape(s) à compléter »), pas par la seule couleur des segments | WCAG 1.4.1 | Fondateur, F0 de RUF, 2026-12-05 (« oui à tout ») ; D96 |
| 2026-12-06 | E10.1-S19 | Groupe « Secteurs réglementés » non servi au profil (campagne seule) : liste sans groupe | RUF-A §8 | Fondateur, F1 de RUF, 2026-12-06 (« oui à tout, écarts accordés, textes anglais validés ») |
| 2026-12-06 | C41 : état d'un segment | Sans mémoire de visite : `gap` s'il reste un manque avant l'étape courante, `todo` après, sinon `done` | RUF-A §8, RUF-B §1 | Fondateur, F1 de RUF, 2026-12-06 (« oui à tout, écarts accordés, textes anglais validés ») |
| 2026-12-06 | E10.1-S05 et segments | Segments à venir en liens | RUF-B §1 | Fondateur, F1 de RUF, 2026-12-06 (« oui à tout, écarts accordés, textes anglais validés ») |
| 2026-12-06 | E03 : liste de C23 | Composant livré gardé, sans bouton « Ajouter » | RUF-B §3 | Fondateur, F1 de RUF, 2026-12-06 (« oui à tout, écarts accordés, textes anglais validés ») |
| 2026-12-06 | E03.7 sous 640 px | État sous le titre de ligne | RUF-B §3 | Fondateur, F1 de RUF, 2026-12-06 (« oui à tout, écarts accordés, textes anglais validés ») |
| 2026-12-06 | E03.6 | Interrupteur de visibilité aussi sur la relecture (sinon perdu en brouillon et refusé) | RUF-B §3 | Fondateur, F1 de RUF, 2026-12-06 (« oui à tout, écarts accordés, textes anglais validés ») |
| 2026-12-06 | E03.1 : zone interne | E-mail de contact et ville dans un repli à l'intérieur de la zone | RUF-B §5 | Fondateur, F1 de RUF, 2026-12-06 (« oui à tout, écarts accordés, textes anglais validés ») |
| 2026-12-06 | E03.1-S16 | Titre de zone interne mot pour mot : le point final, absent de la maquette, reste | RUF-S §1 | Fondateur, F1 de RUF, 2026-12-06 (« oui à tout, écarts accordés, textes anglais validés ») |
| 2026-12-06 | E10.4-S09 | Une étiquette de couche par ligne, jamais « interne » sur la section 3 | RUF-B §5 | Fondateur, F1 de RUF, 2026-12-06 (« oui à tout, écarts accordés, textes anglais validés ») |
| 2026-12-06 | Marque refusée (famille F2) | « Refusé reprend l'assistant » remplacé par l'arrivée sur E10.6 | RUF-B §1 | Fondateur, F1 de RUF, 2026-12-06 (« oui à tout, écarts accordés, textes anglais validés ») |
| 2026-12-06 | E03, domaine attendu d'un réseau | Non servi par `packages/domain` : message actuel, sans domaine | RUF-P RU-33 | Fondateur, F1 de RUF, 2026-12-06 (« oui à tout, écarts accordés, textes anglais validés ») |
| 2026-12-06 | E03.3 : état de ligne | « Complet », « Lien à corriger », périmé, sinon aucun état | RUF-P E03-Q6 | Fondateur, F1 de RUF, 2026-12-06 (« oui à tout, écarts accordés, textes anglais validés ») |
| 2026-12-06 | E03, E10 : libellé d'attente | « En attente de validation » partout | RUF-P E03-Q17, E10-Q21 | Fondateur, F1 de RUF, 2026-12-06 (« oui à tout, écarts accordés, textes anglais validés ») |
| 2026-12-06 | E03.6, E10.4 : récapitulatif | Toute valeur saisie, internes « (privé) » | RUF-P E03-Q19 | Fondateur, F1 de RUF, 2026-12-06 (« oui à tout, écarts accordés, textes anglais validés ») |
| 2026-12-06 | E10 : logo | Formats et annonces actuels, jamais le nom du fichier, retrait gardé | RUF-P E10-Q3 | Fondateur, F1 de RUF, 2026-12-06 (« oui à tout, écarts accordés, textes anglais validés ») |
| 2026-12-06 | E10 : pays du siège | En lecture, modifié au compte | RUF-P E10-Q4 | Fondateur, F1 de RUF, 2026-12-06 (« oui à tout, écarts accordés, textes anglais validés ») |
| 2026-12-06 | E10 : marchés visés, langues | Placés à l'étape 2 | RUF-P E10-Q5 | Fondateur, F1 de RUF, 2026-12-06 (« oui à tout, écarts accordés, textes anglais validés ») |
| 2026-12-06 | E10 : bornes et listes | Celles du contrat servi | RUF-P E10-Q7 | Fondateur, F1 de RUF, 2026-12-06 (« oui à tout, écarts accordés, textes anglais validés ») |
| 2026-12-06 | E10 : aide du nom | Clé actuelle | RUF-P E10-Q10 | Fondateur, F1 de RUF, 2026-12-06 (« oui à tout, écarts accordés, textes anglais validés ») |
| 2026-12-06 | E10.4, E10.6 : ligne du badge | Facultative aussi avant publication | RUF-P E10-Q20 | Fondateur, F1 de RUF, 2026-12-06 (« oui à tout, écarts accordés, textes anglais validés ») |
| 2026-12-06 | E03, E10 : délais, états de ligne | Aucun délai chiffré ; « À enrichir » borné à des facultatifs non internes | RUF-P E10-Q22 | Fondateur, F1 de RUF, 2026-12-06 (« oui à tout, écarts accordés, textes anglais validés ») |
| 2026-12-06 | Couples N1 à N3 (RUF-02 à RUF-09) | Environ 400 écarts visuels en 40 causes (`RUF_CAUSES`, `e2e/visual/app-deviations.ts`), accordés (borne de 300 accordée à F1, relevée à 400 à la clôture : même nature d'écarts, écrits par cause et par jeu de largeurs, 385 au lieu de 300 environ) ; avis `expert-ux`, annexe de RUF § Écarts N1 à N3 ; recalés à la clôture (2026-12-07) sur D97 : 4 causes (aperçu « Mon profil », titre de l'adresse, étapes en colonne, décalages qui en suivent) remplacent 5 causes dont les lignes ont disparu, aucun écart d'une autre nature | RU-32, F0 Q4 à Q6, `textes.md` ; fix-1 (cause `foot`) ; D97 | Fondateur, F1 de RUF, 2026-12-06 (« oui à tout, écarts accordés, textes anglais validés »), puis « oui aux trois » (RUF-X) |
| 2026-12-06 | E03, E10 : textes anglais | Textes anglais de `textes.md` validés tels qu'écrits | RU-14 | Fondateur, F1 de RUF, 2026-12-06 (« oui à tout, écarts accordés, textes anglais validés ») |
| 2026-12-06 | E03b §5, E10b §5 : états sans maquette ; 15 écrans de `R05` §8 | États sans maquette acceptés ; 15 écrans validés en recette | RU-26 | Fondateur, F1 de RUF, 2026-12-06 (« oui à tout, écarts accordés, textes anglais validés ») |
| 2026-12-06 | C41, E10.4, E10.6, C26 (AP3, AP5, AP6) | Segment `todo` à contour fin en `text-tertiary` (≥ 3:1) ; « À demander » en ton neutre ; repli « Facultatif ({n}) » · « Optional ({n}) » | WCAG 1.4.11 ; RUF-P E10-Q20 ; un mot, un sens (« à compléter ») ; fix-3 | Fondateur, F1 de RUF, 2026-12-06 (propositions AP3, AP5, AP6 adoptées) |
| 2026-12-06 | C41 (E03.1 à E03.5, E10.1 à E10.3) : segments | Masqués dès 1 024 px au moment 1, remplacés par les étapes en troisième niveau de la colonne ; gardés dessous | D97 (2), (3) ; maquette `profil-definitif.html` hyp. 2 | Fondateur, après maquette profil-definitif, 2026-12-06 (« oui aux trois ») |
| 2026-12-06 | E10.7 : segments | Aucun segment, à toute largeur, comme E03.8 (contre RUF-B §1 « E10.7 garde ses segments ») | D97 (3) ; hyp. 3 | Fondateur, après maquette profil-definitif, 2026-12-06 (« oui aux trois ») |
| 2026-12-06 | E03, E10 : titre | `h1` constant « Mon profil » / « Mon profil de marque » à tous les moments (`wizard.title`, `wizard.editTitle` retirées) ; entrée de colonne « Profil de marque » renommée « Mon profil de marque » | D97 (3) ; hyp. 4, 8 | Fondateur, après maquette profil-definitif, 2026-12-06 (« oui aux trois ») |
| 2026-12-06 | E03.3, C44 : ouverture | Une seule ligne ouverte, en ouvrir une replie les autres, saisies gardées (contre RUF-B §6 « plusieurs à la fois ») ; fait par `fix-10` | D97 (6) | Fondateur, après maquette profil-definitif, 2026-12-06 (« oui aux trois ») |
| 2026-12-06 | E03.3, E03.4, C44 : entête | Icône du réseau avant le nom (E03.3, E03.4) ; sous le nom, un état de ligne puis au plus deux vérifications ; pastille d'état de droite retirée ; deux textes neufs soumis au juriste (D34) | D97 (6) ; hyp. 5 à 7 | Fondateur, après maquette profil-definitif, 2026-12-06 (« oui aux trois ») |
| 2026-12-06 | E03.6, E03.7 | Remplacées par l'aperçu « Mon profil » ; `/compte/profil/apercu` redirige | D97 (4) ; hyp. 9, 10 | Fondateur, après maquette profil-definitif, 2026-12-06 (« oui aux trois ») |
| 2026-12-06 | Aperçu créateur (écran 15) | `h1` « Mon profil » au lieu du titre de l'aperçu ; un lien « Modifier » par élément (aucun en attente ni suspendu) ; bloc « Publier » en tête en brouillon complet et refusé | D97 (1), (4) ; hyp. 10, 11 | Fondateur, après maquette profil-definitif, 2026-12-06 (« oui aux trois ») |
| 2026-12-06 | E03, E10 : boutons du cadre | Étape, Continuer et Précédent attendent la fin des sauvegardes en vol (`EC-RUF-fix-9-1`, contre `modele-archi.md` §1 « sans attente ») | D97 (7) ; fix-9 | Fondateur, après maquette profil-definitif, 2026-12-06 (« oui aux trois ») |
| 2026-12-07 | E07.1 à E07.6 : bouton d'envoi | Envoi sur « Vérifier et envoyer » seul ; lien permanent « Voir ce qu'il reste » sur les étapes ; profil non publié : bouton remplacé par l'explication D86 | E07-Q15, E07-Q16, `09` RG4, CA2-bis | Fondateur, F0 de RUG, 2026-12-07 (« oui aux 4 points », puis « oui à tout ») ; D98 |
| 2026-12-07 | E07.4, E07.6 : « Ce que voit un créateur », RG80 | Hors du formulaire ; aperçu relié par un lien permanent depuis E07.6 ; RG80 sur la fiche créateur | E07-Q9, `09` RG80, RG102 | Fondateur, F0 de RUG, 2026-12-07 (« oui aux 4 points », puis « oui à tout ») ; D98 |
| 2026-12-07 | E07.1 à E07.5 : étiquette de couche | Une étiquette par bloc de l'étape, reliée à ses champs (et non par champ) | E07-Q12, `09` RG110 | Fondateur, F0 de RUG, 2026-12-07 (« oui aux 4 points », puis « oui à tout ») ; D98 |
| 2026-12-07 | E07.6 : récapitulatif | Récapitulatif de la maquette plus le délai de validation du créateur ; le reste par « Modifier » et par l'aperçu | E07-Q20 | Fondateur, F0 de RUG, 2026-12-07 (« oui aux 4 points », puis « oui à tout ») ; D98 |
| 2026-12-07 | E18.1 : fiche de campagne | Fiche de la maquette complétée par l'aperçu ; ni notes ni budget total sur la fiche (S-3) ; nature et nombre de créateurs hors de l'encadré interne (S-1) | E18-Q6, RU-31, RUG-S §7 | Fondateur, F0 de RUG, 2026-12-07 (« oui aux 4 points », puis « oui à tout ») ; D98 |
| 2026-12-07 | E08.1 : carte de campagne | Carte RG15 amendée : nature de la rémunération et « À négocier avec votre commercial » sur la ligne des contenus ; badge gardé avec sa date ; taille, secteur, période et date de publication retirés ; « réservée aux profils vérifiés » non rendue (aucun champ servi) | E08-Q4, RU-35, `11` RG15, RUG-S S-2, S-8 | Fondateur, F0 de RUG, 2026-12-07 (« oui aux 4 points », puis « oui à tout ») ; D98 |
| 2026-12-07 | E08.1 : tri | Tri `recent` gardé, deux tris, libellé court « Date limite proche » | E08-Q2, `11` RG33 | Fondateur, F0 de RUG, 2026-12-07 (« oui aux 4 points », puis « oui à tout ») ; D98 |
| 2026-12-07 | E08.2 : fiche close | `fiche-close` non construit : réponse unique « n'est plus ouverte » (RG24) | E08-Q5, RUG-S §3 | Fondateur, F0 de RUG, 2026-12-07 (« oui aux 4 points », puis « oui à tout ») ; D98 |
| 2026-12-07 | E07 : phrase de candidature | « Votre commercial vous présente les candidatures » retirée jusqu'au Lot 4 | E07-Q25 | Fondateur, F0 de RUG, 2026-12-07 (« oui aux 4 points », puis « oui à tout ») ; D98 |
| 2026-12-07 | Colonne : assistant de campagne | Étapes en troisième niveau sous « Campagnes », pendant la saisie et la correction ; segments de C41 masqués dès 1 024 px (variante a) | D97 étendue ; F0 Q4 | Fondateur, F0 de RUG, 2026-12-07 (« oui aux 4 points », puis « oui à tout ») ; D98 |
| 2026-12-10 | Couples N1 à N3 (RUG-02 à RUG-09) | 179 écarts visuels en 13 causes (`RUG_CAUSES`, `e2e/visual/app-deviations.ts`), accordés par cause et par jeu de largeurs, borne de 179 épinglée ; avis `expert-ux`, annexe de RUG § Revue UX ; les écarts dus à fix-3, fix-6, fix-11, fix-13 et fix-14 rangés sous leur cause (`campaignDatePicker`, `campaignListWithdraw`, `campaignStep1`) | RU-32, F0 Q4, `textes.md` ; D97, D98, D99 | Fondateur, F1 de RUG, 2026-12-10 (« je valide la recette ») |
| 2026-12-10 | Renommage INFLUX → INFLUXX (9c4e4d21), couples N1 à N3 | 62 écarts visuels en 1 cause (`RENAME_CAUSES`, `e2e/visual/app-deviations.ts`), accordés par cause et par jeu de largeurs sur 39 couples, bornes de 62 écarts et de 39 couples épinglées : le libellé lui-même (N1), la largeur de la lettre en plus (10,48 px à 16 px, 12,61 px dans un titre) et la ligne qu'elle ajoute quand un texte passe à la ligne (21,69 px) (N2), la capture de l'en-tête qui porte le logotype (N3), et les lignes de N1 que le texte changé déplace ; la maquette figée écrit INFLUX et n'est pas modifiée ; 48 couples rouges, dont 9 remis au vrai texte de la maquette sans écart nouveau | Renommage de la marque en INFLUXX ; `app-deviations.ts` | Fondateur, 2026-12-10 (option 1 : « déclare le renommage comme cause accordée ») |
| 2026-12-10 | E07.1 à E07.6, E12.1 : « Corriger » | Une campagne refusée reprend à la première étape avec manque ; depuis la liste, « Corriger » mène à « Vérifier », qui nomme chaque manque en lien (la liste ne sert que `missingCount`) | `campaign.ts:505` ; `EC-RUG-A-1`, `modele-archi.md` §1 | Fondateur, F1 de RUG, 2026-12-10 (« je valide la recette ») |
| 2026-12-10 | Colonne : entrée « Campagnes » | L'entrée se nomme « Campagnes » (`member.json:8`), et non « Mes campagnes » | Clé existante ; `EC-RUG-A-2`, `modele-archi.md` §3 | Fondateur, F1 de RUG, 2026-12-10 (« je valide la recette ») |
| 2026-12-10 | E07.1 à E07.5 : table étape par champ | La table vit en `apps/web` (`campaign-steps.ts`), le produit à l'étape 4 ; le domaine garde `CAMPAIGN_REQUIRED_FIELD_STEP` et ses blocs de L3B, à aligner à la prochaine migration de 0305 | Parité avec 0305, diff vide du domaine (F0 Q8) ; `modele-archi.md` §2 | Fondateur, F1 de RUG, 2026-12-10 (« je valide la recette ») |
| 2026-12-10 | E07.1, E07.3 : bascule « Aperçu » | Non construite ; l'aperçu se lit à E07.6 et par son lien permanent | RG102 : reconstitution interdite ; `EC-RUG-B-1`, `modele-ux.md` §1 | Fondateur, F1 de RUG, 2026-12-10 (« je valide la recette ») |
| 2026-12-10 | E07.6 : carte sans marque publiée | Plaque vide en tirets et nom neutre « Votre marque » (clé neuve `review.brandPlaceholder`), ni logo ni badge ; la notice D86 dit la cause | Initiales absurdes ; `creator-view` seul (S-5) ; `modele-ux.md` §3 | Fondateur, F1 de RUG, 2026-12-10 (« je valide la recette ») |
| 2026-12-10 | E08.2, aperçu : bloc « Pour candidater » | Bloc `h2` clôt la colonne à toute largeur, avec `application.validationNotice` puis « À négocier avec votre commercial » ; l'encadré dès 1 024 px ne garde que jours et bouton | RG80, D48 ; S-4 ; `modele-ux.md` §6 | Fondateur, F1 de RUG, 2026-12-10 (« je valide la recette ») |

## 8. Écarts prévus par un arbitrage, à soumettre en recette

Choix des arbitres, appliqués au code sur `main` ; **non accordés** : ils passent au §7 avec la réponse du fondateur.

Aucun écart en attente : ceux de RUF (D96) sont accordés au §7 le 2026-12-06 (F1), ceux de RUG (D98) le 2026-12-10 (F1).
