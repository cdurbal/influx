# Jalon L4H — Coordonnées repérées, signalements et blocages traités
> Source : `jalons/lot4-plan.md@L4H` · 2026-12-27 · Statut : à valider · Annexe : `l4h/annexe.md`

## Objectif et périmètre
À l'envoi, le serveur repère les coordonnées (`12` RG42 à RG50, D30) : l'émetteur voit ses passages surlignés et
choisit « Modifier » ou « Envoyer quand même » ; le contrôle préalable ne stocke rien ; l'envoi écrit une détection
par motif (type, positions, version, deux indicateurs), jamais le texte. Le détecteur est mesuré par un corpus figé de
120 cas (`18` §6, TM7). Les parties signalent un fil ou un message (`12` §G) ; la file 10 `reports` les instruit
(`15` RG29, SLA 1 jour ouvré) ; un signalement visant un message d'agent suit C(27). Les parties et un rôle interne
posent et lèvent un blocage (P10, tranché par A) : écriture fermée pour les deux, lecture conservée, commercial alerté.
Le commercial classe les détections ; AL9 et AL11 sont les premières alertes d'événement classées (`15` RG64, RG69).
L'empreinte de tête de la chaîne d'audit part chaque nuit hors de la base (`03` I-3, P8).
**Inchangé :** exclusion de recherche de 0317 et 0319 (`10` RG28 à RG31) ; portes de lecture et journal de L4G ;
plafonds de 0433 ; documents (L4I) ; échange direct, récapitulatif, alerte sur un montant (L4J) ; suspension de compte
(Lot 5 : la décision `suspension_de_compte` se trace sans effet automatique, selon A) ; aucun montant ni taux (D48, D78).

## Invariants
1. La détection tourne côté serveur à la demande d'envoi ; le contrôle préalable n'écrit aucune ligne, aucun journal
   portant le texte (RG42, RG44, CA21).
2. Rien n'est masqué, bloqué ni sanctionné : le message part tel quel, octet pour octet (RG48, D30).
3. Une détection porte type, `match_start`, `match_end`, `detector_version`, `warned_before_send`,
   `sent_despite_warning` ; jamais une copie du texte, ni dans la détection, ni dans le registre, un journal, une
   alerte, un e-mail ou un export (RG45, RG46, C(26), CA23).
4. `sent_despite_warning` n'est vrai que si l'émetteur a été averti, et l'indicateur ne se forge pas par le client
   seul (forme fixée par A).
5. Le destinataire ne sait jamais qu'une détection a eu lieu : ses réponses brutes sont identiques à celles d'un
   message sans détection (RG50, CA24).
6. Les messages d'agent sont détectés aussi ; leur détection n'est lue que par un administrateur (RG49, CA25).
7. Corpus figé : on ajoute, on ne modifie ni ne supprime ; 0 faux positif sur la liste blanche, 0 régression, type
   juste à 100 %, rappel à 100 % sans obfuscation ; rappel global mesuré et consigné (`18` §6.5).
8. Signalement : liste fermée, commentaire obligatoire sur `autre`, 5 actifs au plus (valeur en table), confirmation
   au signalant, rien chez la personne visée ; décision typée et journalisée, le signalant apprend « traité » sans la
   mesure (RG79 à RG85, CA42 à CA44).
9. Un signalement visant un message d'agent est invisible de `influx_agent` et de l'administrateur auteur (C(27),
   RG140, T19 f) ; le signalant ne lit jamais `agent_author_account_id`.
10. Blocage : motif typé du côté de qui bloque, journalisé ; écriture fermée pour les deux parties, lecture
    conservée, message système `conversation.write_closed_by_block`, commercial alerté, fil non clos ; rien n'est
    supprimé ni dé-révélé (RG86, RG87, RG89, CA45, CA46).
11. Alerte d'événement : une ligne par fait, classée par un humain avec motif typé et journalisée ; aucune ne part
    vers Brevo ni Apollo, aucune ne porte de contenu de message (`15` RG64, RG69, RG70).
12. I-3 : chaque nuit, la chaîne est vérifiée (`audit.chain_checks`) et sa tête (empreinte, séquence, instant) part
    par e-mail transactionnel vers un destinataire hors de nos bases ; rupture ou trou : AL36 ; rien d'autre dans
    l'e-mail.
13. Écritures neuves par portes `SECURITY DEFINER`, `search_path` vide ; front par l'API seule ; texte brut ; tokens
    KEO, WCAG AA, libellés FR/EN externalisés ; aucun e-mail ni téléphone d'une partie affiché (D46).

## Lectures
- Tous : `12:351-438` (§D), `12:592-643` (§G).
- A : en plus `18:1120-1268`, `04:3365-3425`, `04:3828-3900`, `04:4386-4430`, `04:5370-5381`, `03:510-525`,
  `03:675-700`, `03:1268-1330`, `01:275-292`, `10:396-412`, `12:877-905`, `12:966-985`, `12@RG140`, `15:584-660`,
  `17:1299-1330`, `17b:1115-1125`, D30, D112, D113 ; code : 0130 (alertes), 0317 (blocages), 0405
  (`assert_message_writable`), 0433 (`send_message`), 0436 (`send_agent_message`), 0006 (`verify_chain`),
  `maintenance/periodic.ts:1-60`, `platform/internal-email.ts`.
- 01 : `18:1120-1268`. 02 à 04 : `l4h/modele.md` et les migrations citées. 05 à 07 :
  `conversations/member-routes.ts`, `conversations.ts`, `backoffice/team-selection-queue-routes.ts`.
- 08 à 10 : `17:1299-1330`, `17b:587-640`, `17b:1115-1125`, `apps/web/src/components/conversations/`,
  `apps/backoffice/src/components/agent-thread-view.ts`, `apps/backoffice/src/app/(app)/files/selections-equipe/`.

## Commits
| # | Titre imposé (Conventional Commits) | Contenu en une phrase |
|---|---|---|
| 01 | `feat(domain): the contact detector and its frozen corpus` | Détecteur pur, versionné, contexte de marque (N2, N3), corpus de 120 cas, TM7 et rappel consigné. |
| 02 | `feat(db): contact detections written with the message, and event alerts` | Détections dans la transaction d'envoi (membre et agent), classement, alertes d'événement, AL9 ; I-4. |
| 03 | `feat(db): reports, the reports queue and party blocks from a thread` | Signalements, file 10, C(27), motifs de blocage (P10), portes de blocage, écriture fermée, AL11 ; I-4. |
| 04 | `feat(worker): the nightly chain check publishes the audit head` | Tâche nocturne : `verify_chain`, e-mail de tête hors base, AL36 sur rupture ; I-3 ; I-4. |
| 05 | `feat(api): the pre-send contact check and detections at sending` | Contrôle préalable sans trace, envoi membre et agent avec détections ; CA20 à CA25. |
| 06 | `feat(api): a party reports and blocks from a thread` | Routes de signalement, blocage, levée, confirmation, plafond ; CA42 à CA46. |
| 07 | `feat(api): the reports queue, detections to classify and event alerts` | Routes de la file 10, du classement des détections et des alertes d'événement. |
| 08 | `feat(web): warning before sending, report and block` | Avertissement surligné, « Modifier » / « Envoyer quand même », signaler, bloquer, encart d'écriture fermée. |
| 09 | `feat(backoffice): the reports queue` | File 10 : liste, prise, décision typée, information du signalant. |
| 10 | `feat(backoffice): detections to classify and event alerts` | Liste des détections, détections sous le message, alertes AL9 et AL11 classées. |
| 11 | `test(e2e): a detected number, a report and a block` | L4H-E1 : avertissement, envoi malgré, signalement instruit, blocage ; budget mesuré. |
