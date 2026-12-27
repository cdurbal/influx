# Jalon L4G — annexe

## Tests
| Identifiant | Niveau | Ce qu'il prouve | Ligne |
|---|---|---|---|
| L4G-T1 | base | T5.1 (= X1 : aucun `SELECT` d'agent ni d'admin), T5.2 (une ligne par appel), T5.3 (participation enregistrée, jamais condition), T5.4 (aucun contenu), T5.6 (membre, `aal1`, suspendu refusés) ; TA5 et T19 a) sur `conversation_access_log.channel` ; motif préalable, `suivi_de_l_affaire` refusé au non-participant (CA29 à CA32, CA67, CA68) | 01 |
| L4G-T2 | base | Liste : participant actif seulement, recherche sans texte de message, dernier message sans extrait, non-lus par espace, « À répondre » ; curseur d'agent jamais accusé (CA28) ; envoi idempotent dans les trois espaces (RG153 à RG155, RG52, RG116) | 02 |
| L4G-T3 | base | Gestes : pause, reprise, clôture, réouverture, archivage, motif, message système, transition journalisée, refus d'une partie ; écriture selon l'état (CA69, CA71) ; ajout d'un agent nommé ; CA67 (l'agent ajouté lit l'aparté, message antérieur compris, une ligne de journal à ce canal) ; P9 selon A | 03 |
| L4G-T4 | base | T5.7 (lecture du journal journalisée) ; classement X4 journalisé, apartés non participants isolés (RG134) ; alerte à 41 conversations sur 24 h, seuil en table (CA33) ; rapprochement X3 rendu ; archivage à 90 jours, bornes comprises (90 jours exacts archivé, 90 jours moins une minute en attente) | 04 |
| L4G-R1 | route | Liste, fil, lecture par canal, curseur, envoi : `aal2`, 404 unique, 400 sans canal ou sans motif, `read_session_id`, `no-store`, aucune coordonnée ni montant (T1, T14, T16) | 05 |
| L4G-X2 | statique | T5.5 (= X2) : `messaging.messages` n'apparaît que dans le `repository.ts` déclaré et la liste fermée des fonctions SQL | 05 |
| L4G-R2 | route | Gestes, ajout, journal, X4 : motifs fermés, 409 par état, admin et agent ; tâches X3, RG61 et archivage dans `periodic.ts` | 06 |
| L4G-R3 | route | T19 d) côté agent : réponses brutes de liste, fil et compteurs d'une partie identiques avant et après lecture d'agent et message d'agent dans l'aparté de l'autre partie | 10 |
| L4G-S1 | e2e | Liste (non-lus par espace, sans extrait), fil à trois espaces, bandeau « Lecture enregistrée », aucun écran de motif pour le participant | 07 |
| L4G-S2 | e2e | Saisie par espace et phrase d'audience, émojis ; pause, clôture, réouverture ; ajout d'un agent ; porte du motif avant tout message | 08 |
| L4G-S3 | e2e | Journal des lectures (admin) et classement X4, l'annonce « Cette consultation est enregistrée » | 09 |
| L4G-E1 | e2e | Bout en bout : le participant répond dans le commun et un aparté, la partie le lit ; un non-participant motive sa lecture ; la ligne paraît au journal | 11 |

Planchers : T1, T14, T16, T18 et T19 restent verts ; `t1-anonymisation` reçoit l'inventaire des routes neuves ;
`expected-rights.ts` suit chaque droit retiré ou ajouté. Budget e2e : **20 s** (07 : 4 s, 08 : 5 s, 09 : 3 s, 11 :
8 s), mesuré en suite et noté au `run.md` ; éclats sous 7 min 30.

## CA → test (critère de fin : CA28 à CA34, CA60, CA67, CA68, CA75)
Identifiants vérifiés par `Grep` au 2026-12-27 (`fix-3`) ; la clôture cite ce tableau.
| CA | Preuve (identifiant) ou renvoi | Note |
|---|---|---|
| CA28 | L4G-R3 (`t19-member-routes.test.ts`, « L4G-R3 T19 d) … ») ; L4G-T2 (`l4g-agent-conversations.test.ts`, « the agent's cursor is never a read receipt ») | Octets bruts des routes membres avant et après lecture d'agent ; au niveau base, le curseur d'agent ne change pas le cadre de la partie. |
| CA29 | L4G-T1 (T5.1 : trois cas « L4G-T1 T5.1 … » de `l4g-agent-read.test.ts`) | Aucun droit de lecture de `influx_agent` ni `influx_admin` ; en CI. |
| CA30 | L4G-T1 (T5.3, « forces suivi_de_l_affaire on the participant ») ; L4G-S1 (`backoffice-conversations.spec.ts`) | Base : motif retenu ; écran : aucun écran de motif pour le participant. |
| CA31 | L4G-T1 (T5.3, motif préalable, commentaire pour `autre`) ; L4G-S2 (`backoffice-conversations.spec.ts`, porte du motif) | Base : motif exigé, `autre` sans commentaire refusé ; écran : porte avant tout message. |
| CA32 | L4G-T1 (T5.4, « has no column of content ») | Colonnes de la ligne et absence de tout extrait. |
| CA33 | L4G-T4 (« L4G-T4 CA33 … », deux cas) | 40 sans alerte, 41e avec AL13, accès servi, seuil lu en table. |
| CA34 | L4G-T4 (« L4G-T4 CA34 … ») ; L4G-R2 (`conversation-supervision-routes.test.ts`, « an administrator reads every line, an agent his own ») ; L4G-S3 | L'administrateur lit tout, l'agent les siennes. |
| CA60 | L4G-S1 (`backoffice-conversations.spec.ts` : message de la marque en aparté, ouverture par le participant sans écran, lecture du seul canal `advertiser_private`) ; L4G-T1 (T5.2, ligne de journal portant le canal et `suivi_de_l_affaire`) | La preuve citée au départ, L4G-E1, fait écrire l'agent dans l'aparté ; la marque écrit d'abord dans S1 et T1. |
| CA67 | L4G-T3 (« L4G-T3 CA67 … », `l4g-thread-gestures.test.ts`) ; message système : L4G-T3 (« adds an agent … ») | Cas neuf de `fix-3` : message de l'aparté créateur, ajout de B, B le lit, une ligne de journal à ce canal, participation enregistrée. Le bandeau nommant l'agent est un écran, non prouvé par un test de ce jalon. |
| CA68 | L4G-T1 (T5.2, « serves the participant the ONE channel asked, … exactly one row per call » ; T5.3, « keeps a read session … across the channels of one thread ») ; L4G-S2 (porte du motif) | Un appel, un canal, une ligne ; le non-participant motivé lit le commun puis l'aparté : une ligne par canal. Les cas de base emploient `controle_qualite` ; `continuite_de_service` (même liste, même règle) n'y est pas nommé. |
| CA75 | L4G-T2 (`l4g-agent-conversations.test.ts`, « the agent's cursor is never a read receipt ») | Aucun accusé affiché à la partie après lecture de l'agent ; côté agent, pas d'accusé dans les écrans (L4G-S1). |

## Critère de fin
Clôture du 2026-12-27 (ligne C). Preuves locales ; la CI n'a tourné sur aucun commit du jalon avant le push de clôture.
- [x] T5.1 vert en CI (L4G-T1) ; X2 vert (L4G-X2). Preuve : suite base verte sur base remise à zéro (`l4g-agent-read.test.ts`, trois cas « L4G-T1 T5.1 … ») ; X2 dans la suite unitaire de l'API (`message-read-path.test.ts`). Le run de CI est cité au reliquat (`21` §8, L4G-CI).
- [x] Conversation à trois tenue de bout en bout en local (L4G-E1) : **tenue** (`backoffice-conversation-journey.spec.ts` ; suite e2e locale 405/405, 13,5 min). Sur `staging` : CI verte et migrations `0435` à `0438` appliquées, et la tenue par le fondateur : **non tenu à la clôture**, au reliquat (`21` §8, L4G-STG), aucun accès agent à `staging`.
- [x] Lecture hors participant motivée et visible au journal : L4G-T1 (T5.3), L4G-S2 (porte du motif), L4G-S3 (journal), L4G-E1.
- [x] CA28 à CA34, CA60, CA67, CA68, CA75 : tableau « CA → test » ci-dessus. Réserves dites : CA67 (bandeau nommant l'agent : écran sans test), CA68 (`continuite_de_service` non nommé) ; L4F-CA28 et L4F-CA60 soldés ici.
- [x] I-11 : X3 nocturne et X4 en place (L4G-T4, L4G-R2) ; P8 et P9 écrits (A, `jalons/lot4-plan.md`). X3 `ok` sur `staging` : L4GS-1 au reliquat.
- [x] Constats UX « bloquant » et « jalon » corrigés (`fix-1`, validé) ; revue soldée pour ses bloquant et jalon (`fix-2`, `fix-3`), le reste au reliquat ; attestation I-4 de `0435` à `0438` en commit séparé (`security-reviewed: 2026-12-27`).

## Écarts, décisions ouvertes, risques
- **P8** : avis d'`expert-cybersecurite` à rendre par A (accepté par le fondateur, D113) ; texte des CGU : juriste.
- **P9** : hypothèse « agent, avec motif » ; A tranche avec les grilles `product-owner` et `expert-paiement-facturation`.
- **T5.1 sur `conversations`** : 0404 donne aux agents un `SELECT` par colonne en `aal2` ; `has_table_privilege` ne
  voit pas un droit par colonne. A dit si ce droit est retiré (liste par porte) et quelle assertion vaut X1.
- **X3** : `pg_stat_statements` exige un droit de lecture des statistiques au rôle du worker ; A dit si c'est tenable
  sur Supabase hébergé, sinon la forme dégradée et son alerte.
- **En-tête** : `17b` §3.4.b montre un montant d'affaire ; D78 et le Lot 5 (pipeline) : A dit ce qui s'affiche.
- **RG21** (alerte après 14 jours de silence) et note interne : avec le pipeline (Lot 5), sauf avis contraire de A.
- **Risque** : retirer un droit lu par un écran existant casse le backoffice ; 01 le vérifie avant le `REVOKE`.

## Revue

UX (ligne U) : `l4g/ux.md` ; J1 à J5 soldés par `fix-1` (validé par le fondateur).

### L4GR — `testeur` et `expert-cybersecurite`, ligne R (2026-12-27), plage `a0092df5..78c657ce`
`testeur` : non prêt à clore ; 1 bloquant, 1 jalon, 4 avant production, 3 plus tard. `expert-cybersecurite` :
0 bloquant, 0 jalon, 3 avant production, 6 plus tard ; `main` et `staging` : rien ne bloque ; `production` autorisée
sous L4GS-1 à L4GS-3, C2 et C3 (P8). Correctifs : `fix-2` (L4GT-1) et `fix-3` (L4GT-2, avec L4GT-7), à valider par le
fondateur ; le reste au reliquat (`21` §8, à la clôture).
Contrôles tenus (sécurité) : I-4 de 0435 à 0438 (propriétaires NOLOGIN, NOINHERIT, sans BYPASSRLS ;
`SECURITY DEFINER` à `search_path` vide ; aucune exécution `PUBLIC`) ; A10 et X1 ; journal écrit avant la première
ligne servie, append-only ; T5.6, T5.7 ; D47, RG54, RG133 ; D46, D78 ; T14, T15 ; l'avis P8 tient.
- L4GT-1 · **bloquant** · `fix-2` : `pnpm test:unit` rouge depuis L4G (`c331eb95`, ligne 07).
  `apps/api/tests/brevo-guard.test.ts` l. 62-64 : la regex `BREVO_PATH` (l. 22) compte `conversations` parmi les
  segments de l'API Brevo ; `BACKOFFICE_PAGE_MODELS` de `packages/contracts/src/route-models.ts` (l. 384-387) a reçu
  quatre chemins d'écran (`/conversations`, `/conversations/:id`, `/conversations/:id/createur`,
  `/conversations/:id/marque`), atteignables depuis `main.ts` et pris pour des appels Brevo. Les notes des lignes 10
  et 11 (« brevo-guard » préexistant) sont fausses. Correctif : retirer l'inventaire des pages front du balayage, ou
  ne tester que les chaînes passées à `fetch` ; un cas témoin prouve que `/conversations` reste trouvé dans un
  fichier qui appelle Brevo ; la route d'écran n'est pas renommée.
- L4GT-2 · **jalon** · `fix-3` : (a) traçabilité : CA29, CA30, CA31, CA32, CA60, CA67, CA75 ne sont nommés dans
  aucun test L4G. Ils sont couverts sous d'autres noms (CA29 : T5.1, L4G-T1 ; CA30, CA31 : T5.3 ; CA32 : T5.4 ;
  CA60 : L4G-E1 ; CA75 : `l4g-agent-conversations.test.ts` l. 1038, L4G-T2), sauf CA67, couvert à moitié : aucun cas
  « message dans un aparté, puis ajout de l'agent B ; B lit l'aparté, reçoit le message antérieur, une ligne de
  journal porte ce canal ». Correctif : un tableau CA → identifiant pour la case « CA28 à CA34, CA60, CA67, CA68,
  CA75 » du critère de fin, et ce cas (`l4g-thread-gestures.test.ts` ou `l4g-agent-read.test.ts`). (b) archivage à
  90 jours exacts : `l4g-supervision.test.ts` l. 880-985 n'essaie que 91 et 60 jours ; l'opérateur
  `closed_at <= now() - make_interval(days => v_days)` (0438 l. 826) n'est épinglé par aucun cas. Correctif : un fil
  fermé à exactement 90 jours (archivé) et un à 90 jours moins une minute (attend).
- L4GT-3 · avant production : budgets e2e à l'horloge murale (`backoffice-conversations.spec.ts` l. 171, 347-348,
  572 ; `backoffice-conversation-journey.spec.ts` l. 367), instables sur runner lent ; n'asserter en CI que le plafond
  de 20 s.
- L4GT-4 · avant production : RG61, fenêtre exacte (23 h 59 et 24 h 01) et « distinctes » (40 conversations lues
  trois fois ne lèvent pas AL13) non épinglées (`l4g-supervision.test.ts` l. 641).
- L4GT-5 · avant production : la CI n'a tourné sur aucun commit du jalon ; éclats sous 7 min 30 non prouvés, à
  vérifier au premier run qui suit le push de clôture.
- L4GT-6 · avant production : T5.1 ne regarde que les fonctions portant `body` dans `proargnames` et une liste
  `SEALED` écrite en dur (`l4g-agent-read.test.ts` l. 51, 450) ; préférer un test générique par le catalogue.
- L4GT-7 · plus tard, soldé par `fix-3` : plancher `reading-log-view` à 9 dans `apps/backoffice/tests/case-floors.ts`
  pour 11 cas.
- L4GT-8 · plus tard : le détecteur SQL de X2 ne voit ni les corps `as '…'` ni les identifiants entre guillemets.
- L4GT-9 · plus tard : T19 d) ne compare pas le refus d'un membre qui demande l'aparté de l'autre partie.
- L4GS-1 · avant production : sans ADMIN OPTION de `postgres` sur `pg_monitor` (0438 l. 194-207), X3 répond
  `unavailable` en permanence sur l'hébergé ; après le push de clôture, vérifier l'absence du NOTICE « holds no ADMIN
  OPTION » au journal de migration de la CI, et que le premier rapport nocturne de `staging` est `ok` (relevé par le
  fondateur).
- L4GS-2 · avant production : le détecteur de lecture directe de X3 (0438 l. 721-722) est ancré sur `select`, `with`,
  `copy` et sur `messaging.messages` qualifié ; lui échappent `TABLE messaging.messages`, `EXPLAIN ANALYZE`,
  `DECLARE CURSOR`, `INSERT … SELECT`, `CREATE TABLE AS`, le nom non qualifié et les blocs `DO`. Correctif : retirer
  l'ancrage sur le verbe, compter toute instruction de premier niveau qui nomme `messages` sauf `INSERT … VALUES`,
  documenter le reste au runbook.
- L4GS-3 · avant production : les conditions C1 à C3 de P8 (`jalons/lot4-plan.md` l. 17 : C1 X3 et AL74 actifs ;
  C2 accès Supabase et Railway de production limités à deux personnes nommées sous MFA ; C3 CGU du juriste) manquent
  au §8 de `21`, et C2 n'est écrite dans aucun runbook ; les reporter mot pour mot au reliquat comme porte
  `production`.
- L4GS-4 · plus tard : `stats_dealloc` non pris dans l'issue de X3 (0438 l. 735-745).
- L4GS-5 · plus tard : un agent ajouté, ou un administrateur qui s'ajoute, lit ensuite en participant, hors des
  colonnes de X4 (0437 l. 602-668) ; colonne d'ajouts à prévoir.
- L4GS-6 · plus tard : `before` accepte 19 chiffres au-delà du bigint maximal, réponse 500
  (`packages/contracts/src/backoffice-conversations.ts` l. 309-312).
- L4GS-7 · plus tard : cadre et activité, non journalisés, donnent la date du dernier message de chaque aparté
  (0436 l. 535-686 ; choix de `l4g/modele.md` §2, D132).
- L4GS-8 · plus tard : `surface` et `read_session_id` fournis par le client (0435 l. 457-465).
- L4GS-9 · plus tard : rétention de trois ans sans purge, AL13 jamais poussée (0435 l. 146-205) ; e-mail au Lot 5,
  purge au Lot 6.
- I-4 · clôture, commit séparé : `security-reviewed: 2026-12-27 covers e406702f e4b15ee1 d395cb47 561bc4b9 8af3830a
  a75912cb c331eb95 db36ca52 daeda026 f3086bc8 37f330ac 78c657ce` (vérifiés par `git rev-parse`) ; `fix-2` et
  `fix-3`, tests et documentation seuls, n'y entrent pas.
- Reliquat (`21` §8, clôture) : L4GT-3 à 6, L4GT-8, L4GT-9, L4GS-1 à 9 (L4GS-3 : C1 à C3 mot pour mot), une ligne
  chacun ; L4GT-7 soldé par `fix-3`.
