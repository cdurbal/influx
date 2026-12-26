# Jalon L4G — Le commercial tient la conversation ; toute lecture d'agent est journalisée
> Source : `jalons/lot4-plan.md@L4G` · 2026-12-26 · Statut : à valider · Annexe : `l4g/annexe.md`

## Objectif et périmètre
Le commercial retrouve au backoffice ses conversations (entrée « Conversations », `12` RG153 à RG155), lit et écrit
dans les trois espaces (`17b` §3.4.b, D112), met en pause, reprend, clôt, rouvre, archive (`12` §B) et ajoute un agent
(`17b` §3.4.c). Toute lecture par `influx_agent` ou `influx_admin` passe par `messaging.read_conversation()`, qui
journalise puis sert (`03` §5, `12` RG55 à RG64, RG130 à RG134) ; le non-participant choisit son motif avant le premier
message (`17b` §3.4.a). L'administrateur lit le journal (`17b` §3.4.d), le classement X4 et l'alerte de RG61 ; X3 tourne
la nuit (I-11). P8 (veto) et P9 (réouverture après `affaire_signee`) sont tranchés par A. Gestes D113 : « À répondre »,
non-lus par espace, émojis, ouverture sur l'espace qui a du nouveau.
**Inchangé :** portes et réponses membres de 0433 et 0434 ; matrice état × canal de 0405 ; détection, signalement,
blocage (L4H) ; documents (L4I) ; échange direct, récapitulatif (L4J) ; téléphone (L4K) ; note interne et pipeline
(Lot 5) ; épingler, saisie en cours, « marquer non lu » (reportés, D113) ; aucun montant ni taux (D48, D78).

## Invariants
1. `influx_agent` et `influx_admin` n'ont aucun droit `SELECT` sur `messaging.messages` (ni sur `conversations`, selon
   A) : T5.1 = X1, en CI ; le seul chemin est `read_conversation()` (RG55, `03` §5.2).
2. Un appel = une conversation et un canal obligatoire, sans défaut ; la ligne de journal est écrite avant que la
   première ligne ne sorte ; aucun appel ne sert deux canaux (RG130, RG132, TA5, CA68).
3. Le journal porte compte, rôle, date, conversation, canal, motif typé, commentaire si `autre`, participation au
   moment de la lecture, écran, `request_id`, `read_session_id`, bornes, nombre renvoyé ; jamais contenu, extrait ni
   aperçu (RG58, T5.4) ; append-only, sans `UPDATE` ni `DELETE`.
4. Participant : `suivi_de_l_affaire` retenu seul, sur les trois canaux, sans écran ; non-participant : motif choisi
   avant le premier message, `suivi_de_l_affaire` refusé (RG56, RG57, RG131, RG132).
5. La participation est enregistrée, jamais une condition d'accès (T5.3) ; rôle membre, `aal1`, compte suspendu :
   refus (T5.6).
6. Liste : participant actif seulement ; recherche sur marque, créateur, campagne, référence, jamais sur le texte ;
   auteur, espace et date du dernier message sans extrait ; non-lus par espace dans l'ordre du sélecteur. Ouvrir la
   liste n'est pas lire (RG153 à RG155, `17b` §3.4.e).
7. Aucune lecture d'agent ne se voit d'une partie : la réponse brute de chaque route membre est identique avant et
   après la lecture d'un agent et son message dans l'aparté de l'autre partie (RG54, RG133, CA28, T19 d).
8. Pause, reprise, clôture, réouverture, archivage : agent seulement, motif typé, message système, transition
   journalisée (auteur, date, avant, après, motif) ; aucune suppression ; seul l'archivage à 90 jours est automatique
   (RG17 à RG25).
9. Un agent ajouté l'est avec un motif et un message système qui le nomme, visible des deux parties (`13` RG48).
10. Le journal se lit par un administrateur (tout) ou un agent (le sien) ; cette consultation et celle du classement
    X4 sont journalisées (RG59, T5.7, `15` RG23) ; alerte au-delà de 40 conversations distinctes en 24 h, seuil en
    table, sans blocage (RG61) ; X3 est une tâche nocturne avec alerte, jamais un test (`18` §T5).
11. Aucun e-mail ni téléphone d'une partie dans le fil (D46) ; aucun montant ni taux hors ce que A autorise (D78).
12. Texte brut, aucun rendu HTML (`15` RG13) ; front par l'API seule, `aal2` ; tokens KEO, WCAG AA, libellés
    externalisés (D36 : français en attente) ; écritures neuves par portes `SECURITY DEFINER`, `search_path` vide.

## Lectures
- Tous : `03:1378-1517` (§5), `12:439-515` (§E).
- A : en plus `12:244-310`, `12:1321-1350`, `12:1652-1680`, `12:1143-1148` (Q4, Q7, Q9), `04:3732-3834`,
  `04:4326-4370`, `17b:1030-1175`, `18:529-556`, `15:250-262`, D112, D113 ; code : 0404 (états, transitions), 0405
  (droits d'agent `600-640`), 0433 (portes membres), `maintenance/periodic.ts`, `backoffice/alerts.ts`.
- 01 à 04 : `l4g/modele.md` ; `0404:386-585`, `0405:211-430`, `0433:858-1180`.
- 05, 06 : `conversations/member-routes.ts`, `repository.ts`, `backoffice/introduction-queue-routes.ts`.
- 07 à 09 : `17b:1030-1175`, `20` §7, maquette `docs/audit-ux-ui/prototypes/ecran-22-messagerie.html` (D112) ;
  `apps/web/src/components/conversations/` (modèle), `BoNav.tsx`, `HomeReview.tsx`.

## Commits
| # | Titre imposé (Conventional Commits) | Contenu en une phrase |
|---|---|---|
| 01 | `feat(db): an agent reads a conversation only through the logged door` | Motifs, journal append-only par canal, `read_conversation()`, `REVOKE` de X1 ; I-4. |
| 02 | `feat(db): the agent's conversation list, header and sending` | Liste de l'agent participant, en-tête, curseur d'agent, envoi idempotent dans les trois espaces ; I-4. |
| 03 | `feat(db): agent gestures on a thread and adding an agent` | Pause, reprise, clôture, réouverture (P9), archivage, ajout d'un agent, messages système ; I-4. |
| 04 | `feat(db): the reading log, the X4 ranking and the X3 cross-check` | Lecture journalisée du journal et du classement, seuil RG61, rapprochement X3, archivage à 90 jours ; I-4. |
| 05 | `feat(api): the agent's conversations, logged reads and sending` | Routes de liste, fil, lecture par canal avec motif, curseur et envoi ; X2 (T5.5) statique. |
| 06 | `feat(api): thread gestures, the reading log and the nightly checks` | Routes des gestes, de l'ajout, du journal et de X4 ; tâches X3, RG61 et archivage. |
| 07 | `feat(backoffice): conversations list and the three-space thread` | Entrée « Conversations », liste, fil à trois espaces sans friction pour le participant. |
| 08 | `feat(backoffice): write, act on a thread and read with a reason` | Saisie par espace, émojis, gestes, ajout d'un agent, porte du motif, « Lire ce fil ». |
| 09 | `feat(backoffice): the reading log and the weekly X4 review` | Journal des lectures et classement X4, chaque consultation annoncée et journalisée. |
| 10 | `test(api): T19 d) member answers unchanged by an agent's read and write` | Charge utile brute des routes membres comparée avant et après lecture et aparté d'agent. |
| 11 | `test(e2e): a three-way conversation held by the agent` | L4G-E1 : participant, non-participant motivé, journal ; budget mesuré. |
