# L4D — modèle (ligne A, `architecte`, 2026-12-23)

## 1. Invitation
**Décision.** Porte `matching.read_invitation(id)` (DEFINER `influx_intro_owner`, EXECUTE annonceur et créateur) : partie d'une mise en relation `approved` (l'initiateur aux CGU périmées compris, RG68), sinon 42501 `introduction_forbidden`. Sert : référence ; prénom du commercial propriétaire ; titre, livrables, période (aucun montant) ; l'autre partie selon RG61 (marque : alias et ligne publique ; créateur : raison sociale, secteur, taille) ; motif = texte de l'initiateur, cité et attribué (`pitch` de sa soumission, `origin_reason` d'une proposition) ; échéance (§4) ; id, version et date des CGU en vigueur dans sa langue. Ni id de compte de l'autre partie ni champ de coordonnée, même nul.
**Motif.** `13` RG69 n° 1 à 5, 8, 10 ; `17` §7.2 (« cité tel quel ») ; D78, D128. La reformulation (D128) exige une colonne, un champ du dialogue de L4C et un paramètre d'`approve_introduction` : ligne `F`. Le filtre d'un motif chargé d'une coordonnée reste la validation du commercial.

## 2. Acceptation
**Décision.** Porte `matching.accept_introduction(id, confirmed boolean, terms_version_id uuid)` : `confirmed` vrai, sinon 22023 `acceptance_not_confirmed` ; version différente de celle en vigueur, 55000 `stale_terms` ; puis appel inchangé de `record_introduction_acceptance`. La route n'appelle que cette porte ; la révocation de l'EXECUTE direct est laissée à la revue (tests 0408).
**Motif.** RG70, RG68, L4AS-4 : contrôle serveur sans réécrire 0408.

## 3. Profil révélé
**Décision.** Porte `matching.read_revealed_party(id)` (DEFINER) sur une politique SELECT propre à son rôle propriétaire, dont le prédicat exige une mise en relation `identity_revealed_at is not null` entre `influx.current_account_id()` et le compte lu. Marque : `creator_social_accounts` (pseudo, handle, URL, chiffres, `figures_source`, `figures_measured_at`). Créateur : `advertiser_contact_details.contact_first_name` seul. Jamais `contact_email`, `contact_phone`, `contact_url`, ni `creator_identities`. Aucun GRANT à `influx_advertiser` sur `profiles.creator_%`.
**Motif.** RG76, RG77, D46 ; `10` RG79 ; T1-R de 0217 inchangé.

## 4. Délais
**Décision.** Clés `introduction_acceptance_days` (7) et `introduction_reminder_days` ([3, 6]) dans `backoffice.operational_settings`, chacune sa CHECK. Départ d'une partie = `created_at` de sa ligne `invitation`, à défaut `decided_at`. Silencieuse = sans acceptation valide. Relance par palier, unique par sa clé ; expiration quand une silencieuse atteint départ + 7 j : cause objective vraie à cet instant (`campaign_closed`, `advertiser_suspended`, `creator_unavailable`), sinon `no_advertiser_answer`, `no_creator_answer`, `no_answer_both_parties`. `expiry_neutral` aux deux. Portes du modèle `ops.purge_application_drafts` (nouvelle valeur `ops.periodic_task`, EXECUTE `influx_worker`), horloge `now()`.
**Motif.** RG95, RG111 ; aucune colonne d'invitation (0406 porte le départ).

## 5. A4 et A8
**Décision.** AL6 (A4) et AL10 (A8) en alertes d'état, comme AL1, AL3, AL25 : lignes `alert_definitions`, compteur DEFINER lu par agent et admin en aal2. AL6 → `owner_agent`, causes J+3 et J+6, tombe à la réponse ou à l'expiration. AL10 → `owner_agent` et `admin` : `reveal_confirmation` `failed`, jusqu'à un envoi réussi (Lot 5). Affichage : `alerts.ts`.
**Motif.** `alert_instances` n'existe pas ; écart de nature à `15` §F.

## 6. E-mails
**Décision.** Rendu par le worker, une clé `intro.<kind>` FR/EN, contexte par `matching.introduction_email_context(outbox_event_id)` (EXECUTE `influx_worker`). Confirmation : RG78 exact (référence, date et fuseau, noms : marque et pseudonyme du créateur, commercial et adresse INFLUXX, campagne, CGU et date propres au destinataire) ; jamais coordonnée, montant, extrait. Lien : page de détail (§8), jamais un fil avant L4F. `complete_outbox_attempt` (nouvelle version) route les clés `introduction.email:` vers `matching.record_introduction_email_outcome` (EXECUTE `influx_leads_definer`) : `sent` et `messageId`, ou `failed` ; jamais `transactional_sends`. EC-L4B-1 : valeur `acknowledgement` (migration seule), file à chaque dépôt par déclencheur sur `interest_submissions` (`queue_introduction_email` recréée à signature égale, `introduction.created`).
**Motif.** RG78, RG93, `16` §K ; un seul journal par mise en relation (`04` §5.8).

## 7. Routes
**Décision.** `GET /v1/me/introductions/:id/invitation` ; `POST …/:id/acceptance` `{confirmed: true, termsVersionId}` ; `POST …/:id/decline` `{reasonCode}`, liste B du côté, `other` sans commentaire ; `GET …/:id/revealed`. 404 unique pour tout `introduction_forbidden` (T18 e) ; 409 `stale_terms`, `introduction_unavailable`, état passé ; 400 schéma ou motif invalide ; `no-store`.
**Motif.** RG89 et D128.3 compatibles : choix obligatoire, `other` = « je préfère ne pas dire ».

## 8. Écrans
**Décision.** `mises-en-relation/invitations[/id]` (FR), `introductions/invitations[/id]` (EN), pour les deux rôles ; entrée « Invitations » (marque : page-menu ; créateur : « Mes relations »). États de `17` §7.2 : invitation, attente (`intro.status.waitingOther`), révélé, refus neutre (RG88), clos, retiré ; CGU périmées, l'invitation revient. L'écran 23 suffit.
**Motif.** D128.6, D74, D109.

## 9. Migrations et écarts
**Décision.** Libres à ce jour : 0426 et suivants ; chaque ligne prend le premier libre de `main` au commit (Lot 6.1 renumérote à sa fusion). I-4 : 01, 02, 03, 04. Écarts : RG69 n° 3 et `17` §7.2 (montant, taux, net), reformulation, nature d'AL6 et AL10, adresse d'exemple, bandeau sans campagne.
**Motif.** Plan Lot 6.1 ; D71.
