# L4K — modèle (arbitrage A, 2026-12-29)
Grilles `architecte`, `expert-cybersecurite` (veto, §1), `expert-database` (§2, §5), `product-owner` (§3, §4).

## 1. P13 : session du backoffice sur téléphone
**Décision.** Mêmes conditions qu'au poste de travail, tenues par le serveur pour **toute** session sans reconnaître
l'appareil : hôte distinct, aal2, borne absolue de 8 h, 30 min d'inactivité, R de moins de
5 min avant la révélation (valider avec les deux acceptations, RG43) et avant toute action B-5. Prendre en charge,
valider sans révélation et refuser restent sans R. Ni largeur, ni `User-Agent`, ni seuil de `small-window.ts` ne
conditionnent une réponse : la vue téléphone masque, elle ne protège pas. Lire un fil reste journalisé (RG56). **Code de 07 : aucun ; 07 ignorée** (note « P13 sans code »). Avis `expert-cybersecurite` : favorable.
Texte pour D58 : « Conditions sur téléphone (P13, L4K) : celles du poste de travail, tenues par le serveur pour toute
session : hôte distinct, second facteur, 8 h au plus, 30 min d'inactivité, réauthentification de moins de 5 min avant
toute révélation et toute action sensible. Le serveur ne reconnaît pas l'appareil ; la vue téléphone n'est pas une
mesure de sécurité. »
**Motif.** Un en-tête est déclaratif : une condition propre au téléphone ne garantirait rien. Plus strict pour tous (R
avant chaque refus) changerait D37 pour un geste qui ne révèle rien. Un appareil perdu est borné par l'inactivité, la
borne absolue et la R de la révélation.

## 2. RG7 en base
**Décision.** Modèle de la **révision** (précédent L2C, `04:1523`, `06:190`) : une campagne publiée ou en pause
**garde son statut** ; ce qui passe « à valider » est sa révision (entrée de file 7) : lecture de l'invariant 1 ;
l'instantané servi reste octet pour octet jusqu'à la décision.

| Régime | Colonnes de `campaigns.campaigns` |
|---|---|
| Immédiat | `applications_close_on` (report seulement), `max_applications` (hausse seulement), `creators_wanted`, `total_budget_minor`, `internal_reference` |
| Re-validation | toute autre colonne éditable et liste : textes, type, produit, dotation, livrables, droits, exclusivité, ciblage, tranche et bornes par créateur (D78), rémunération, devise, dates, « profils vérifiés » |
| Figé | photos (0340 inchangée) |

- **Marque.** Porte `campaigns.save_published_campaign(p_campaign_id uuid, p_changes jsonb)` (propriétaire
  `influx_campaign_definer`), seule écriture sur `published`/`paused` ; `influx_advertiser` reste à `draft`/`rejected`.
  Immédiat : appliqué ; refus `55000` `deadline_brought_forward`, `cap_lowered`, `deadline_after_schedule` (au-delà
  d'une date de l'instantané ou de la ligne). Re-validation : écrit sur la ligne, nom ajouté à `pending_revision_fields
  text[]` (nouvelle), sans effet créateur ; `revision_pending` si une révision est ouverte. Rien : `22023 unchanged`.
- **Envoi.** `submit_own_campaign` recréée à signature égale : depuis `published`/`paused` avec champs en attente et
  sans entrée ouverte, entrée `kind = 'revision'` (nouvelle, défaut `submission`), `revised_fields` ; RG4, RG85
  recontrôlés, statut inchangé. File 7 : « modifié après examen ». Le jeton (`stale_token`) fait porter
  la décision sur la version examinée. Une révision ne se retire pas au Lot 4 ; clôture ou retrait : entrée `withdrawn`.
- **Décision.** Publier : nouvel instantané (forme inchangée), statut gardé, champs en attente vidés. Refuser :
  instantané et statut inchangés, champs gardés.
- **`campaign.updated`** au registre à chaque changement : `regime` (`immediate`, `revalidation`, `published_revision`
  RG103), champs, `actor` (`brand`, `agent`).
- **Agent (RG94).** `correct_campaign_field` s'ouvre à `published`/`paused`, mêmes règles que la marque ; un champ de
  re-validation rejoint une révision (ou celle sous son claim vivant), décidable par lui (D84).
  Intervention (valeurs, motif, nom) et e-mail `corrected` inchangés.
- **Garde (0402).** État constant sur `published`/`paused` admis pour `influx_campaign_definer` et
  `influx_campaign_review_definer` seuls ; `current_snapshot_id` ne change qu'à une publication.
- **Créateur.** Aucune lecture créateur ni automatisme ne lit une colonne de re-validation sur la ligne :
  `visible_campaigns` lit `endsOn` et le secteur dans `payload`, `close_ended_campaigns` l'`endsOn` de l'instantané ;
  01 bascule sur l'instantané toute condition de re-validation des portes (0407, 0418 à 0421, 0431) ;
  0430 (titre de l'e-mail de révélation) rebasculée par 0455 (L4KS-1) : titre de l'instantané courant, nul sans
  instantané.
  `applicationsCloseOn` et `creatorsWanted` viennent de la ligne par un seul assistant
  (`campaigns.served_creator_view`) au fil et à la fiche ; l'instantané stocké n'est jamais réécrit.
- Migration `0452_campaigns_published_revision.sql`, assertions de fin d'état, I-4 (garde, portes, grants).

**Motif.** `pending_review` fermerait candidatures et propositions (`status = 'published'`) et perdrait `paused`.
RG7 ne nomme que le report et la hausse ; aucune valeur non validée n'agit (pause ou clôture restent). RG8 : la
reprise ne montre que la version validée.

## 3. Q12
**Décision.** Prévenus : les créateurs d'une candidature (`creator_application`) non close sur la campagne, **à la
publication** d'une révision dont le `payload`, hors `applicationsCloseOn` et `creatorsWanted`, diffère du précédent.
Un changement interne seul (D78) ne prévient personne. Canal : e-mail
`introduction.campaign_revised` mis en file par `matching.queue_introduction_email`, dans la langue du destinataire
(RG101) : « La campagne de votre candidature {référence} a été modifiée le {date} ; elle reste en cours, vous pouvez
la relire et la retirer sur INFLUXX. » Ni titre, ni texte, ni champ, ni montant. Ligne C8 « Campagne modifiée le {date} » : date de la dernière ligne `campaign_revised` de
`matching.introduction_emails` pour la candidature (`campaignRevisedOn`). Retrait : celui de L4B, inchangé, seul geste.
**Motif.** RG7 ; D78 : prévenir d'un changement invisible trahirait un champ interne ; à l'envoi, il pourrait être refusé.

## 4. Accueils et cloche
**Décision.** `GET /v1/me/attention` (membres, `no-store`) : comptes lus sous les droits du compte (RLS), sans porte
nouvelle ; `{ items: [{ kind, count }], total }`, zéros omis.

| `kind` | Marque | Créateur | Lien |
|---|---|---|---|
| `introductions_to_accept` : validée par INFLUXX, son acceptation attendue | oui | oui | mises en relation |
| `unread_conversations` : fils avec non lu (commun ou aparté) | oui | oui | messagerie |
| `campaigns_rejected` : campagne `rejected` | oui | non | ses campagnes |
| `revisions_rejected` : dernière révision refusée, rien de renvoyé | oui | non | ses campagnes |

Accueils M1 et C1 : bloc « À traiter » en tête, une ligne par élément, **absent** à `total = 0` ; lignes actuelles du
créateur (badge réseau, chiffres anciens) inchangées, hors cloche. Cloche (§6.5) : `total`, sans pastille à zéro, menu
des mêmes lignes ; lue à la navigation et au retour du focus, sans sondage. Exclus : texte de message, alias, nom,
montant, compteur de vues, attente d'INFLUXX.
**Motif.** `17` M1, C1, §6.5 : chaque élément attend un geste du compte ; un compte sans libellé ne révèle rien (D45).

## 5. RG54
**Décision.** `open_member_introduction` garde sa signature. Pour `brand_contact_request` seulement, elle écrit à
l'INSERT `source_search_query_id` = la recherche la plus récente **du même compte** (`advertiser`,
`advertiser_anonymous`, `served`) dont `search.search_impressions` contient le créateur demandé ; sinon NULL, sans
refus ni message. Aucune valeur du client lue ; front, contrat, route inchangés. Écrite une fois (0401). Filtres : ceux
de la ligne de `search_queries`, gardée jusqu'à l'effacement du compte. Jamais servi au créateur ni à la marque. Migration `0453` : grants de colonnes et politiques au propriétaire de la porte ; I-4.
**Motif.** Un identifiant venu du client se falsifie ; l'impression prouve que la marque a vu ce créateur dans cette
recherche, y compris pour une demande partie d'une sélection (D11).

## 6. Routes, erreurs, e-mails, fichiers
**Décision.** `PATCH /v1/me/campaigns/:id` aiguille vers la porte sur `published`/`paused`, répond
`{ campaign, regime: { immediate, revalidation } }` ; `POST …/:id/submit` envoie la révision ;
`POST /v1/bo/campaigns/:id/corrections` ouvert aux deux statuts ; 409 : refus de §2, `nothing_to_submit`,
`campaign_not_editable`. `GET /v1/me/attention`. Débits des lectures et écritures membre existantes. `campaign.decision` gagne `revision_published` et
`revision_rejected` (« reste en ligne dans sa version précédente ») ; `introduction.campaign_revised` (FR/EN, D69).
Champs immédiats listés dans `contracts/src/campaign.ts`, comparés à 0452 par un test de 02.
Fichiers (hors tests et libellés) : 02 `campaigns/routes.ts`, `campaigns/repository.ts`, `contracts/src/campaign.ts`,
`campaign-record-routes.ts`, `campaign-decision-email.ts`, `introduction-email.ts` ; 03 `CampaignFormScreen.tsx`,
`CampaignStatusText.tsx`, `campaign-regime.ts` (nouveau, régime annoncé avant l'envoi), `campaign-record-view.ts`,
`campaign-record-page-view.ts` ; 04 `introductions/attention.ts` (nouveau), `member-reads.ts` (`campaignRevisedOn`),
`conversations/repository.ts`, `contracts/src/introductions.ts`, `server.ts` ; 05 `member-home-view.ts`,
`MemberShell.tsx`, `AttentionBell.tsx`, `use-attention.ts`, `applications-view.ts` (C8) ; 06 `0453`, son test,
`case-floors.ts` ; 07 ignorée ; 08, 09 selon B (`small-window.ts`, `Shell.tsx`, pages file 8 et `conversations/[id]`).
**Motif.** Aucun commit au-delà de six fichiers : nulle scission.

## 7. Questions pour F
**Décision.** Aucune.
**Motif.** P13 reprend D12, D37, D58 ; RG7 et Q12 suivent la réponse du 2026-11-13 et D78 ; avancer ou baisser se
refuse sans perte ; aucun invariant du fondateur touché.
