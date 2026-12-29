# Jalon L4K — Deux gestes sur téléphone, accueils et cloche, campagne corrigée après publication ; clôture du Lot 4
> Source : `jalons/lot4-plan.md@L4K` · 2026-12-29 · Statut : à valider · Annexe : `l4k/annexe.md`

## Objectif et périmètre
Dernier jalon du Lot 4 (`18` §10, Lot 4) :
1. **Campagne corrigée après publication** (`09` RG7, RG94, CA6, CA7, Q12) : la marque, ou un agent avec motif, corrige
   une campagne `published` ou `paused` ; régime « re-validation » ou « effet immédiat » ; candidats prévenus.
2. **Accueils et cloche** (`17` M1, C1, §6.5) : « À traiter » reçoit mises en relation à accepter et messages non lus ;
   la cloche de l'en-tête agrège les mêmes éléments, et rien d'autre.
3. **Deux gestes sur téléphone** (D58, P13, RUCS-4) : file 8 (prendre, valider, refuser) et conversation dont l'agent
   est participant (lire, répondre) ; le reste garde l'écran « poste de travail » (`17b` §1.7).
4. **Reliquat** : EC-L4B-2 (`10` RG54, `source_search_query_id`).
P13 (conditions de session), Q12 et le modèle sont tranchés par A ; les vues téléphone par B, avant tout code.
**Inchangé :** révélation, affaire, journal de lecture (L4G), détecteur (L4H), documents (L4I), échange direct et
récapitulatif (L4J) ; instantané `campaign_published_snapshots` (0308) dans sa forme ; aucun montant ni taux (D48, D78).

## Invariants
1. Un champ du régime « re-validation » modifié sur une campagne publiée la fait passer en `pending_review` ; tout
   créateur lit l'instantané précédent, octet pour octet, jusqu'à la décision : jamais une page vide (CA6, cas limite 940).
2. Effet immédiat sans examen pour la seule liste de RG7 (report de la date limite, hausse du plafond, nombre de
   créateurs, budget total interne, notes internes) ; avancer la date ou baisser le plafond suit la règle écrite par A (CA7).
3. Toute modification d'une campagne publiée écrit `campaign.updated` avec son régime (`04:603`) ; celle d'un agent
   garde ancienne et nouvelle valeur, motif, nom, et l'annonceur en est informé (RG94).
4. La décision d'un agent porte sur la version examinée ; une modification postérieure revient en file 7 avec
   « modifié après examen » (cas limite 977).
5. Q12 : seuls les candidats d'une candidature non close sont prévenus, sans texte de la campagne ni champ interne ;
   aucune notification ne trahit un champ interne (tranche, budget total, notes) ; le retrait de L4B reste le seul geste.
6. Accueils et cloche : une seule source servie par l'API, propre au compte appelant, actionnable seulement ; ni texte
   de message (`12` RG90, RG155), ni identité avant révélation (D45), ni montant, ni compteur de vues (`06` RG77) ;
   bloc absent à zéro élément.
7. RG54 : `source_search_query_id` écrit à la création, seulement pour une recherche de la même marque, une fois ;
   jamais servi au créateur.
8. Téléphone (sous 768 px de large ou 500 px de haut) : seules la file 8 et les conversations de l'agent participant
   montent ; pause, clôture, archivage, ajout d'un agent et toute autre page restent derrière l'écran « poste de
   travail » ; seuils en CSS et lus par `small-window.ts` seul (RU-20).
9. Une vue téléphone qui agit porte la bande d'environnement et l'identité (RUCS-4) ; cibles de 44 px.
10. Les conditions de session de P13 sont tenues par le serveur là où A les exige ; le masquage d'écran n'est jamais
    présenté comme une mesure de sécurité (`17b` §1.7). Ouvrir un fil sur téléphone est journalisé comme au poste (`12` RG56).
11. Écritures par portes `SECURITY DEFINER`, `search_path` vide ; front par l'API seule ; tokens KEO, WCAG AA ;
    libellés membres FR/EN externalisés, backoffice en français (D36) ; aucun e-mail ni téléphone d'un membre (D46).

## Lectures
- Tous : `09@RG7`, D58+ ; `l4k/modele.md` après A, `l4k/vues-telephone.md` après B.
- A : `09:150-258`, `09:790-800`, `09:938-942`, `09:975-979`, `09:1018-1022`, `09:1068-1080`, `09:1485-1495` ; `04:1464-1480`,
  `04:2040-2105`, `04:603` ; `17:649-700`, `17:1397-1452`, `17:2192-2215` ; `10:636-645` ; `17b:339-368` ;
  `02:2686-2710` ; migrations 0303, 0305, 0307, 0308, 0309 (guard, `correct_campaign_field` 1187-1470), 0339, 0402 ;
  `identity/backoffice-session.ts`, `identity/settings.ts`.
- B : `17b:330-390`, `17b:652-774`, `17b:1143-1175`, `17:155-185`, `17:649-700`, `17:1397-1452`, `17:2192-2215`,
  `20:55-65` ; `archives/jalons/ruc/annexe.md:160-170`.
- 01 à 03 : migrations ci-dessus, `apps/api/src/domains/campaigns/`, écrans `apps/web/src/components/campaign/`.
- 04, 05 : `member-home-view.ts`, `BrandHome.tsx`, `CreatorHome.tsx`, `MemberShell.tsx`. 06 : 0401, 0408, 0418, 0420.
- 07 à 09 : `small-window.ts`, `SmallScreenGuard.tsx`, `Shell.tsx`, `ClaimedEntryFrame.tsx`,
  `IntroductionQueueScreen.tsx`, `AgentConversationsScreen.tsx`, `AgentThreadScreen.tsx`.

## Commits
| # | Titre imposé (Conventional Commits) | Contenu en une phrase |
|---|---|---|
| 01 | `feat(db): correct a published campaign under the two regimes of 09 RG7` | Garde membre et `correct_campaign_field` ouverts à `published`/`paused`, instantané gardé, file 7, `campaign.updated`, candidats à prévenir ; I-4. |
| 02 | `feat(api): the correction routes of a published campaign and the candidates notice` | Routes marque et agent, régime servi, e-mail Q12 aux candidats, information de la marque (RG94). |
| 03 | `feat(web): the brand corrects a published campaign, the last validated version stays` | Édition d'une campagne publiée, régime annoncé avant l'envoi, ligne C8 « campagne modifiée » ; « Corriger un champ » au backoffice. |
| 04 | `feat(api): what awaits an answer, one source for the homes and the bell` | Agrégat par compte : mises en relation à accepter, fils non lus, campagnes refusées ; sans texte ni identité. |
| 05 | `feat(web): the homes and the bell list what awaits an answer` | « À traiter » de M1 et C1 complété, cloche de l'en-tête avec son compte, bloc absent à zéro. |
| 06 | `feat(api): a contact request keeps the search it came from (10 RG54)` | `source_search_query_id` transmis depuis la recherche, contrôlé, écrit une fois ; I-4 si une porte change. |
| 07 | `feat(api): the backoffice session conditions on a phone (D58, P13)` | Conditions serveur écrites par A §1 ; ligne ignorée si A n'en exige aucune. |
| 08 | `feat(backoffice): queue 8 on a phone, take, validate or refuse (D58)` | Liste puis entrée plein écran, trois gestes, réauthentification gardée, bandes RUCS-4. |
| 09 | `feat(backoffice): conversations on a phone, read and reply only (D58)` | Liste puis fil plein écran, saisie, aucun geste de pause, clôture, archivage ni ajout. |
| 10 | `test(e2e): corrected campaign, homes and the bell, the two phone gestures` | L4K-E1 à E3 ; budget mesuré. |
