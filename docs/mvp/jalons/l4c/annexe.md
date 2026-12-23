# Jalon L4C — annexe

## Tests
| Identifiant | Niveau | Ce qu'il prouve | Ligne |
|---|---|---|---|
| TM3.1 | base + intégration | Deux prises simultanées : une seule passe ; l'autre reçoit 409 avec le nom du titulaire et l'heure | 01, 02 |
| TM3.2 | base | Un verrou à 30 min (valeur lue en table) redevient prenable ; `introduction.claim_expired` écrit | 01 |
| TM3.5 | base | `sla_due_at` et le délai affiché suivent `backoffice.sla_policies` modifiée en test | 01, 02 |
| TM3.6 | intégration | Refus sans motif ou d'une autre liste : refusé ; refusé, l'initiateur lit le message neutre, la partie visée rien | 03 |
| T15.2 à T15.5 | intégration | 429 sur la liste et l'ouverture, par compte et par adresse, journalisé avec le compte | 02 |
| L4C-M1 | base | RG35 : un agent détenteur d'un compte partie ne voit l'entrée ni en liste ni en compteur, ni par identifiant | 01 |
| L4C-M2 | base | Mesures RG107 sur un jeu daté : médiane, 9ᵉ décile, part hors délai, refus par motif, par agent et semaine | 01 |
| L4C-R1 | intégration | Deux acceptations : valider sans confirmation ⇒ `reveal_confirmation_required`, rien écrit ; sans R frais ⇒ 403 | 03 |
| L4C-R2 | intégration | Réattribution : motif typé exigé, `other` sans commentaire refusé, historique à deux lignes | 03 |
| L4C-L1 | intégration | Une ouverture = une ligne `introduction.reviewed` ; la liste n'en écrit aucune et ne sert aucun nom réel ni pseudo | 02 |
| L4C-E1 | e2e | Deux agents, une entrée : un seul décide ; délai affiché ; l'initiateur lit le refus motivé, l'autre partie rien | 07 |
| T16 | unitaire | Aucun champ de montant, tarif ou taux dans les schémas de réponse de L4C | 02, 03 |

Planchers : TM3.1, TM3.2, TM3.5, TM3.6 chacun nommé dans un titre ; T15 sur chaque route de liste et d'ouverture ;
aucun attendu antérieur affaibli (`matching-intro-claims`, `matching-intro-decisions`, `t2-rls-matrix`, `t4-roles`).
**Budget e2e : 20 s pour le jalon** (05 et 06 : un cas chacun ; 07 : le parcours à deux agents), mesuré par 07.

## Critère de fin
- [x] Deux agents, une entrée : un seul décide — TM3.1 vert en base (803/803 sur 34 fichiers, 2026-12-23) ; L4C-E1 joué dans
      la suite e2e locale : 385/385 en 12,4 min, planchers de cas atteints (HEAD `91a2571a`, `run.md` modifié).
- [ ] Délai affiché — TM3.5 vert en base ; **ouverte : captures** (non prises) ; EN : écart D36 (L4CT-6).
- [x] Refus motivé reçu par son seul auteur — TM3.6 vert en base ; L4C-E1 vert (suite e2e locale, 385/385) ; e-mail : rendu en L4D (EC-L4B-1).
- [ ] Tableau de bord mesuré — L4C-M2 vert en base ; **ouverte : capture** (non prise).
- [ ] Script `staging` `--decide` : **ouverte** — aucun accès direct à `staging` depuis ce VPS (`CLAUDE.local.md`) ; vert en local,
      transaction annulée (L4CT-4).
- [ ] `pnpm check` puis `pnpm test:e2e` verts ; CI du dernier commit de code verte, éclats sous 7 min 30 — check sauf
      `format:check` de `CLAUDE.local.md` (local) verts ; e2e locale 385/385 avec Google Chrome 159, **non le Chromium 156 de la CI**
      (CDN refusé ici). CI : run `51381651927` sur `58aee6a1` vert, « Migrate staging » success, « Migrate production » skipped
      (`0421` à `0424` appliquées sur `staging`) ; CI du push de clôture `00d38596` : run `51394818704` vert (documentation seule, contrôles légers, jobs lourds ignorés).

## Écarts, décisions ouvertes, risques
- **D78 contre `17b` §3.1 et `13` RG32, RG33 :** blocs « tarifs exacts », « tarif proposé », alerte « écart
  tarifaire » et colonne de fourchette retirés ; A le consigne (aucun tarif créateur n'existe en base).
- **Maquette :** aucune maquette de la décision d'une mise en relation ; référence = écrans 5, 16 et 4 validés (D109)
  plus `17b` §3.1. Si A juge qu'une maquette s'impose, A ajoute une ligne `fondateur` avant 04 : arrêt.
- **Alertes :** A1 à A3 seulement (A4 à A9 : L4D à L4J ; A10 : mesure au tableau de bord, alerte plus tard, à
  trancher par A) ; escalade administrateur à J+1 (D49) par le mécanisme existant des files, à confirmer par A.
- **Historique de bloc 2 et 3** (mises en relation ouvertes, affaires, refus, taux) : définitions fixées par A ; rien
  qui expose à la marque une donnée du créateur (`13` RG84).
- **E-mail de refus :** mis en file par `reject_introduction` (L4A) ; rendu L4D. L4C prouve la réception à l'écran.
- **Script `staging`** : exécution soumise aux règles de l'environnement qui lance la clôture (`CLAUDE.local.md`
  interdit `staging` sur le VPS de développement) ; à défaut, la case reste ouverte avec motif.
- **Risque D45 :** liste et dossier montrent aux agents deux identités non révélées : journal (invariant 5), RG35,
  débit (T15).

## Revue
(rempli par `/jalon-run` : L4CT-n, L4CS-n, L4CU-n, une ligne chacun)

**Passe U (`expert-ux`, 2026-12-23).** Rapport rendu sans fichier : cette section fait foi. Fondateur, 2026-12-23,
mot pour mot : « je reprends avec tous les fix ». Jalon 3 (L4CU-1 à -3) · non bloquants pris par fix-3 : 2 (L4CU-4,
-6) · plus tard 1 (L4CU-5). `BC` = `apps/backoffice/src/components/`.

| Id | Écran · fichier:ligne | Défaut | Correctif | Gravité · ligne |
|---|---|---|---|---|
| L4CU-1 | 16 (refus par motif) et 5 (sélecteur du refus) · `BC/introduction-queue-view.ts:193`, `apps/backoffice/src/messages/fr.ts:5770-5787`, `apps/backoffice/tests/introduction-queue-view.test.ts:404` | `reasonWords` replie sur le code : `suspected_circumvention` et `application_other` s'affichent en code brut ; le test :404 fige ce repli. Relevé en écrivant fix-1 : `not_retained` et `application_not_retained` (`0412:43-47`), offerts à l'agent, ont le même défaut | libellés FR « Soupçon de contournement », « Autre (candidature) » (et « Non retenue », « Non retenue (candidature) », proposés) ; test unitaire : aucun code actif de `matching.rejection_reasons` ne tombe dans le repli | jalon · fix-1 |
| L4CU-2 | message à l'initiateur (`13` RG83) · `apps/api/src/locales/{fr,en}/introduction-reasons.json`, jumeaux `apps/web/src/locales/{fr,en}/introductions.json:360-362` | `creator_unavailable` et `account_unavailable` désignent le créateur : la marque lit la décision comme celle de l'autre partie (`13` RG85, RG84) | FR « INFLUXX ne peut pas donner suite à cette demande pour le moment. », EN « INFLUXX cannot follow up on this request at the moment. » ; avis `product-owner` (RG85) consigné ; `13` RG83 et CA23 amendés | jalon · fix-2 |
| L4CU-3 | 16 · `BC/QueueTemplate.tsx:479` (`aside`), `BC/IntroductionQueueScreen.tsx:116-129` | les mesures de la file, rendues entre l'en-tête et les filtres, repoussent la liste | alertes A1 à A3 en tête ; mesures sous le tableau, ou repliées par défaut | jalon · fix-3 |
| L4CU-4 | 5, de 1 024 à 1 280 px · `BC/IntroductionReviewBlocks.tsx:55-104` (`FoldingSection`) | les deux parties s'ouvrent dépliées ; `17b` §3.1 : marque repliée pour une candidature, créateur replié pour une demande de contact | repli initial selon `origin`, CSS `max-xl` seul, aucune largeur lue en JS | non bloquant · fix-3 |
| L4CU-5 | 5, dialogue de révélation · `BC/ui/Dialog.tsx` | pas d'`aria-describedby` vers le récapitulatif ; manque du `Dialog` commun, transverse | `aria-describedby` porté par le `Dialog` commun, hors L4C | plus tard · reliquat `21` §8 (`cloture.md` point 5) |
| L4CU-6 | 16 · `apps/backoffice/src/messages/fr.ts:5690` (`introductionQueue.lead`) | « Aucun montant n'est affiché. » en tête de la liste | phrase retirée | non bloquant · fix-3 |

**Revue groupée R (2026-12-23, `fdad23ec^..d8c19366`, CI verte `51343900140` sur `d8c19366`).** Rapports rendus sans
fichier : cette section fait foi. 16 constats, 0 bloquant : jalon 4 (L4CT-1 à -3 : `fix-4` à `fix-6` ; L4CS-1 :
`fix-7`), avant production 4 (L4CT-4 à -6, L4CS-6), plus tard 8 (L4CT-7 à -10, L4CS-2 à -5). Lignes `fix` **à valider
par le fondateur** ; « avant production » et « plus tard » au reliquat de `21` §8, une ligne chacun.
- `testeur` (lecture et artefacts de la CI ; aucune suite rejouée, mutations jugées par lecture, écrans sur le code) :
  **pas prêt à livrer tant que L4CT-1 à -3 ne sont pas corrigés** (trois tests, aucun code applicatif, `0421` intacte).
  Passés : identifiants de § Tests dans un titre ; planchers = nombre de cas, jamais baissés ; attendus de
  `matching-intro-claims`, `-decisions`, `t2-rls-matrix`, `t4-roles`, `t16-commission` intacts (`expected-rights.ts` :
  ajouts, et quatre `SELECT` de `influx_intro_owner` documentés, `0421:872`) ; **budget e2e mesuré : 5,7 s** pour
  L4C-E1 (éclat 1/3), sous 20 s, la note « budget non mesuré » de 07 est levée ; les quatre mutations annulées
  rougissent (verrou de la prise, masque RG35, `other` sans commentaire, `p_confirm_reveal` forcé). Bords : deux prises
  dans la même milliseconde couvertes par la course de L4A (`matching-intro-claims.test.ts:742`) ; échéance franchie
  pendant la lecture sans objet (`now()` stable, `asOf` de la même transaction) ; les autres, L4CT-3, -7, -8.
- `expert-cybersecurite` (lecture fichier par fichier, rien de lancé) : `main` et `staging` non bloqués (D71) ;
  **veto explicite sur `production` tant que L4CS-1 n'est ni corrigé (`0424`, test rouge d'abord) ni arbitré par le
  fondateur** ; L4CS-6 à lever aussi avant `production`. Sans écart : invariants 1 à 7 et 12 ; T15 (liste et ouverture
  à 60 et 30 par minute et par adresse, 120 et 60 par compte et 15 min, 429 de compte journalisé et commité) ; T16 ;
  erreurs sans texte SQL ; textes bruts sans `dangerouslySetInnerHTML` ; garde anti-production du script `--decide`.

- **L4CT-1 — JALON (`fix-4`) — le débit de la liste n'est jamais poussé jusqu'au 429.**
  `apps/api/db-tests/matching-intro-queue.test.ts:1062-1117`, `introduction-queue-route.test.ts:700-770`,
  `apps/api/src/domains/backoffice/introduction-queue-routes.ts:198`, `apps/api/src/platform/member-rate.ts:64-65`.
  Seule l'ouverture va jusqu'au refus (60 par compte, 429 journalisé ; 30 par adresse) ; pour la liste, le test base
  vérifie qu'une réservation `list` passe une fois. Retirer `reserveIntroductionQueueRead(tx, "list")` de `page()`, ou
  l'entrée de liste de `member-rate.ts`, laisse tout vert, alors que la liste est la surface d'exfiltration de RG109.8
  et que § Tests exige T15 sur chaque route de liste (`SESSION_ROUTES` de `public-rate.test.ts` n'est qu'un
  inventaire). Correctif : en base, 120 réservations `list` passent, la 121ᵉ est refusée et journalisée avec
  `action: 'list'` ; en API, calqué sur `:700-770`, le 429 `Retry-After` de la liste par adresse (`GET` et
  `POST …/search`) et par compte.
- **L4CT-2 — JALON (`fix-5`) — `caseAlertsOf` n'est appelée par aucun test.**
  `apps/api/src/domains/backoffice/introduction-queue/case-file.ts:105-155`, fonction pure : `both_sought`,
  `party_suspended`, `stale_figures` (90 j, `INTRODUCTION_STALE_FIGURES_DAYS`), `campaign_closed`, ordre fixe. Seul
  `direct_contact` est exercé (test de route, vers `introduction-queue-route.test.ts:540`) ;
  `introduction-review-view.test.ts:357` n'affiche que des codes donnés à la main. Un seuil décalé d'un jour, une
  alerte inversée ou un statut de campagne mal lu passent. Règle de gestion pure : test unitaire obligatoire.
  Correctif : `apps/api/tests/introduction-case-alerts.test.ts`, plancher inscrit : 90 j exacts (non périmé) contre
  90 j + 1 s (périmé), deux côtés suspendus, deux soumissions de côtés opposés, campagne publiée, fermée, nulle, ordre.
- **L4CT-3 — JALON (`fix-6`) — TM3.2 ne prouve ni la valeur lue en table ni les bords du verrou.**
  `apps/api/db-tests/matching-intro-queue.test.ts:580` (le cas titré TM3.2 teste les verrous orphelins de la liste),
  `matching-intro-claims.test.ts:300-354` (lit `claim_expiry_minutes` sans jamais la changer). Une durée codée à 30
  passerait, une comparaison décalée d'un cran aussi : 29 min 59 s, 30 min 01 s et `claim_expires_at = now()` ne sont
  testés nulle part, la reprise d'un verrou expiré ne l'est qu'à une heure d'écart, alors que § Tests annonce « verrou à
  30 min (valeur lue en table) redevient prenable ; `claim_expired` écrit ». Correctif : un cas de
  `matching-intro-queue.test.ts`, transaction annulée, `now()` stable : `claim_expiry_minutes` à 7, l'ouverture pose
  `now() + 7 min` ; à `now() + 1 s` le second agent lit `read_only` ; à `now()` puis `now() - 1 s` il prend l'entrée et
  `introduction.claim_expired` est écrit.
- **L4CS-1 — JALON, veto `production` (`fix-7`) — un agent non responsable peut se réattribuer une mise en relation
  validée, donc son affaire.** `supabase/migrations/0410_matching_introduction_decisions.sql:486-532`
  (`reassign_introduction` : rôle et qualité de partie seulement, `p_new_owner_id` = appelant accepté) ;
  `0421_matching_introduction_queue_reads.sql:745-790` (`introduction_reassign_candidates` répond à tout agent et liste
  l'appelant) ; `apps/api/src/domains/backoffice/introduction-queue-decision-routes.ts:180-234` ;
  `apps/api/db-tests/introduction-queue-decision-route.test.ts:770-795` fige le défaut (`colleague`, non responsable, se
  voit candidat). Scénario : B, ni responsable ni masqué RG35, ouvre une entrée validée et révélée (en-tête `closed` ;
  le volet de réattribution s'affiche puisque les candidats répondent), puis `POST …/:id/reassign {newOwnerId: B,
  reasonCode: "workload"}` : `0410` déplace `introductions.owner_agent_id` et `billing.deals.owner_agent_id` et ajoute B
  à la conversation à trois, sans pair ni R (voulu par D84 pour une réattribution légitime, pas pour une prise par un
  tiers). Impact : B devient responsable de l'affaire (montant et commission au Lot 5, intéressement, `14` RG81) et lit
  la conversation aux deux identités révélées ; contraire à D50 et `14` RG39 (un autre agent *demande* la
  réattribution) et à `14` l. 85 (réattribution du responsable réservée à l'administrateur). Probabilité faible (abus
  interne), décelable après coup seulement (journal, annonce RG48). Correctif (~0,5 j) : `0424` (`0421` est poussée)
  recrée les deux fonctions à signature égale, appelant `owner_agent_id` ou `admin`, sinon 42501, donc le 404 unique ;
  test rouge d'abord ; le volet disparaît de lui-même ; `03` l. 501 aligné (✔ à tout agent aujourd'hui). Repli si
  `architecte` ou le fondateur maintient `03` l. 501 : interdire au moins `newOwnerId` = appelant hors admin (partiel,
  la collusion de deux agents reste). La `0424` porte son propre marqueur `security-reviewed:` après relecture.

- L4CT-4 — avant production — aucun cas navigateur de valider et révéler (‹v›, dialogue irréversible, `ReauthForm`) ni
  de la réattribution, l'e2e ne couvre que le refus ; case « script `--decide` sur `staging` » ouverte, le fondateur
  ayant décidé de ne pas le jouer (mode vert en local, transaction annulée) : à consigner à la clôture.
- L4CT-5 — avant production — le 4ᵉ éclat navigateur de A (`modele.md` §9, « 04 pose `/4` ») n'est pas posé, `ci.yml`
  reste à `/3` : **l'éclat 2/3 dure 6 min 29 pour 7 min 30, soit 61 s de marge, sous le seuil de 70 s fixé par A** ;
  poser `/4` ou consigner l'écart (`integrateur`).
- L4CT-6 — avant production — le backoffice n'a que `fr.ts` (D36 ouverte, Lot 5) : « FR et EN » de l'invariant 12 et
  captures EN irréalisables, écart D36 et non défaut ; clavier et AA lus sans écart sur le code (reste L4CU-5).
- L4CT-7 — plus tard — RG49 : agent désactivé titulaire d'un verrou vivant, aucun test liste ni ouverture ; l'entrée
  reste prise jusqu'à 30 min, seul le `force-release` d'un administrateur la libère.
- L4CT-8 — plus tard — campagne fermée entre l'ouverture et la décision : `campaign_closed` calculée à l'ouverture
  seulement, approbation non testée sur ce cas ; `product-owner` tranche si elle reste permise.
- L4CT-9 — plus tard — helper T16 `expectNoAmountKey` dupliqué dans deux fichiers, `rate` reconnu en préfixe seulement
  (`acceptanceRate` passerait) ; § Tests dit « unitaire », les cas sont en `db-tests`.
- L4CT-10 — plus tard — l'e2e cherche son entrée en page 1 de 50 : sur une base locale accumulée elle peut passer en
  page 2 (sans effet en CI, une pile par éclat).
- L4CS-2 — plus tard — `open` d'une entrée close par un agent masqué RG35 répond 200 `closed` et écrit au journal au lieu
  du 404 unique de `modele.md` §6 (`0409:202-208`, `introduction-queue-routes.ts:427`) : `visibleOrNotFound` d'abord.
- L4CS-3 — plus tard — `GET …/counters`, `…/measures` (percentiles à chaque chargement) et `…/reasons` sans borne par
  adresse : les ajouter à `MEMBER_ROUTE_ADDRESS_RATES` (`member-rate.ts:62`).
- L4CS-4 — plus tard — le masque RG35 (`0421:92-110`) lit `identity.accounts` sous la RLS de `influx_intro_owner`
  (`0406:427`) : une politique resserrée le ferait laisser passer ; lire `owner_agent_id` par un définisseur identity,
  comme `0409` ; L4C-M1 garde le comportement d'ici là.
- L4CS-5 — plus tard — `EXECUTE` sur `identity.reserve_auth_attempt` accordé à `influx_intro_owner` pour toutes les
  portées (`0421:924`) : wrapper identity limité à `backoffice_introduction_queue`.
- L4CS-6 — avant production, hors plage — le correctif `0420` (`fba71a07`) n'est couvert par aucun marqueur
  `security-reviewed:` (note de `9bfcbfd5`) : relecture propre avant `production`.
- **I-4** — commits de code de L4C relus par `expert-cybersecurite` : `f8ea665f8fb3f63e8c94e86fb76bdbdf1fd50dea` (`0421`,
  `expected-rights.ts`, revue R) et `5bbc6b8cd848740e8e6aa7834f44f305277b8f3f` (fix-7, `0424`, ex-`0422`). `58aee6a1` est une
  fusion, ignorée par `--no-merges`. Non couverts, hors périmètre de cette relecture : `fba71a07` (`0420`, L4CS-6, avant
  production) et les commits sociaux du Lot 6.1 (jalon SAC).
- **Relecture de fix-7 (`0424`), `expert-cybersecurite`, 2026-12-23** : veto L4CS-1 levé, aucun constat bloquant. Risques
  acceptés : pas de masque RG35 en base dans `reassign_introduction`, écart de `14` l.85, aucun test sur l'ancien
  responsable. Attestation : commit `chore(security): attest the end-of-L4C review`.
- **L4CS-7 (corrigé)** : l'annexe affirmait « aucun push, donc aucune CI ». Faux : `58aee6a1` a été poussé, CI `51381651927`
  verte, « Migrate staging » success. L4CS-8 : l'en-tête de `0424` porte encore le nom `0422` (migration appliquée, immuable).
