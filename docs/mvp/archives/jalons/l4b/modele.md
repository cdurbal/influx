# L4B — Formes de base et d'API (arbitrage)

> 2026-12-22 · `architecte`, grille `product-owner`. Fait foi pour L4B-01 à 09 ; `10`, `11`, `13` et l'annexe
> s'amendent là où il s'en écarte. De L4A, seule `open_member_introduction` est remplacée.

## 1. P5
**Décision.** Clé `contact_request_max_active_per_advertiser` = 10 (liste fermée recréée). Compteur
`matching.contact_request_quotas` (marque, `active_count ≥ 0`), repris de l'existant. Compte une `brand_contact_request`
née en file, tant qu'elle est en file ou validée non révélée ; refus, retrait, expiration, révélation rendent la place.
Nouveau déclencheur `count_contact_request()` (`count_application()` intacte) : `UPDATE` conditionnel sous verrou,
sinon 23514 `contact_request_cap_reached`, clé en DETAIL. `0418` remplace `open_member_introduction` : P5 jugé après
l'appelant, avant la cible, et l'exception du déclencheur rendue `cap_reached` (journal existant, une fois par 24 h) ;
vitrine non publiée : `caller_unavailable`. Rattachement et proposition : jamais comptés (voir §10).
**Motif.** Symétrique de P1 ; `cap_reached` ne dit rien du créateur.

## 2. Compteurs
**Décision.** `matching.read_own_counters()`, sans argument, compte de session, `EXECUTE` aux deux rôles membres :
lignes `(cap_key, used, cap, releases_at)` ; créateur P1 et P2 (`releases_at` = plus ancienne + 24 h, plafond
atteint), marque P5. Jamais P3 ni P4. Autre rôle : aucun `EXECUTE`, l'API répond comme une route absente.
**Motif.** Sans identifiant, rien à deviner (L4B-T2).

## 3. Brouillons
**Décision.** Inactivité lue sur `updated_at` (déclencheur, non inscriptible), pas d'`expires_at` ; clé
`application_draft_retention_days` = 30. Tâche quotidienne `application_draft_purge`, motif
`ops.close_ended_campaigns` : campagne `closed`, `rejected` ou effacée (pas `paused`), ou inactif. Journal : la ligne
`elevated.maintenance.run_periodic` et ses comptes, aucun identifiant. Écriture et lecture par
`save_application_draft`, `read_application_draft` (`0418`, `influx_intro_owner`) : campagne ouverte au candidat, sinon
refus d'inconnu ; `INSERT` et `UPDATE` directs du créateur retirés (`SELECT`, `DELETE` gardés).
**Motif.** Une valeur, une source ; la route filtre (EC-L4A-02-6).

## 4. Projection
**Décision.** Enveloppe `matching.read_own_introduction_cards(p_introduction_id)` (`0419`) : lignes et erreurs de
`read_own_introductions()`, plus `creator_alias` (côté marque), `campaign_title` (instantané publié courant) et
`brand_name` (`legal_name`, côté créateur), quel que soit l'état de campagne ou de publication ; nul si effacé.
`introductions_of()` et l'export inchangés.
**Motif.** Aucune ligne ajoutée : C(18) reste prouvé sur L4A.

## 5. RG65, RG8
**Décision.** `search.visible_campaigns` (`0419`) : `applications_closed` aussi quand
`active_applications_count ≥ coalesce(max_applications, clé P3)` (droits en colonnes et clé à son propriétaire) ;
grisée sans bouton ni fiche, porte refusée. `search.read_open_campaign` sert en plus, au seul candidat (helper de
`influx_intro_owner` : sa candidature en file, validée ou ouverte), une campagne `published` ou `paused` hors de la
porte ouverte, hors blocage, lecture seule, `paused` servi. Le fil n'en montre aucune `paused`.
**Motif.** Un prédicat, trois portes. EC-L4B-A-1 : pleine, grisée tant qu'elle l'est (une place rendue la rouvre),
sortie par la fenêtre de date ; les 7 jours de RG26 attendent un horodatage.

## 6. État de paire (RG53)
**Décision.** `matching.read_pair_state(p_creator_alias)`, marque : `brand_unpublished` > `open` (révélée, son id) >
`requested` (sa soumission active, toute campagne, sa date) > `available`. L'alias se résout sans condition ; tout le reste,
inconnu, bloqué, candidature de l'autre : `available`.
**Motif.** Ne lit que les actes de la marque.

## 7. Routes
**Décision.** `POST /v1/me/contact-requests` `{creatorAliases[1..25], campaignId?, pitch, formats?, termsVersionId}` ;
`POST /v1/me/applications` `{campaignId, pitch, concept?, acceptsGift, availableOnPeriod, formats, termsVersionId}`
(brouillon supprimé si `submitted`) ; `GET /v1/me/introductions[/:id]` (le §4), `POST …/:id/withdraw` ;
`GET /v1/me/counters` ; `GET|PUT|DELETE /v1/me/application-drafts/:campaignId` (`PUT` rend `{savedAt, signals}`) ;
`GET /v1/me/contact-requests/pair/:alias`. Bornes de la base (motif 120 à 2 000). 200 `{state, introductionId?,
capKey?}`, par alias pour la demande ; refus fusionnés : 200 `unavailable` ; identifiant inconnu, d'autrui ou
invisible, autre rôle : 404 `not_found`, un corps ; `stale_terms` : 409 ; schéma : 400. Signaux : `memberMessageSignals()`
de `entry-alerts.ts` sur `pitch`, `concept`, rendus `{field, kinds}` à l'auteur, jamais stockés ni journalisés.
**Motif.** T14.3 et T14.4 ; RG51 recalculé à la lecture en L4C.

## 8. EC-L4B-2
**Décision.** Possible tel quel : une transaction et un appel de porte par alias, résultats par alias, P5 à chacun.
03 et 05 le livrent. EC-L4B-A-2 : RG54 (`source_search_query_id`) n'entre pas par la porte ; remis à sa prochaine
signature.
**Motif.** La porte prend un alias ; rien n'est à réécrire.

## 9. Marge e2e
**Décision.** Run 50920344427 (2026-12-21) : 4:26, 5:02, 4:33 ; marge 148 s (précédent : 85 s). Pas de quatrième
éclat ; remesurer à chaque ouverture, sous 70 s il s'ajoute.
**Motif.** 20 s de L4B tiennent.

## 10. Rattachement (L4BS-1, L4BS-2)
**Décision** (fondateur, 2026-12-22 : (a) étendue, ≈ 2 j). `0420` :
1. Rattaché en file, l'auteur prend sa place : `count_application` et `count_contact_request` comptent aussi le côté
   accepté en file (seul le rattachement l'écrit), même `UPDATE` conditionnel sous verrou, déclenchés aussi par
   `*_accepted_at`, P2 daté de `now()` ; rendue en sortie de file. 23514 → `cap_reached` ou `campaign_full`, rien
   d'écrit. Après validation : jamais compté. Le commercial : une entrée, deux soumissions (RG43).
2. `withdrawn_by_side` : non nul ssi `withdrawn` hors proposition (CHECK), écrite une fois (déclencheur neuf, 55000
   `introduction_write_once`), reprise : initiateur. `withdraw_introduction` ouvre au rattaché en file (acteur
   `initiator`) et ferme, `side` au journal. `introductions_of` : `withdrawn` à qui a retiré, `closed` neutre à l'autre
   (comme une expiration `creator_unavailable`).
3. P4 (porte, `check_submission_write`) ignore une candidature dont la mise en relation est `withdrawn` avec
   `withdrawn_by_side = 'advertiser'` ; la seconde comptée suit un refus A corrigible de la première ;
   `attempt_no` = rang (CHECK `≥ 1`, unique) ; `own_submission.counts_as_attempt` pour `member-reads.ts`.
4. `fix-3` : six fonctions à signature égale (porte, retrait, deux comptes, `introductions_of`,
   `check_submission_write`) ; P1, P3, P5 recomptés. Inversés : L4B-T1 l. 679-727, tout attendu de place absente ou de
   404 du rattaché. Ajoutés : T14 « rattaché » (deux côtés), L4BS-2, course au plafond. Écrans inchangés.
**Motif.** Même réponse, compteur et retrait, que l'autre ait déposé ou non (C(18)) ; RG76. Retirer sa seule soumission :
acceptation écrite une fois, RG43 révélerait sans elle. (b) : contre RG43 et l'index de paire. `expert-cybersecurite` :
L4BS-1 levé à la relecture de `fix-3` ; à surveiller : `closed` à l'initiateur, reprise après retrait (≈ c).
