# L4A — Modèle du cycle de mise en relation (arbitrage)

> 2026-12-19 · `architecte`, grilles `expert-database`, `product-owner` (§4) · skill `supabase-schema`. Fait foi pour
> L4A-01 à 12 ; `03`, `04`, `11`, `13` s'amendent là où il s'en écarte. Ne touche ni `CLAUDE.md` §2, ni D45 à D47, ni D78.

## 1. Numéros (P1)

**Décision.** `0401` mises en relation, listes A et B, transitions, file · `0402` soumissions, brouillons, plafonds ·
`0403` affaires · `0404` conversations · `0405` messages par canal · `0406` e-mails · `0407` ouverture, retrait ·
`0408` acceptation, refus de partie, révélation · `0409` verrou · `0410` validation, refus, réattribution · `0411`
export, effacement. Sans suffixe. L4G à L4J prennent `0412` et suivants à l'écriture, sans réservation. `04` §11.2 :
renvoi ce jour, lignes réécrites par L4A-01.
**Motif.** Un numéro est un ordre d'application (EC-37) ; la révélation écrit affaire, conversation et e-mails.

## 2. `introductions`, file et verrou

**Décision.**
- Verrou (motif `0215`) : `claimed_by_agent_id` ; `claimed_at`, première prise, écrit une fois (`seconds_to_claim`) ;
  `claim_expires_at` = prise + `claim_expiry_minutes`. Prise par `UPDATE` conditionnel (libre ou expiré) ; reprise
  d'un expiré : `introduction.claim_expired` d'abord ; rendre la main : `claim_expires_at = now()`, état `in_review`
  gardé ; libération forcée par un admin, motif `claim_release_reasons`. Aucune tâche du worker. Contraintes : verrou
  non nul en `in_review`, responsable non nul en `approved`.
- Proposition INFLUXX : `sla_due_at` nul (`check ((origin = 'influx_proposal') = (sla_due_at is null))`), née
  `approved`, responsable = l'auteur, hors file 8. Sinon `sla_due_at` = `backoffice.business_deadline()` à la création,
  stocké.
- File `introductions` (motif `0325`) : prise 240 min, décision 480 (D39), escalade 480 min après l'échéance (J+1,
  `13` RG99), `is_provisional = false` ; hors délai, l'entrée reste (D49).
- `ownership_assignments` : FK `introduction_id` en `0401`, `deal_id` en `0403`, écrites par `influx_intro_owner` seul.
- Codes : les 18 `introduction.*` en `0401` ; `conversation.*` du cycle (ouverture, pause, reprise, clôture,
  réouverture, archivage, arrivée et départ d'agent) en `0404` ; les autres avec leur jalon.
- Réattribution (`13` RG47) : après révélation, la même transaction déplace aussi l'affaire et son affectation, ajoute
  le nouveau responsable comme participant, `agent.owner_changed` dans les trois canaux (`12` RG10, `13` RG48).

**Motif.** Verrou des Lots 2 et 3 ; un délai factice sur une proposition fausserait D39.

## 3. Lecture membre et agent

**Décision.** Aucun `SELECT` de table des membres sur `introductions`, ses transitions, ses e-mails,
`ownership_assignments`. Projection `matching.read_own_introductions()` (`SECURITY DEFINER`, `influx_intro_owner`,
`EXECUTE` aux deux rôles membres) : identifiant, référence après révélation, origine, campagne, son côté, sa soumission,
son acceptation, état `13` RG100 replié par RG101, dates. Filtre C(18) : la partie visée ne voit rien avant `approved`,
ni refus A, ni retrait d'un membre. Jamais le compte de l'autre partie (T1-R : alias servi, L4B), son acceptation, son
refus B, le verrou, le commentaire, ni un sous-motif d'expiration qui la décrit (rendus : `campaign_closed`,
`application_deadline_passed`). Sa soumission : à l'invitation seulement, lecture filtrée de L4D. Soumissions,
brouillons : RLS à l'auteur. Agents, admins : `SELECT` RLS en `aal2` des colonnes de file ; identités et textes par la
prise (`0409`), qui écrit `introduction.reviewed`. `03` C(21c) amendé par L4A-01.
**Motif.** Une sortie unique pour écran, API et export (§11) : T1-R et C(18) se prouvent sur elle.

## 4. L'autre partie s'exprime (P4)

**Décision.** `open_introduction` lit d'abord la mise en relation active du triplet, ligne verrouillée :
- en file : la soumission s'y rattache (`unique (introduction_id, kind)`) et vaut **acceptation** de son auteur, avec
  sa version de CGU ; `sla_due_at` inchangé ; réponse identique à une création ; la validation suit RG43 (§7) ;
- `approved` non révélée : rattachement **sans** acceptation ; réponse = l'état déjà visible de l'appelant ;
- révélée : rien n'est écrit, réponse = état ouvert ; même partie deux fois : refus générique, rien n'est écrit.

**Motif.** Une paire, une mise en relation (D45) ; RG43 n'a d'objet que par le premier cas ; seul l'écran RG72 accepte
une invitation (C(21c)). Chaque déposant n'apprend que son acte.

**Rattaché en file (L4AS-1, décision du fondateur du 2026-12-21, `0412`).** Il lit la mise en relation comme son
initiateur :
- a1 : l'origine de sa propre soumission ; un refus A se lit `rejected` avec le motif neutre de sa liste
  (`not_retained`, `application_not_retained`, aussi offerts à l'agent pour un initiateur), jamais le vrai motif ;
  à l'export, son `introduction.party_accepted` du rattachement est servi `introduction.created` (registre inchangé) ;
- b : l'e-mail `rejection_motivated` lui part aussi ;
- c : risque accepté, le retrait par l'initiateur reste pour lui un `closed` neutre.

## 5. Fonctions du cycle (P3)

**Décision.** C(21a) à C(21d) confirmées ; `13` Q5 et `11` Q1 closes ce jour. Suspension : `identity.accounts.status =
'active'` sous verrou, appelant et autre partie ; pas d'`influx.is_suspended()`. CGU : l'appelant transmet la version
affichée, qui doit être celle en vigueur pour son `preferred_language`, sinon `en` (règle `0122`), sinon refus
`stale_terms` ; chaque acceptation écrit `identity.terms_acceptances` (`introduction_screen`, FK en `0401`).
**Motif.** RG68 nomme le texte vu, dans sa langue ; un second prédicat de suspension divergerait.

## 6. Aucun tarif (D78)

**Décision.** `proposed_amount_minor` et `proposed_currency` retirés des soumissions et brouillons ; aucune colonne de
montant ou budget dans le cycle. Affaire née `open` en `0408`, montants et devise nuls ; `commission_rates` vide, non lu.
**Motif.** `CLAUDE.md` §2, D48, D78 ; la saisie est au commercial (Lot 5).

## 7. Validation qui révèle (RG43, RG44)

**Décision.** `approve_introduction(p_introduction_id, p_session_id, p_confirm_reveal)`. Une acceptation manque :
validation, invitation, rien n'est révélé. Deux acceptations sans confirmation : `55000`
`reveal_confirmation_required`, rien n'est écrit. Avec : même agent titulaire du verrou,
`identity.assert_fresh_second_factor(p_session_id)`, puis `reveal_identity()` ; `introduction.approved` porte
`{reveal_confirmed, second_factor_at}`. Aucun pair (D84).
**Motif.** RG43 exige un geste explicite et un facteur frais ; D84 exclut la double validation métier.

## 8. Conversations (P2, D112)

**Décision.** `kind ('introduction', 'direct')` sans défaut ; `conversations_kind_is_anchored` ; un `direct` non clos par
membre (index unique partiel) ; `open_direct()` en L4J. `assert_message_writable()`, `on_message_inserted()` :
`SECURITY DEFINER`, `influx_intro_owner`, aucun `EXECUTE`, par déclencheur. Seule `reveal_identity()` ouvre : trois
participants d'origine (`12` RG2), un message système `conversation.opened` dans `common`, rien dans les canaux privés.
Agents avant L4G : `SELECT` en `aal2` des conversations et participants, sans contenu ; rien sur `messages` ni les
lectures ; ni message, ni pause, ni clôture.
**Motif.** Aucune lecture d'agent sans journal (L4G) ; les apartés s'annoncent dans les CGU seulement (D112).

## 9. Plafonds

**Décision.** Clés entières de `operational_settings` (liste fermée recréée en `0402`, motif `0314`), valeurs D113 :
`application_max_active_per_creator` 10, `application_max_new_per_creator_24h` 5,
`application_max_per_creator_campaign` 2, `application_max_active_per_campaign` 30 (si `max_applications` est nul),
`proposal_max_creators_per_batch` 20, `proposal_max_per_agent_day` 60. Une active par créateur et campagne : l'index de
paire. Compteurs (`application_quotas`, `campaigns.active_applications_count`, `proposal_quotas`) par `UPDATE`
conditionnel sous verrou de ligne, jamais un `count(*)` préalable ; P2 glissant : `recent_submitted_at timestamptz[]`
élagué à 24 h dans le même `UPDATE` (`applications_today_count`, `counted_on`, `max_active_applications` abandonnés).
Seconde chance : `attempt_no in (1, 2)` unique par créateur et campagne, après un refus `is_correctable`, campagne
ouverte (RG67). Proposition jamais comptée (RG70). Plafond atteint : refus rendu en résultat, transaction validée,
`introduction.cap_reached` `{cap_key}`. Plafond par marque (P5) : en L4B.
**Motif.** Un compteur verrouillé tient sous requêtes simultanées ; une clé par valeur garde le contrôle d'étendue.

## 10. E-mails

**Décision.** Aide interne (`0406`) : `introduction_emails` (`queued`) et `leads.outbox_events` ensemble ;
`brevo_transactional`, `event_type` = code de l'acte causant (`introduction.approved`, `.identity_revealed`,
`.rejected`, `.party_declined`, `.expired`, `.reminder_sent`), `subject_key = 'account:<id>'`, charge
`{event_id, introduction_id, account_id, email_code, locale}`, `email_code = 'introduction.' || email_kind`. Clé :
`introduction.email:<introduction_id>:<email_kind>:<destinataire>[:<stage>]`. Avant L4D, rien ne rend ces lignes : le
worker les échoue (« e-mail non pris en charge », aucun appel) ; L4D ne rejoue pas l'antérieur ; journal `queued`.
**Motif.** Les deux lignes ou aucune ; rejeu inoffensif ; `leads` intact avant L4D.

## 11. Export et effacement

**Décision.** Export : la projection du §3, ses soumissions et brouillons, les messages de ses canaux ; au journal, ses
actes et ceux d'INFLUXX qu'il lit déjà ; jamais `claimed`, `claim_*`, `reviewed`, ni l'acceptation, le refus B ou le
motif de l'autre, ni une demande non validée qui le visait (`04` §9 amendé par L4A-11). Effacement en cours de cycle
(`influx_privacy_definer`) : brouillons supprimés ; textes de soumission vidés (`erased_at`) ; active → `expired`
(`creator_unavailable` ou `advertiser_suspended`), clôture neutre à l'autre partie si elle la voyait ; révélée gardée
sous pseudonyme avec affaire, registre, messages ; conversation close `compte_supprime` (`party.account_deleted`).
**Motif.** L'accès ne révèle pas ce que D45 et C(18) cachent ; ce qui est révélé le reste (`13` RG75).

## 12. Avis de sécurité (L4A-S)

> 2026-12-19 · `expert-cybersecurite` : **accordé sous conditions**. Test `x` : `db-tests/x.test.ts`.

1. Accordé si les déclencheurs testent la participation avant tout état (RLS après `before`), `created_at` non insérable (05, `messaging-channels`).
2. Accordé si, sans second propriétaire (l'approbation partage celui de la révélation) : droits en colonnes, attendus T2 exacts, rien sur `commission_rates` ni `UPDATE` sur `identity.accounts` (`for share` délégué à `influx_identity_definer`) ; portes d'agent : rôle et `aal2` de session (01, `t2-rls-matrix`).
3. Accordé si l'appelant pose le marqueur avant l'appel, `reveal_identity()` le vide en sortie et seules ses deux appelantes la citent. Inutile à un membre : sans `EXECUTE`, marqueur écrasé, état relu (08, `matching-intro-reveal`).
4. Accordé si, avant `approved`, la projection ne sert ni `created_at`, ni `sla_due_at`, ni l'origine d'autrui, ni `in_review` ; dates : ses actes ; même erreur pour inconnue, étrangère ou invisible (08, `matching-intro-read`).
5. Accordé si création et rattachement rendent mêmes forme et valeurs, tout refus jugé avant la lecture du triplet. Durée : un essai par triplet, accepté (07, `matching-intro-open`).
6. Accordé si l'échange direct refuse, avant les sorties `system` et `agent`, `common`, l'aparté de l'autre rôle et tout autre membre ; curseur d'aparté à son titulaire (04, 05, `messaging-channels`).
7. Accordé si un refus se journalise au plus une fois par compte et code sur la fenêtre de P2, en identifiants et codes ; exceptions à texte constant (D60) ; aucun motif de refus générique exporté (07 puis 11, `matching-intro-open`).
8. Pour `04` §12.1 point 7 et `03` P7 (01, puis 02 à 10) : « Lot 4 (avis L4A-S) : fonctions de `0401` à `0410`, déclencheurs sans `EXECUTE`, `reveal_identity()` sans `GRANT` → `influx_intro_owner` ; verrou des comptes → `influx_identity_definer` ; `0411` → `influx_privacy_definer`. Aucune opération élevée. »
