# L4G — modèle : lecture journalisée, gestes, supervision (A, 2026-12-26)

> Fait foi pour 01 à 11.

## 1. `read_conversation()`, `access_reasons`, X1
**Décision.** `messaging.read_conversation(id, canal, surface, read_session_id, raison, commentaire, after|before, limite 50)` → colonnes, pagination et erreurs de `read_channel_messages` (0433). Propriétaire : NOLOGIN `influx_read_definer`, `search_path` vide, seul doté d'un SELECT sur `messages` (session interne aal2) ; EXECUTE agent et admin. Contrôles : rôle, aal2, non suspendu. Participant actif : raison nulle ou `suivi_de_l_affaire`, forcée. Non-participant : raison active, jamais `requires_participation` ; `autre` exige un commentaire (≤ 1 000). Un `read_session_id` garde compte, fil et raison, sinon 22023 `read_session_mismatch`. Un canal par appel : `RETURN QUERY`, puis la ligne de journal (`message_count_returned`) ; échec d'écriture, rien servi ; pas d'`audit.append` (04). Curseur du participant avancé au dernier servi. `access_reasons` (9, colonnes de 04) : suivi_de_l_affaire, continuite_de_service, reprise_de_dossier, instruction_signalement, litige_ou_contestation, controle_qualite, demande_rgpd, incident_de_securite, autre. Enum `access_surface` : backoffice_conversations, _introduction, _account, _deal, _reports. `conversation_access_log` et index : 04, plus read_session_id, after/before_message_id, page_limit, index (session) ; RLS forcée, ni UPDATE, DELETE, TRUNCATE (déclencheur de garde). **X1** : REVOKE de tout droit agent et admin sur `messages` (dont INSERT et `messages_insert_agent` de 0405), `conversations`, participants, `conversation_channel_activity`, `conversation_reads` ; restent les motifs. Assertion `has_any_column_privilege` fausse (SELECT à DELETE) sur `messages` et `conversations` ; seule `read_conversation` rend `body`.
**Motif.** A10, T5.1 : le REVOKE garantit ; `has_table_privilege` ignore les droits de colonne ; aucune porte à `postgres` (BYPASSRLS). EC-L4G-A-1 : sans `access_scope` (pas d'export au MVP).

## 2. Liste et en-tête
**Décision.** Portes de `influx_intro_owner` (droits existants). Métadonnées (dernier auteur, canal, date, non-lus après le curseur, comptes des plafonds) : aide sans corps de `influx_read_definer`, pour `intro_owner` seul. Liste : participant actif, 30 par page, clé (dernière activité, id), recherche sur noms, campagne, référence, objet, jamais le texte ; clos et archivés inclus ; « À répondre » : dernier message `member` d'un canal venu d'une partie ; non-lus par espace (marque, à trois, créateur) ; aucun extrait. En-tête : tout agent aal2 ; état, noms, `isParticipant`, `readReasonRequired`, `readSessionId` neuf ; non journalisé. Ni montant ni affaire (Lot 5, D78). Sondage D132 : cadre et activité (dates) libres ; canal relu sur activité nouvelle.
**Motif.** RG53, RG133 : nul accusé de lecture d'agent ; des lectures vides noieraient X4.

## 3. Envoi de l'agent
**Décision.** `send_agent_message(id, canal, corps, clé)` de `intro_owner` ; sa politique INSERT en session agent (participant actif, soi, `sender_role` agent), sans RETURNING ; rend l'id. Idempotence par `message_send_keys` ; plafonds RG40 des clés `message_max_per_minute`/`_per_day` par compte, rendus et non levés. Déclencheurs 0405 et notifications 0434 inchangés.
**Motif.** X1 retire l'INSERT direct ; forme de 0433. EC-L4G-A-4 : mêmes clés de plafond.

## 4. Gestes, ajout d'un agent, P9
**Décision.** Agent participant ou admin, aal2 : pause, reprise, clôture, réouverture, archivage d'un clos, ajout d'agent ; ligne verrouillée, perdant 409 `state_changed` (`12` cas 4) ; transitions et motifs de 0404, `autre` avec commentaire. Message système au canal commun (direct : L4J) : conversation.paused, .resumed, .closed, .reopened, agent.joined, paramètres `{agent_id, reason}`, jamais le commentaire. Registre 0404 : auteur, de, vers, motif. Ajout : interne actif non participant ; motifs continuite_de_service, reprise_de_dossier, litige_ou_contestation, controle_qualite, autre ; l'admin peut s'ajouter. **P9** : réouverture permise, même après `affaire_signee` ; table `reopen_reasons` (reprise_des_echanges, nouvelle_affaire, cloture_erronee, autre avec commentaire) ; après `affaire_signee`, seuls nouvelle_affaire et autre ; refusée après `compte_supprime` ; le registre porte `previous_closure_reason`.
**Motif.** `product-owner` : une suite reste dans le fil (preuve d'intermédiation). `expert-paiement-facturation` : l'affaire signée n'est jamais touchée (RG26) ; le Lot 5 en ouvre une autre, même mise en relation. EC-L4G-A-3 : l'archivage n'écrit aucun message.

## 5. Journal des lectures, X4, AL13
**Décision.** Portes de `influx_read_definer` : `read_access_log` (admin : tout ; agent : ses lignes), `read_access_ranking` (admin, 7 jours : fils distincts, non-participant, privé isolé, motifs) ; chaque consultation : `audit.append` `conversation.read_log_read` ou `.read_ranking_read`.

| Code | Règle (RG61) | Seuils | Pour |
|---|---|---|---|
| AL13 | Agent ayant lu beaucoup de fils | `{"distinct_conversations":40,"window_hours":24}` | admin |

**Motif.** T5.7, `15` RG23 : regarder qui lit est une lecture privilégiée. EC-L4G-A-2 : AL13 dérivée comme AL73 (catalogue : « Événement »), sans blocage.

## 6. X3, archivage à 90 jours
**Décision.** NOLOGIN `influx_stats_definer` reçoit `pg_monitor` en bloc DO (ADMIN OPTION de `postgres` vérifiée), sinon `unavailable`. `run_read_crosscheck()` du seul `influx_worker`, tâche quotidienne `read_crosscheck` ; lignes `toplevel`, jamais le texte. Porte : appels de `messaging.read_conversation(` depuis `stats_reset` contre les lignes du journal. Direct : SELECT, WITH, COPY … TO sur `messaging.messages` par rôle, hors exclusions. Issues ok, gap, direct, reset, unavailable (`read_crosscheck_runs`) ; AL74 (état, admin, `{"max_door_gap":0,"excluded_roles":[]}`). Archivage : tâche quotidienne `conversation_archive`, 200 par appel, clos → archivé (système) après `conversation_archive_after_days` = 90, registre seul.
**Motif.** X3 signale, ne teste pas ; éviction admise. Règle pour 05 : la lecture est la dernière requête de sa transaction, réponse après validation.

## 7. Routes et écrans
**Décision.** `/v1/bo/conversations` : `GET ?q=&before=`, `/:id`, `/:id/activity`, `/:id/agent-candidates` ; `POST /:id/reads`, `/:id/messages` (201, rejeu 200), `/:id/{pause,resume,close,reopen,archive,agents}` ; `GET /v1/bo/conversation-reads[/ranking]`. Codes : 400 `invalid_request` (`reason_not_allowed`, `comment_required`, `read_session_mismatch`) ; 404 `not_found` ; 409 `reason_required`, `state_changed`, `not_participant`, `conversation_not_writable` ; 429 `rate_limited` + Retry-After. Par compte et minute : lecture, cadre, liste 120 ; envoi 30 ; gestes 20 ; journal 30. Écrans `/conversations`, `/conversations/[id]` (à trois), `…/marque`, `…/createur` ; ouverture sur le premier espace non lu, sinon à trois ; motif demandé avant tout appel ; ni sélecteur d'émojis (L4F). « Lire ce fil (lecture journalisée) » : `/files/mises-en-relation/[id]` (révélée), bloc sur `/inscrits/[id]` (métadonnées) ; affaire Lot 5, signalements L4H. `/registre/lectures`, classement en onglet, « Cette consultation est enregistrée. »
**Motif.** POST : la lecture écrit, sans commentaire en URL ; chemin unique (X2).

## 8. P8, migrations, I-4
**Décision.** Avis `expert-cybersecurite` : **autorisé sous conditions** pour `production` : C1 X3 et AL74 actifs ; C2 accès Supabase et variables Railway de production limités à 2 personnes nommées sous MFA (runbook) ; C3 CGU du juriste. Migrations et I-4 : 0435 (01) `influx_read_definer`, REVOKE X1, politique, porte ; 0436 (02) portes, politique INSERT ; 0437 (03) `reopen_reasons`, gestes ; 0438 (04) `influx_stats_definer`, `pg_monitor`, AL13, AL74 ; à revérifier (Lot 6.1).
**Motif.** D113 accepte le risque ; X3 le révèle, C2 le borne ; veto limité à `production` (D71).

## 9. Questions au fondateur
**Décision.** Aucune ; F passe à `ignoré`.
**Motif.** D112, D113 tranchent ; P8, P9 relèvent des agents.
