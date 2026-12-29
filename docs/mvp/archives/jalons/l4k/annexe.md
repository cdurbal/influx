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
- [x] P13 close (`lot4-plan.md`, D58 complétée dans `decisions-detail.md`) — preuve : commit de A (`be3015f4`), `modele.md` §1.
- [x] Q12 close (`09`) ; RG7, CA6, CA7 écrits par une migration — L4K-T1, L4K-T2, L4K-E1 ; `0452` (`00c3686c`), `09` mis à jour à la clôture.
- [x] Accueils et cloche (`17` M1, C1, §6.5) — L4K-T4, L4K-T5, L4K-E2 (`a00a8cc2`, `84a7d1ea`, `95513729`).
- [x] Deux gestes sur téléphone (D58) et RUCS-4 — L4K-T8, T9, L4K-E3 (`abdfe971`, `3596e036`, `95513729`) ; T7 sans objet (07 ignorée, P13 sans code) ; `17b` §1.7 mis à jour par B.
- [x] EC-L4B-2 soldé (RG54) — L4K-T6 (`053ad741`, `0453`).
- [x] Définition du « prêt » du Lot 4 (`18:1587-1603`) : cinq cases cochées avec preuve à la clôture (T5.1, TM3.1, corpus, I-11, D112) ; quatre reportées mot pour mot au §8 de `21` (`L4K-REPORT-18`, `L4H-I3`, `L4E-F2`).
- [x] `pnpm check` vert (formatage de `CLAUDE.local.md` et avertissement de `playwright.local.config.ts` : fichiers locaux hors dépôt) ; `pnpm test:e2e` vert après correction de six cas périmés par L4K-05 et L4K-08 (`L4K-E2E-1`) ; e2e L4K-E1 à E3 : 12,2 s au total pour 20 s ; CI de `main` : à citer (`L4K-CI`, §8 de `21`).
- [x] I-4 : 01, 06 couverts par la revue de sécurité (`00c3686c`, `053ad741`, `ace90951`) ; attestation `security-reviewed:` séparée ; `fix-3` (`0455`) corrigé après la revue, sa relecture reste au §8 (`L4KT-5 à L4KT-7, L4KS-I4`).
- [ ] Recette du fondateur sur `staging` : reportée, `L4K-REC` au §8 de `21`.
- [x] Lot 4 archivé : `lot4-plan.md` et lignes soldées de `21` §8 dans `archives/21-journal-lot4-archive.md`.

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
Plage `9074e80e..HEAD` (2026-12-29), `testeur` et `expert-cybersecurite`. Aucun bloquant ; cinq à corriger dans le
jalon (L4KS-1 : `fix-3` ; L4KT-1 à L4KT-3 : `fix-4` ; L4KT-4 : mesure de la ligne `C`).

**À corriger dans le jalon**
- **L4KS-1** (cyber, I-4) : l'e-mail de révélation `reveal_confirmation` envoie au créateur le titre non validé (ou
  refusé) de la campagne. `supabase/migrations/0430_matching_rejection_email_projection.sql:155`
  (`case when v_reveal then c.title end`) et `:178` (`left join campaigns.campaigns c`) ; rendu
  `apps/api/src/domains/introductions/introduction-email.ts:336-348`. Depuis 0452, la ligne d'une campagne publiée
  porte des valeurs non validées (autosave, `0452:1401-1409`) et garde celles d'une révision refusée
  (`0452:1093-1099`). Scénario : la marque met un titre « Écrivez-nous sur WhatsApp +33… » sur sa campagne publiée,
  l'autosave l'écrit, l'acceptation de la marque fixe la révélation, l'e-mail part avec ce titre : contourne la
  file 7 et le détecteur, viole l'invariant 1 (CA6, cas 940) et `modele.md` §2 (0430 omis de la liste des portes
  basculées). Seule lecture créateur fautive. Correctif : migration 0455 recréant
  `matching.introduction_email_context` (même propriétaire `influx_intro_owner`, même signature), titre lu dans
  l'instantané courant (`campaign_published_snapshots s on s.id = c.current_snapshot_id`, `s.payload ->> 'title'`,
  NULL sans instantané, donc texte `noCampaign`) ; politique de lecture de l'instantané pour le contexte du worker
  (les politiques actuelles exigent un compte de session) ; assertion de fin d'état : aucune lecture `c.title` dans
  la source de la fonction ; test base : révision en attente puis refusée, le contexte de révélation rend le titre
  publié côté créateur et côté marque. Bloque `production` tant que non corrigé ; attestation à prévoir
  `security-reviewed: <date> covers 00c3686c 053ad741 ace90951 <sha de fix-3>`.
- **L4KT-1** : `apps/api/db-tests/l4k-campaign-correction.test.ts:1150-1153`, la requête Q12 sur
  `leads.outbox_events` (`event_type='campaign.updated'`, `email_code='introduction.campaign_revised'`) n'est limitée
  ni à la campagne ni aux destinataires ; l'e2e E1 laisse une ligne d'outbox non envoyée au nom du créateur (le
  nettoyage `apps/web/e2e/support/campaign-cleanup.ts:72-75` ne supprime que les lignes de marques) et le test
  échoue en local. Correctif : limiter la requête aux `subject_key` des créateurs du scénario ou à
  `payload->>'introduction_id'` ; le nettoyage e2e supprime les lignes d'outbox des créateurs de E1. `fix-4`.
- **L4KT-2** : validation sur téléphone avec révélation et réauthentification sans preuve (T8) ; feuilles
  `validate`, `reveal:confirm`, `reveal:reauth` d'`apps/backoffice/src/components/IntroductionPhoneDecision.tsx` ni
  rendues ni parcourues. Correctif : test de rendu statique (comme `PhoneViewLinks`) avec `reveal="confirm"` puis
  `"reauth"` : `ReauthForm`, boutons `lg`, avertissement d'irréversibilité. `fix-4`.
- **L4KT-3** : aucun test de `stale_token` sur une révision (invariant 4, cas 977). Correctif : cas dans
  `l4k-campaign-correction.test.ts` : ouvrir une révision, prendre le jeton, corriger `creators_wanted`, publier avec
  l'ancien jeton, attendre `55000 stale_token`, état et instantané inchangés. `fix-4`.
- **L4KT-4** : marge des quatre éclats e2e (< 7 min 30) non consignée ; relevée au point de mesure de la ligne `C`
  (`cloture.md` étape 3), sans `fix`.

**Avant production**
- L4KT-5 : E1 corrige par `page.request` sans passer par l'écran de la marque : pas de test navigateur du régime annoncé.
- L4KT-6 : seuils 374/375/767/768 × 499/500 px et rétrécissement avec prise en cours non testés en navigateur.
- L4KT-7 : `measured()` fait échouer E1 à 25 s (`l4k-journey.spec.ts:97`) : seuil dur à déplacer en avertissement.
- Attestation I-4 de 0452, 0453, 0454 et de la migration de `fix-3` (voir L4KS-1).
- Veto `expert-conformite-rgpd`.

**Plus tard**
- L4KT-8 : tests de texte source.
- L4KT-9 : révision sur `paused` et valeur revenue à l'instantané non testées.
- L4KT-10 : `campaignRevisedOn` en jour UTC, à écrire dans `modele.md`.
- L4KT-11 : accueil marque avec refus et cloche marque hors e2e.
- L4KT-12 : égalité (`22023 unchanged`) et concurrence non testées.
- L4KT-13 : bande RUCS-4 sur la page conversation.
- L4KT-14 : `modele.md` §2 nomme `0452_campaigns_published_revision.sql` au lieu de
  `0452_campaigns_correction_after_publication.sql`.
- L4KS-2 : la garde `0452:1241-1257` ne vérifie pas `pending_revision_fields`.
- L4KS-3 : un agent peut corriger puis publier seul sa révision (règle de surveillance D60).
- L4KS-4 : publication de révision sans recontrôle RG4 (`0452:911-944`).
- L4KS-5 : borne par compte en mémoire et comptage des fils non lus jusqu'à 20 appels (`attention.ts:93-107`,
  `conversations.ts:232-262`).
- UX : J1, J2, J4 (D58, fondateur) au reliquat ; J3 et J5 corrigés par `fix-2` ; constats mineurs de `ux.md`.
- `18` §10 (Lot 4) : neuf cases non cochées (T5.1, TM3.1, corpus, I-3, I-11, D39, D30, D112, cinq mises en relation),
  à relever avec preuve ou échéance par la clôture.
