# Jalon L4K — annexe

## Tests
| Identifiant | Ligne | Niveau | Ce qu'il prouve | Plancher |
|---|---|---|---|---|
| L4K-T1 | 01 | base | CA6 : instantané servi inchangé (charge brute comparée) pendant `pending_review` ; CA7 : effet immédiat sans entrée de file ; chaque champ de RG7 classé dans son régime (table du modèle, exhaustive) ; avancer la date, baisser le plafond selon A ; `paused` corrigée ; agent RG94 (ancienne et nouvelle valeur, motif, registre, marque informée) ; « modifié après examen » ; `campaign.updated` et son régime ; candidats à prévenir = candidatures non closes ; aucun champ interne dans l'événement destiné aux créateurs | 16 |
| L4K-T2 | 02 | route | Routes marque et agent ; régime rendu ; e-mail Q12 aux seuls candidats concernés, FR/EN, sans texte ni champ interne ; T14 (404 unique) ; T15 (débit) ; T16 | 10 |
| L4K-T3 | 03 | vue | Régime annoncé avant l'envoi ; « la version publiée reste affichée » ; ligne C8 et retrait ; « Corriger un champ » au backoffice sur une campagne publiée ; FR/EN, 375 px | 8 |
| L4K-T4 | 04 | route | Agrégat propre au compte ; marque et créateur ; aucun texte de message, aucune identité avant révélation (charge brute), aucun montant (T16) ; zéro élément ; compte suspendu | 10 |
| L4K-T5 | 05 | vue | Blocs M1 et C1 dans l'ordre, absents à zéro ; cloche et son compte accessible (nom lisible, pas la couleur seule) ; liens vers les écrans d'état ; FR/EN | 8 |
| L4K-T6 | 06 | base + route | RG54 : recherche de la même marque seulement ; autre marque ou inconnue refusée ou ignorée selon A ; écrite une fois (garde 0401) ; jamais servie au créateur | 6 |
| L4K-T7 | 07 | route | Conditions de P13 selon A §1 (durée, réauthentification, refus) ; ligne ignorée : T7 absent | selon A |
| L4K-T8 | 08 | vue | Sous 768 px ou 500 px : file 8 montée, prise, validation (réauthentification), refus motivé ; toute autre page : écran « poste de travail » ; bandes RUCS-4 ; cibles de 44 px | 8 |
| L4K-T9 | 09 | vue | Liste puis fil plein écran ; réponse dans un canal participant ; aucun geste de pause, clôture, archivage, ajout ; lecture d'un fil non participant non montée sur téléphone | 8 |
| L4K-E1 à E3 | 10 | e2e | Campagne corrigée (version gardée, créateur prévenu) ; accueil et cloche après une mise en relation à accepter ; file 8 et réponse dans un fil à 375 px | budget 20 s au total |

Suite base complète à 01 et à 06 si une migration y entre. `pnpm check` puis `pnpm test:e2e` à la clôture.

## Critère de fin
- [ ] P13 close (`lot4-plan.md`, D58 complétée dans `decisions-detail.md`) — preuve : commit de A, `modele.md` §1.
- [ ] Q12 close (`09`) ; RG7, CA6, CA7 écrits par une migration — L4K-T1, L4K-T2, L4K-E1.
- [ ] Accueils et cloche (`17` M1, C1, §6.5) — L4K-T4, L4K-T5, L4K-E2.
- [ ] Deux gestes sur téléphone (D58) et RUCS-4 — L4K-T7 à T9, L4K-E3 ; `17b` §1.7 « Ensuite » mis à jour par B.
- [ ] EC-L4B-2 soldé (RG54) — L4K-T6.
- [ ] Définition du « prêt » du Lot 4 (`18:1587-1603`) : chaque case cochée avec sa preuve (jalon et test), ou reportée
      mot pour mot au §8 de `21` avec son échéance.
- [ ] `pnpm check` puis `pnpm test:e2e` verts ; e2e ≤ 20 s ; CI de `main` verte au push de clôture.
- [ ] I-4 : 01, 06 (si migration), 07 couverts par la revue de sécurité ; attestation `security-reviewed:` séparée.
- [ ] Recette du fondateur sur `staging` (aucun agent n'y accède) : après le push de clôture ; à défaut, au reliquat.
- [ ] Lot 4 archivé : `lot4-plan.md` et lignes closes et soldées de `21` §8 dans l'archive du lot.

## Écarts, décisions ouvertes, risques
- **P13** (D58) : `architecte` + `expert-cybersecurite` (veto). Une condition qui demanderait de reconnaître un
  téléphone côté serveur est à écrire comme telle (l'en-tête est déclaratif) ; A dit ce que le serveur peut tenir.
- **Q12** : `product-owner` + `chef-de-projet` ; A l'écrit. Risque D78 : une tranche de budget modifiée est
  re-validée mais interne ; prévenir les candidats ne doit pas trahir qu'elle a changé.
- **RG7, sens inverse** : RG7 ne nomme que le report et la hausse ; avancer la date ou baisser le plafond se tranche en A
  (re-validation ou refus), jamais par hypothèse.
- **Vues téléphone** : `20` Q3 confie les écrans à `expert-ux` (B), recette par le fondateur.
- **Recette** : le critère du plan exige la recette du fondateur ; le push de clôture précède `staging` ; elle reste
  en réserve de la ligne de clôture du Lot 4 tant qu'elle manque.
- **Commits** : 10 au lieu de 8 estimés (RG54 et conditions de session isolés).
- **E2e** : cible 20 s ; mesurer la marge des quatre éclats à 10.

## Revue
*(rempli par `/jalon-run` : L4KT-n, L4KS-n, L4KU-n, une ligne chacun)*
