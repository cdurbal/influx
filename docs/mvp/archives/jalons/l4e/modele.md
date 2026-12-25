# L4E — modèle (A, 2026-12-25)
Fait foi pour les noms. Suit les recommandations de `F.md` (Q1, Q2). Aucun montant, aucun droit de table à `influx_agent`.

## 1. Retrait (RG63)
**Décision.** Porte distincte `matching.withdraw_proposal(p_introduction_id uuid, p_reason text) → jsonb` (`influx_intro_owner`, EXECUTE agent, admin `aal2`) : motif rogné 10 à 1 000 (22023 `reason`) ; P0002 inconnue, hors `influx_proposal`, masquée, agent non responsable ; 55000 `introduction_state` si révélée ou non `approved`. Écrit `withdrawn` et `withdrawn_at`, `withdrawn_by_account_id`, `withdrawal_reason` (neuves, ensemble, écriture unique, `withdrawn_by_side` nul) ; transition agent `requires_reason`. Registre `introduction.withdrawn {from_status}`. `withdraw_introduction(uuid)` : corps intact, EXECUTE retiré à agent et admin ; L4A-T7 et voisins (`matching-intro-open` l. 1676-1730) passent à la porte neuve. Lecteurs : `introduction_review_context` redéfinie (`revealed`, `withdrawal`, `renewal`), sans GRANT ; membres : `withdrawn_by_influx` inchangé, aucun e-mail.
**Motif.** Plus de retrait sans motif ; chemin membre intact ; 404 et 409 distincts.

## 2. Renouvellement (RG64)
**Décision.** Table `matching.proposal_renewals` (introduction refusée, campagne, créateur, motif 10 à 1 000, admin, date ; `consumed_by_introduction_id` unique, `consumed_at`) : une vivante par (campagne, créateur), RLS, `influx_intro_owner` seul. Porte `matching.authorise_proposal_renewal(p_introduction_id, p_reason)` : admin `aal2` (agent 42501) ; cible `declined_by_party` sur campagne, non masquée (P0002) ; 55000 si autorisation vivante ou introduction active. Registre neuf `introduction.renewal_authorised {renewal_id}`. `open_proposal_batch` : `declined_on_campaign` épargne l'autorisation vivante, consommée à l'insertion (`renewal_id` dans `introduction.created`). D84 : un admin seul, sans pair.
**Motif.** Preuve lisible seule ; l'agent reste l'auteur (RG57).

## 3. Motif personnalisé (RG54), modèles, contexte
**Décision.** `open_introduction` recréée avec `p_creator_reasons jsonb default null` en dernier (membre : nul) ; `open_proposal_batch` : objet {créateur : texte}, clés de la liste, 10 à 1 000, sinon 22023 ; motif commun exigé ; registre sans texte. Modèles : reportés (Q1). 01 livre `matching.proposal_context(p_campaign_id)` : titre, référence, état, marque, `brand_held`, `per_batch`, `per_day`, `remaining_today` en base ; jamais un budget.
**Motif.** `origin_reason` est immuable ; plafonds, causes et ordre recopiés.

## 4. G4 à G6
**Décision.** Helper `matching.creator_proposal_facts(uuid[], uuid)` (`influx_intro_owner`, EXECUTE `influx_agent_search_definer` seul, une ligne par id) : G4 ouvertes = `pending_review`, `in_review`, `approved` non révélées ; G5 une `influx_proposal` sur la campagne, tout statut ; G6 aucune `influx_proposal` ; plus le refus sur la campagne (id, référence, date, autorisé). Porte vivante `0329:433-580`, recopiée : `G4` entier 0 à 50 (au plus), `G5` booléen (22023 sans campagne), `G6` `true` ; moteur et ordre sans eux, filtre avant le compte ; journal entier ; ligne + `proposal`.
**Motif.** Révélée, elle reste `approved` : G4 serait un historique.

## 5. File 9
**Décision.** Motif `proposed`, colonne `proposal_batch_id` (ssi `proposed`) ; la porte à six motifs reste. Porte `search.close_team_selection_request_by_proposal(p_request_id, p_batch_id)` : refus de `lock_held_team_selection_request`, 55000 `no_campaign`, 22023 `batch` sauf ≥ 1 introduction du lot, de l'appelant, sur la campagne, créée après la demande (`matching.proposal_batch_count`, même droit qu'au §4). Registre `{reason_code, proposal_batch_id}`. Aucune pré-sélection.
**Motif.** Aucun autre lot ; RG61 ne la demande pas ; l'agent choisit (RG53).

## 6. API (`backoffice/proposals-routes.ts`, `no-store`)
**Décision.**
- `GET /v1/bo/campaigns/:id/proposal-context` → campagne, `disabledReason` (`campaign_not_published`, `brand_held`, `daily_cap_reached`), `caps`.
- `POST /v1/bo/proposals {campaignId, creatorIds, reason, personalReasons?}` → `{proposalBatchId, created[{introductionId, reference, alias}], failures[{alias, cause, replayable}]}` ; 400 (chemin ; `creatorIds`/`proposal_batch_cap` après commit) ; 404 ; 409 campagne, marque ; 503.
- `POST /v1/bo/introductions/:id/withdraw {reason}`, `…/:id/renewal {reason}` : 404 (agent compris), 409.
- `POST /v1/bo/team-selection/entries/:id/close-with-proposal {proposalBatchId}` → `{closedAt, next}`.
- G4 à G6, `proposal` dans `/v1/bo/creator-search`.
Messages : RG60 mot pour mot ; `declined_on_campaign` « Une proposition de {créateur} a été refusée sur cette campagne. Un administrateur peut autoriser un renouvellement. » ; `conflict_of_interest` « Vous suivez le compte de {créateur} : un autre commercial doit le proposer. ».
**Motif.** Causes et plafonds en base seulement.

## 7. Écrans
**Décision.** Fiche de campagne publiée : « Proposer des créateurs » (`compatibleHref`) ; sinon désactivé, `campaignNotPublished`. File 9 : même bouton (`&demande=`), clôture auto dès un envoi, annoncée au panneau. Sans campagne : aucune case. Case en tête de carte (D111), hors photo ; non cochable avec phrase : paire bloquée, refus non autorisé. « Voir les N » : chaque référence ouvre sa fiche (EC-L4E-A-1). Retrait, autorisation : fiche de mise en relation.
**Motif.** Aucun écran de lot (RG59).

## 8. D78
**Décision.** Une ligne d'écart dans `13` RG61, CA35, `17b` §3.2.
**Motif.** Ni tarif, ni budget, ni rémunération.

## 9. Migrations
**Décision.** 01 `0431`, 02 `0432`, à recontrôler (sinon suivant libre, `EC`). Signalés I-4 (`03`). `security-reviewed:` à la revue.
**Motif.** `main` s'arrête à `0430` ; Lot 6.1 renumérote.
