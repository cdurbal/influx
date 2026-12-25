# Jalon L4F — Marque et créateur lisent et écrivent dans le fil commun et dans leur aparté
> Source : `jalons/lot4-plan.md@L4F` · 2026-12-25 · Statut : à valider · Annexe : `l4f/annexe.md`

## Objectif et périmètre
Après la révélation (L4D), chaque partie retrouve ses conversations (sous-page « conversations » de la rubrique 4,
`17` §2.1), ouvre le fil, lit et écrit dans deux espaces, « À trois » et « INFLUXX · en privé » (`12` §A à §E, §K ;
`17` §4.7 ; `20` §7). Elle lit l'écran d'information avant son premier message (`12` RG102 à RG104), reçoit un e-mail
sans texte par canal et par cycle de non-lecture (`12` RG90 à RG98, RG135 à RG138) et choisit, si F le confirme,
l'immédiat ou le récapitulatif quotidien (CA52). P7 (transport) est tranché par A.
**Inchangé :** le modèle de 0404 et 0405 (canaux, politiques, matrice état × canal, déclencheurs) ; aucun côté
agent (lecture journalisée, `read_conversation()`, pause, clôture : L4G) ; détection et avertissement, signalement,
blocage (L4H, l'encart « bloqué » s'affiche seulement) ; documents (L4I) ; échange direct, récapitulatif (L4J) ;
épingler, saisie en cours, « marquer non lu » (reportés, D113) ; aucun montant (D48, D78).

## Invariants
1. Toute donnée servie à un membre (messages, non-lus, dernière activité, ordre, état, curseurs, notifications) se
   calcule sur ses seuls canaux visibles : la réponse brute ne change pas d'un octet quand l'autre partie écrit ou
   lit dans son aparté (`12` RG118, RG146 ; `03` T19 d).
2. Le canal est un paramètre obligatoire de tout envoi, sans défaut ; un canal interdit, un fil d'autrui et un fil
   inconnu répondent le même 404, corps compris (`12` RG120, cas limite 5 ; T14.3, T14.4).
3. Un message d'aparté laisse l'état `open` ; seul un message de membre ou d'agent du commun le rend `active` (RG124).
4. L'écriture suit la matrice de RG39, RG123, RG126, RG127, jugée en base ; chaque refus a sa phrase et garde la saisie.
5. Texte brut de 1 à 10 000 caractères, liens en clair non cliquables, ni modification ni suppression, ordre du
   serveur, clé d'idempotence qui inclut le canal (RG35, RG37, RG38, RG41, cas limite 3).
6. Plafond de 20 messages par minute et 300 par jour par compte, tous canaux, lu en table, refus temporaire expliqué,
   alerte au backoffice (RG40).
7. Aucun e-mail, téléphone ni page de contact de l'autre partie, nulle part (D46, RG29) ; la fiche de l'autre partie
   n'ouvre que ses couches publique et révélée (RG30).
8. Agent affiché « Prénom — INFLUXX », suffixe jamais stocké ; rôle écrit et marqué, jamais par la couleur seule ;
   `sender_account_id` jamais servi à un membre (RG5 à RG7, EC-L4A-05-2).
9. Accusé « lu » entre les deux parties dans le commun seulement ; jamais pour un agent ni dans un aparté (RG53,
   RG54, RG133).
10. L'e-mail ne porte jamais le texte ; celui d'un aparté va à sa seule partie et ouvre son espace ; au plus deux par
    canal et par cycle, l'unicité de la clé le garantit ; transactionnel, indépendant du consentement marketing ;
    un échec d'envoi n'efface rien (RG90 à RG98, RG135 à RG138, TA8, CA53).
11. Bandeau de supervision permanent ; écran d'information une fois par compte et par version, prise de connaissance
    horodatée avec version et langue, sans case ni refus ; jamais « l'autre partie peut écrire en privé » ; aucun mot
    interdit (RG102 à RG105, RG141, RG142, D112).
12. Le front ne parle qu'à l'API, sans clé Supabase ; aucun droit de lecture des messages pour `influx_agent` ou
    `influx_admin` (L4G) ; écritures neuves par portes `SECURITY DEFINER` à `search_path` vide.
13. Aucun montant ni taux dans une réponse, un e-mail ou un écran (D48, D78).
14. FR et EN sur chaque écran et e-mail ; tokens KEO seulement ; WCAG AA ; espaces en `tablist` (`20` §7.8).

## Lectures
- Tous : `12:1208-1340` (§K1 à §K4), `20:179-193` (§7.2).
- A : en plus `12:163-350`, `12:351-438`, `12:439-457`, `12:641-694`, `04:4038-4070`, `04:4366-4385`, `04:1190-1200`,
  `0405:101-172`, `0405:560-600`, `17:2185-2206` ; code : `introductions/member-reads.ts`, `member-rate.ts`,
  `maintenance/periodic.ts:160-190`, `brevo/index.ts:1540-1608`.
- 01, 02 : `l4f/modele.md` ; `0405:211-430` (garde et déclencheurs), `0427` (lectures révélées), `0428` (relances).
- 03, 04 : `introductions/invitation-routes.ts:150-261`, `introduction-email.ts:1-80`, `member-rate.ts`.
- 05 à 08 : `17:1225-1326`, `20:194-337`, `AcceptanceScreen.tsx`, `InvitationsScreen.tsx`, `lib/member-paths.ts`,
  `lib/member-nav.ts`.

## Commits
| # | Titre imposé (Conventional Commits) | Contenu en une phrase |
|---|---|---|
| 01 | `feat(db): a member reads and writes a conversation by visible channel` | Portes de liste, de fil, d'envoi idempotent et plafonné, d'accusé entre parties et de nom d'agent ; I-4. |
| 02 | `feat(db): message notifications by channel and the supervision notice` | Événement de notification par canal, rappel à 24 h, préférence, version de `supervision_notice` et prise de connaissance ; I-4. |
| 03 | `feat(api): member conversations, thread and sending by channel` | Routes membres de liste, fil, curseur et envoi, 404 unique, transport de P7. |
| 04 | `feat(api): message notification e-mails and the supervision notice` | E-mails `message.notification` et `message.private_notification`, rappel au cycle, routes de l'information et de la préférence. |
| 05 | `feat(web): conversations in both member spaces` | Sous-page « conversations » des deux espaces, liste sur canaux visibles, ouverture sur l'espace qui a du nouveau. |
| 06 | `feat(web): read a thread in its common and private spaces` | En-tête permanent, bandeau, sélecteur d'espaces, bulles, messages système, curseurs, accusé, encarts d'état. |
| 07 | `feat(web): write by channel, the draft kept in its space` | Saisie qui nomme ses lecteurs, envoi nommé, brouillon par espace, émojis, échec, plafond, rafraîchissement. |
| 08 | `feat(web): supervision notice before the first message and notification choice` | Écran d'information une fois par version, « Qui peut lire ? », préférence de notification. |
| 09 | `test(api): T19 d) member answers unchanged by the other private channel` | Comparaison octet pour octet des réponses membres avant et après l'écriture et la lecture d'un aparté adverse. |
| 10 | `test(e2e): a conversation from the reveal to a private reply` | L4F-E1 : commun, aparté, notification, accusé, pause ; budget mesuré. |
