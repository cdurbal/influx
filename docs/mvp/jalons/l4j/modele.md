# L4J — Modèle (ligne A, `architecte`)

Grilles `architecte`, `expert-database`, `product-owner`, `expert-cybersecurite` (veto, §8).

## 1. P12 (RG148, RG152)

**Décision.**
- Un échange direct non clos par membre (index `conversations_open_direct_idx`, 0404). « Écrire à INFLUXX » mène à l'existant ; sinon un dialogue demande l'objet (3 à 80), crée l'échange, ouvre le fil sur son compositeur.
- `GET /v1/me/conversations/direct` → `{ conversationId | null }` ; `POST { subject }` → 201 `created: true`, ou 200 `created: false` (rien écrit). Concurrence : `insert … on conflict` sur l'index, puis relecture.
- RG152 : alerte d'état AL77, `threshold_value {"after_months":12}`, calculée à la lecture (liste agent, file 16), sans tâche ; destinataire : le responsable, sinon la file 16. Clôture `demande_traitee`.

**Motif.** Le jeton d'avertissement, lié à la conversation, ne survit pas à une création annulée. Douze mois en donnée, à confirmer par `expert-conformite-rgpd` (Lot 6).

## 2. Responsable et file n° 16

**Décision.**
- `messaging.conversations.owner_agent_id`, `owner_assigned_at` : nuls hors `direct` (CHECK), compte interne par clé composée (0404).
- Ouvert par un agent : responsable et participant. Par un membre (RG149) : `owner_agent_id` de sa mise en relation `approved` la plus récente (`created_at desc, id desc`) au fil non `closed|archived`, si l'agent est actif (`identity.lock_introduction_agent()`), ajouté participant ; sinon personne, « INFLUXX vous répond ici ».
- File `direct_unassigned` « Messages sans commercial » : `{agent,admin}`, `has_lock false`, SLA prise 240 et décision 480 minutes ouvrées, provisoire. Entrée dérivée : `direct`, `active`, responsable nul ou inactif (départ du seul agent). Attente : plus ancien message membre sans réponse (0436), sinon `opened_at`. Compteurs et AL1 ; AL3 sans objet.
- `take_direct_exchange(id)` : `FOR UPDATE`, responsable et participant, `agent.joined` dans l'aparté du membre, `conversation.direct_taken` au registre ; perdant : 55000 `already_taken`. Réaffectation : Lot 5.

**Motif.** Une colonne bornée au direct évite une table. Responsable = participant : le membre ne lit jamais un agent non participant.

## 3. `open_direct()`

**Décision.** `messaging.open_direct(p_subject text, p_account_id uuid default null) returns table (conversation_id uuid, created boolean)`, `influx_intro_owner`.
- Membre : pour lui seul (sinon 42501). Agent, admin aal2 : compte membre actif requis. Existant non clos : rendu, rien écrit.
- Écrit conversation (`direct`, `open`), participant membre, agent du §2, `conversation.opened` dans l'aparté du membre (`opened_by`) ; registre `conversation.direct_opened {opened_by_role, assignment}`. Jamais l'objet hors portes de lecture ; ni `identity_revealed_at`, ni `matching`, ni `billing`.
- Appelants : `POST /v1/me/conversations/direct`, `POST /v1/bo/accounts/:id/direct-exchange`.

**Motif.** Unicité et affectation en un seul endroit.

## 4. Portes élargies

**Décision.** Règle d'aparté, sans commun ; `direct_single_member` (0404) écarte l'autre membre.
- 0433 `require_member_conversation`, `list_my_conversations`, `read_my_conversation` (objet, agents participants ; ni partie ni campagne) ; 0439 `send_message`, `send_agent_message`.
- 0445 `notify_member_message`, `message_notification_context`, `member_unread_count` : e-mail nommant INFLUXX, sans objet (EC-L4F-02-3 levé).
- 0436 liste, cadre, activité : membre, « Hors campagne », objet, sans texte ; recherche sur l'objet (EC-L4G-02-1 levé).
- 0437 politique et gestes : système dans l'aparté ; pause refusée (22023 `pause_not_applicable`) ; `demande_traitee` ; le responsable du direct vaut responsable de mise en relation.
- 0442 contexte de marque : annonceur, la sienne ; créateur, aucune. 0444, 0445 documents : aparté, sans file d'examen. Signalement permis.
- Inchangés : blocage (`block_not_applicable`), `read_conversation`, journal de L4G, détecteur de L4H, réponses des mises en relation.
- Huit sources : 03 livre deux migrations, membre (0433, `send_message`, 0442, 0444, notifications) puis agent (0436, 0437, `send_agent_message`, documents agent).

**Motif.** Le direct est un aparté : aucune matrice nouvelle.

## 5. Montants (RG166, RG162)

**Décision.** `AMOUNT_RULE_VERSION = "amt-1"` : nombre accolé à un marqueur, avant ou après, espace permis (EC-L4J-A-2).
- Marqueurs : `€ EUR euro(s)`, `$ US$ USD dollar(s)`, `£ GBP`, `CHF`, `C$ CA$ CAD`, `A$ AUD`, codes de `reference.currencies` en capitales, `eur usd gbp chf` en minuscules ; `k` vaut 1000.
- Nombre : 1 à 3 chiffres, groupes de 3 au séparateur constant (espaces U+0020, U+00A0, U+202F, U+2009, `.`, `,`, `'`, `’`) ; décimale `.` ou `,` et 1 à 2 chiffres, autre que le séparateur ; entier de 12 chiffres au plus ; ASCII ; ni chiffre avant, ni lettre après un marqueur en lettres.
- Jeton `EUR:4550`, `EUR:4550.5`, 50 au plus. CA90 : « 4 550 € » = « 4550 EUR ». Lettres, sans devise, arrondi : aucune égalité.
- `packages/domain/src/messaging/amounts.ts` `extractAmounts()` ; `messaging.extract_amounts(text) returns text[]` immutable, liste ISO testée contre `reference.currencies` ; corpus `packages/domain/fixtures/message-amount-corpus.json`, joué en vitest et en base.
- `private_amount_source(p_conversation_id, p_channel, p_amounts text[])` : `influx_read_definer` ; EXECUTE agent, admin, `influx_intro_owner`, aucun membre ; agent participant actif, sinon 55000. Commun : apartés des deux parties ; aparté : celui de l'autre. Messages de la partie, moins ses montants écrits au commun ; direct : rien. Rend 0 à 2 rôles, jamais texte, montant ni identifiant.

**Motif.** Égalité stricte de jetons, un corpus. `text[]` porte la devise (EC-L4J-A-1 : `04` §5.7.2 (4) dit `numeric[]`, aligné par 04).

## 6. Avertissement

**Décision.**
- `backoffice/conversations/amount-check.ts`, modèle `contact-check.ts` : jeton `a1.<issuedAt>.<sig>`, même clé, 30 min, lié à compte, conversation, canal, version, corps.
- Sans jeton valide : 409 `conflict`, `amount_warning`, un `party` par rôle, `amountWarningToken` ; jamais le montant. « Modifier » ou « Envoyer quand même ».
- RG163 face à L4H : l'agent n'est jamais averti d'une coordonnée (17b) ; détections gardées, drapeaux faux (RG49) ; la maquette cède.
- Jeton valide : dans la transaction, `record_amount_warning_override(p_message_id)` (`influx_intro_owner`) : message de la session à `now()`, montants réextraits (`message_amounts()`, `influx_read_definer`, au seul propriétaire), source revérifiée, vide : rien. Écrit `amount_warning.overridden {conversation_id, channel}` et AL78 aux admins (RG165), sans montant.
- Membres : octet pour octet ; seule la route d'envoi agent contrôle.

**Motif.** Aucune route d'interrogation, donc aucun oracle ; l'agent participant lit déjà les apartés.

## 7. Récapitulatif

**Décision.**
- `messaging.recaps` : `conversation_id`, `seq` (en vigueur = maximum), `proposed_by_account_id`, `deliverables`, `schedule` requis, `validation`, `usage_rights` (500 au plus). `recap_agreements` : clé `(recap_id, participant_role)`, `account_id`, `agreed_at`. Append-only (déclencheur), ni montant ni `billing`.
- Portes : `propose_recap` (agent participant, commun, `introduction`, `open|active`) ; `agree_recap(id, seq)` (son rôle, en vigueur, `FOR UPDATE`) ; `read_my_recaps` ; `read_agent_recaps` (participant, sinon lecture journalisée, 0445) ; `recap_prefill` (livrables, dates, `content_review_delay`, droits ; jamais budget ni devise).
- `recap.proposed {agent_id, recap_seq}` servi en `agent_first_name`, `recap_seq` (EC-L4F-01-7) ; `recap.agreed` au second accord ; registre sans contenu ; non-lus selon la règle existante.
- Refus : 409 `recap_replaced`, `already_agreed` ; agent, suspendu, bloqué. Montant : 422 `amount_forbidden` et 22023 en base. Coordonnée (L4H) : 422 `contact_forbidden`, rien stocké (EC-L4J-A-4). Fil et affaire inchangés (RG26, RG160).

**Motif.** Accord sur un texte figé ; de principe, pas un contrat.

## 8. Routes, migrations, I-4, écrans

**Décision.**
- Migrations : 02 `0447`, 03 `0448`, `0449`, 04 `0450`, 05 `0451` ; pris (Lot 6.1) : suivant libre.
- Membre : `GET|POST /v1/me/conversations/direct` (5/h), `GET …/:id/recaps`, `POST …/recaps/:seq/agreement` (30/min). BO aal2 : `POST /v1/bo/accounts/:id/direct-exchange` (30/min), `GET /v1/bo/direct-queue`, `POST …/:conversationId/take`, `GET|POST /v1/bo/conversations/:id/recaps` (10/min), `GET …/recap-draft` (120/min). Fil illisible : 404 (T14).
- I-4 : 02 portes, GRANT, `direct_opened|direct_taken`, AL77 ; 03 portes, politique ; 04 définisseurs, `overridden`, AL78 ; 05 portes, `recap.*`.
- Écrans selon la maquette ; dialogue d'objet absent : champ seul (EC-L4J-A-3) ; « INFLUXX vous répond ici » / « INFLUXX will answer you here ».
- Veto : **autorisée sous conditions**. Gravité élevée si oracle ; surface API BO ; scénario : agent sondant des montants ; correctif : ni route autonome, ni EXECUTE membre ; effort faible. Aucun montant au registre, en alerte, en 409 ; objet hors e-mail et registre.

**Motif.** Une ligne, une migration ; aucune condition refusée.

## 9. Questions pour F

**Décision.** Aucune.

**Motif.** Choix des agents arbitres ; aucune option ne fait lire à un membre un agent non participant, un montant ou une alerte.
