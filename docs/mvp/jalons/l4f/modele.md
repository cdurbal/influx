# L4F — modèle de la messagerie (A, 2026-12-25)
> Fait foi pour 01 à 08 ; F peut amender §4, §5, §8.

## 1. Transport (P7)
**Décision (D131).** Sondage de l'API, aucune connexion permanente, jamais Supabase au front. Onglet visible : canal
affiché toutes les 5 s (`after`), conversation 15 s, liste 30 s ; masqué : arrêt, relecture au retour ; échec : délai
doublé jusqu'à 60 s ; après un envoi : relecture. Cadences dans un module du front. Débits par adresse
(`member-rate.ts`) : messages et lecture 120/min, conversation et liste 60, envoi 30.
**Motif.** SSE, WebSocket : connexions longues, diffusion entre instances Railway ; Realtime viole la règle 1. Le
sondage n'ajoute ni état ni dépendance, repasse par les portes ; SSE pourra le remplacer derrière `after`.

## 2. Portes de lecture (01)
**Décision.** `SECURITY DEFINER` de `influx_intro_owner`, `search_path` vide, `EXECUTE` aux rôles membres seuls ;
introduction révélée (`direct` : L4J). Le propriétaire lit sous des politiques neuves (rôle de session, **liste
constante de 0405**, même boucle, participation de partie) ; session d'agent : rien. Assertion : mêmes listes.
- `list_my_conversations` : 30 par page, clé (dernière activité, id) décroissante ; référence, campagne, nom de
  l'autre partie (de 0426, 0427, aucun droit neuf), état, non-lus par canal visible,
  dernière activité = max des lignes visibles de `conversation_channel_activity`.
- Non-lu : message `member` d'autrui après son curseur du canal.
- `read_my_conversation` : en-tête RG28, prénoms des agents actifs (RG129), état ; par canal visible, non-lus et
  refus d'écriture prévu (une fonction, testée contre le déclencheur) ; `other_party_read_message_id` (curseur
  **commun** de l'autre partie : RG53, RG133) ; `notice_required`.
- `read_channel_messages(id, canal, after | before, ≤ 50)` : auteur `self | other_party | agent`, prénom d'agent,
  corps, système par code (prénoms, aucun identifiant), date ; jamais `sender_account_id`.
- `mark_channel_read` : avance seulement (RG52). Refus : un code, détail `channel_forbidden` pour l'aparté adverse.

**Motif.** Le prénom exige `sender_account_id`, refusé aux membres : un propriétaire sous RLS de session (0427) le
lit, la politique écarte le canal invisible avant tout calcul.

## 3. Envoi (01)
**Décision.** `send_message(id, canal, corps, clé uuid)` : partie et canal (sinon §2), information acquittée (sinon
`notice_required`), clé, plafonds, déclencheur. Corps rogné, 1 à 10 000 points de code.
- Clé : `messaging.message_send_keys` (compte, conversation, canal, clé) ; rejouée : même message ; 24 h, purge §4.
- Plafonds en table `message_max_per_minute` (20), `message_max_per_day` (300) ; fenêtres glissantes, ses messages
  `member` (index `(sender_account_id, created_at)`). Refus **rendu, non levé** : une ligne par compte et portée,
  `audit.append('message.rate_limited')` au premier de 24 h, alerte (AL73 ou suivant libre).

**Motif.** RG40, RG119, RG120, cas limite 3 ; une exception effacerait la trace.

## 4. Notifications (02, 04)
**Décision.** Déclencheur neuf `AFTER INSERT` sur `messages` (0405 intact), de `influx_intro_owner` : message
`member`, destinataires = parties actives dont la liste tient le canal, auteur exclu (RG138). Outbox, charge
`{conversation_id, message_id, recipient_account_id, channel, stage}`, clé de `04` §5.7.1 (5), cycle =
`last_read_at` en microsecondes d'époque ou `never`, `on conflict do nothing` ; `message.notification`,
`message.private_notification` ; `available_at` + 120 s (`message_notification_delay_seconds`). Contexte lu par
`influx_worker` seul (0429) : saut `read_meanwhile` si le curseur a passé le message ; nom RG5, campagne,
référence, langue, nombre en attente.
- Rappel : tâche horaire `message_reminders` (`periodic.ts`), 200 par appel, immédiat vieux de 24 h sans lecture ;
  puis purge des clés.
- Lien unique, forme exacte (D130 étendue à `message.*`, Q4 (a) confirmée par le fondateur le 2026-12-26) :
  `{origine}/{fr|en}/{mises-en-relation|introductions}/conversations/{id}[/{prive|private}]`.

**Motif.** Un endroit pour tout auteur (L4G hérite) ; le délai épargne un e-mail par message.

## 5. Préférence immédiat ou récapitulatif
**Décision.** Q1 (fondateur, 2026-12-26, (b)) : report au Lot 5 avec le récapitulatif des agents (RG95).
**Motif.** `17` §6.5 refuse des préférences par type, non une cadence ; l'heure du récapitulatif n'est pas écrite ;
RG93 borne déjà les envois.

## 6. `supervision_notice`
**Décision.** Version `2026-12-v1`, publiée comme les CGU (`apps/api/legal/`, 0109), `requires_acceptance = false`.
FR : RG103 en phrases (4 : « pendant la durée indiquée dans notre politique de confidentialité »), RG141 (6),
RG122 (7), mot pour mot. EN (7 : RG141) :
1 A named INFLUXX account manager takes part in this conversation throughout. 2 Another INFLUXX agent may read it,
in particular during an absence, after a report or in a dispute. 3 Each such read is time-stamped, attributed and
kept. 4 Messages are kept for the period stated in our privacy policy; they can be neither edited nor deleted.
5 Direct contact details stay hidden; talking outside INFLUXX deprives both parties of our support. 6 Each party
can talk privately with INFLUXX, and INFLUXX with each of them. These exchanges are not visible to the other
party. Like the rest of the conversation, they are read by the INFLUXX agents who follow it, may be read by another
INFLUXX agent in the cases provided for, each read being recorded, and are kept for the same period.
Prise de connaissance : `acknowledgement`, `supervision_notice_screen`, empreinte, langue, idempotente ; due sans
ligne pour le `version_label` en vigueur.

**Motif.** RG102 à RG105, RG141, RG142 (aucun mot interdit), CA55, CA56.

## 7. API (03, 04)
**Décision.** `domains/conversations/`, contrats stricts, `no-store`. Sous `/v1/me/conversations` : `GET ?before=`,
`GET /:id`, `GET /:id/messages?channel=&after=|before=&limit=` → 200 ; `PUT /:id/read {channel, messageId}` → 204 ;
`POST /:id/messages {channel, body, idempotencyKey}` → 201, rejoué 200. `GET /v1/me/supervision-notice` →
`{required, version}` ; `POST …/acknowledgement {versionId}` → 204. `channel` obligatoire : `common`,
`advertiser_private`, `creator_private`. 400 `invalid_request` (chemin) ; 404 `not_found`, corps unique ; 409
`conversation_paused`, `pair_blocked`, `conversation_not_writable`, `account_suspended`, `notice_required` ; 429
`rate_limited {retryAfterSeconds}` et `Retry-After` ; aucun 403. Journal `security.message_channel_forbidden`.

**Motif.** Noms de la base : l'aparté adverse donne 404, non 400 (T14.3).

## 8. Écrans (05 à 08)
**Décision.** Comme les invitations : `mises-en-relation/conversations` · `introductions/conversations`,
`…/[id]`, privé `…/[id]/prive` · `…/[id]/private`. `RELATIONS_PAGES` gagne conversations ; créateur : invitations,
conversations (`17` §2.1).
- Ouverture : l'espace aux non-lus ; les deux : le privé (Q2) ; aucun : « À trois ».
- Émojis : aucun sélecteur, clavier du système (Q3).
- Hors ligne : bandeau (`17` §6.7), envoi désactivé et expliqué, brouillon par espace en mémoire seule (D37 :
  appareil partagé), renvoi manuel à la même clé, sondage suspendu.

**Motif.** Un chemin par espace sert RG135 ; une erreur se rattrape dans le privé, pas dans le commun.

## 9. Migrations et I-4
**Décision.** Libres ce jour : `0433` (01), `0434` (02) ; Lot 6.1 en parallèle : relire avant commit, 01
avant 02. I-4 de 01 : politiques du propriétaire, deux tables sans droit humain, index, clés, alerte, portes ; rien
aux agents sur un message. I-4 de 02 : déclencheur, événement, tâche, portes du worker et de l'information.
**Motif.** `0432` est le dernier ; aucun numéro réservé.

## 10. Questions pour F
**Décision.** `F.md` : Q1 préférence, Q2 ouverture, Q3 émojis, Q4 lien des e-mails.
**Motif.** Q1 tranche CA52, Q4 étend D130 ; Q2, Q3 : UX.
