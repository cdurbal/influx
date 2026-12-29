# Jalon L4J — Échange direct avec INFLUXX, récapitulatif d'accord, alerte sur un montant confié
> Source : `jalons/lot4-plan.md@L4J` · 2026-12-28 · Statut : à valider · Annexe : `l4j/annexe.md`

## Objectif et périmètre
Trois parcours (D112, D113 ; `12` §L RG147 à RG166 ; `03` C(50), C(52), C(53) ; `04` §5.7.2 (1), (3), (4)) :
1. Un membre écrit à INFLUXX hors campagne (« Écrire à INFLUXX », objet de 3 à 80 caractères) ; un agent ouvre
   l'échange depuis la fiche du compte. Responsable selon RG149, sinon file « Messages sans commercial » (1 j ouvré).
   Un seul canal, l'aparté du membre, avec toutes ses règles (RG150).
2. Un agent participant propose un récapitulatif dans le fil commun ; chaque partie donne son accord une fois.
3. Avant l'envoi d'un agent, le serveur repère un montant confié en privé par une autre partie et l'avertit.
P12 (`12` Q16 : RG148, RG152) est tranché par A avant tout code. La dette L4HS-9 (détecteur sauté sans contexte de
marque) passe en tête : l'échange direct en dépend.
**Inchangé :** révélation, affaire, `billing` (RG160) ; journal de lecture de L4G ; détecteur de L4H hors L4HS-9 ;
documents de L4I hors ouverture à l'échange direct ; aucun montant ni taux stocké ou affiché aux membres (D48, D78).

## Invariants
1. Un échange direct n'a ni mise en relation, ni affaire, ni référence, ni second membre, ni fil commun, ni pause :
   refusés en base (RG147, RG151, C(50), TB4, CA85) ; `identity_revealed_at` jamais posé, `matching` jamais écrit.
2. Au plus un échange direct non clos par membre ; le geste ramène à celui qui existe (RG148, sous réserve de A).
3. Le membre ne lit jamais le nom d'un agent non participant (« INFLUXX vous répond ici », RG149) ; aucun agent n'y
   révèle l'identité ni les coordonnées d'un autre membre (RG152, D46).
4. L'objet n'entre dans aucun e-mail, journal pino, registre ni alerte (RG150, 0404) ; la recherche de l'agent porte
   sur l'objet, jamais sur le texte d'un message, et aucune ligne de liste n'en contient (RG154, RG155, CA86, CA87).
5. Échange direct : mêmes lecteurs, cloisonnement, journal de lecture, détection, documents, signalement et
   notifications qu'un aparté (RG150) ; la détection de coordonnées n'y est jamais sautée (L4HS-9).
6. Récapitulatif : agent participant, fil commun d'une conversation `introduction` `open` ou `active` ; append-only ;
   en vigueur = le plus récent ; aucune colonne de montant, aucun lien avec `billing` (RG156, RG159, C(52)).
7. Un champ de récapitulatif contenant un montant est refusé et rien n'est écrit (RG157, CA88) ; la détection de
   coordonnées s'y applique.
8. Chaque partie n'insère que son accord, une fois, sur le récapitulatif en vigueur ; un agent jamais ; un seul
   `recap.agreed` sous concurrence ; ni l'état du fil ni celui de l'affaire ne changent (RG158, RG160, TB5, CA89).
9. « Un accord de principe, pas un contrat. » sur chaque carte ; « contrat », « signer », « engagement » absents
   ailleurs dans la carte (RG161), en français et en anglais.
10. `private_amount_source()` : lecture seule, agent participant seul, rend un rôle ou rien — ni message, ni extrait,
    ni montant ; un membre ne peut ni l'appeler ni en apprendre l'existence (RG164, C(53), TB6).
11. L'alerte ne bloque pas et ne stocke rien ; un envoi malgré elle écrit `amount_warning.overridden` (agent,
    conversation, canal), jamais le montant ; aucune réponse servie à un membre ne change (RG163, RG165, CA90).
12. Une seule règle d'extraction des montants (RG166, écrite par A), appliquée par `apps/api` et par la base, prouvée
    sur un corpus partagé ; le refus de RG157 utilise la même.
13. Écritures neuves par portes `SECURITY DEFINER`, `search_path` vide ; front par l'API seule ; tokens KEO, WCAG AA,
    libellés FR/EN externalisés ; aucun e-mail ni téléphone d'un membre affiché (D46).

## Lectures
- Tous : `12` §L (`12:1632-1794`, ou ses RG par ligne) ; `03:702-718` (C(50) à C(53)).
- A : en plus `04:4502-4549`, `04:4595-4632`, `03:506`, `15:310-326`, `17b:1157-1175`, `20:300-325` ; maquette
  `docs/audit-ux-ui/prototypes/assets/messagerie.js` (115-160, 215-290, 326-330) ; en-têtes de 0404, 0405, 0433 à
  0437, 0440, 0442, 0445.
- 02 à 05 : `l4j/modele.md` et les migrations qu'il cite. 06, 07 : `conversations/member-routes.ts`,
  `conversations/contact-check.ts`, `backoffice/conversations-routes.ts`. 08 à 10 : composants `conversations/` de
  `apps/web`, `Agent*` et `Account*` de `apps/backoffice`, maquette.

## Commits
| # | Titre imposé (Conventional Commits) | Contenu en une phrase |
|---|---|---|
| 01 | `fix(api): the contact check runs on a thread without a brand context` | Dette L4HS-9 : détecteur sans exemption au lieu d'être sauté ; réponses inchangées pour un fil illisible. |
| 02 | `feat(db): a direct exchange with INFLUXX, its responsible agent and its queue` | `open_direct()`, attribution RG149, file sans commercial, signal à 12 mois ; TB4, CA85 ; I-4. |
| 03 | `feat(db): the conversation doors serve the direct exchange` | Portes membre, agent, gestes, notification, contexte de marque, documents ouvertes à l'échange direct ; I-4. |
| 04 | `feat(db): an amount confided in private, found in base without a text` | Règle d'extraction partagée, `private_amount_source()`, `amount_warning.overridden` ; TB6 ; I-4. |
| 05 | `feat(db): the agreement recap, proposed by an agent and agreed by each party` | `recaps`, `recap_agreements`, portes, `recap.proposed` et `recap.agreed`, montant refusé ; TB5 ; I-4. |
| 06 | `feat(api): write to INFLUXX, the direct exchange routes and the queue without an agent` | Ouverture membre et agent, listes, file, e-mail nommant INFLUXX seul. |
| 07 | `feat(api): the recap routes and the agent's amount warning before send` | Proposer, accorder, lire ; 409 nommant la partie, jeton, envoi malgré l'alerte journalisé. |
| 08 | `feat(web): write to INFLUXX, the direct exchange and the recap card` | Geste et objet, ligne « Hors campagne », fil sans aparté, carte et « Je suis d'accord ». |
| 09 | `feat(backoffice): direct exchanges in the list, their queue and the account's write button` | Lignes directes, recherche sur l'objet, file au gabarit `17b` §2, ouverture depuis la fiche. |
| 10 | `feat(backoffice): propose a recap and the amount warning before send` | Dialogue prérempli, refus d'un montant, carte et accords, alerte « Modifier » ou « Envoyer quand même ». |
| 11 | `test(e2e): write to INFLUXX, agree on a recap, and the amount warning` | L4J-E1 à E3 ; budget mesuré. |
