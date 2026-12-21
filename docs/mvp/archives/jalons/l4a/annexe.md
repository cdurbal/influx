# Jalon L4A — annexe

## Tests
Identifiant dans le titre du `describe` ; plancher = cas livrés, inscrit dans `case-floors.ts`, jamais baissé.
| Id | Fichier (`apps/api/db-tests/`) | Prouve | Plancher | Ligne |
|---|---|---|---|---|
| L4A-T1 | `introductions-core.test.ts` | TM2.3, TM2.4, TM2.6, TM2.7 ; chaque transition légale, une illégale par état, état révélé figé ; listes A et B disjointes ; lecture membre (invariant 4) ; T18 h) | 27 | 01 |
| L4A-T2 | `introductions-caps.test.ts` | P1 à P4 ; deux candidatures simultanées au dernier rang ; place rendue par refus, retrait, expiration, révélation ; brouillon invisible d'un agent | 16 | 02 |
| L4A-T3 | `billing-deals.test.ts` | affaire `open` vide licite ; une par mise en relation ; contraintes par état ; montant corrigé sans motif refusé ; T16 vert | 19 | 03 |
| L4A-T4 | `messaging-conversations.test.ts` | pause et clôture complètes ; réouverture ; `closed → closed` refusé ; un seul de chaque partie ; **TB4** (participant, second échange) | 22 | 04 |
| L4A-T5 | `t19-private-channels.test.ts` | **T19 a) à c), e)** : TA1 (`messages`), TA2, TA3 (les deux murs), TA4, TA6 ; **TB4** (canal `common`) ; message immuable ; agent sans `SELECT` | 23 | 05 |
| L4A-T6 | `introductions-emails.test.ts` | chronologie ; `messageId` unique ; une confirmation par destinataire ; charge sans adresse ni texte | 12 | 06 |
| L4A-T7 | `matching-intro-open.test.ts` | C(21a) : origine et rôle, suspendu, blocage, doublon, campagne non publiée : même erreur ; rattachement (P4) ; TM3.3, TM3.4, TM3.5 ; retrait | 21 | 07 |
| L4A-T8 | `matching-intro-reveal.test.ts` | **T18 a), d) à g)**, **TM2.1, TM2.2, TM2.5** : panne simulée sur chacune des écritures, deux connexions réelles | 23 | 08 |
| L4A-T9 | `matching-intro-claims.test.ts` | TM3.1, TM3.2 (expiration lue, sans tâche) ; conflit d'intérêts ; `aal1` refusé ; levée forcée par un admin | 13 | 09 |
| L4A-T10 | `matching-intro-decisions.test.ts` | **T18 b), c)** ; branche RG43 ; TM3.6 ; réattribution historisée | 19 | 10 |
| L4A-T11 | `introductions-privacy.test.ts` | export sans acte ni motif de l'autre partie ; effacement avant et après révélation | 13 | 11 |
| L4A-T12 | `introduction-cycle-script.test.ts` | le script rejoue le cycle et n'écrit rien | 4 | 12 |

T2, T2.7, T4, TM11, T16, T3 et T1-R suivent chaque commit. **Aucun e2e** (budget 0 s).
**Base :** dernier run complet en CI (50492565365, 2026-12-19) : éclats 5:54 et 6:31, plafond 7:30. Ajout attendu :
60 à 100 s au total. La ligne 12 rééquilibre `shards.ts` ; un éclat qui resterait au-dessus de 7:00 ouvre un troisième
éclat (`.github/workflows/ci.yml`, `check-db-shards.ts`), avant L4B.

## Critère de fin
Preuve commune : run CI 50920344427 (`5b56b3fe`, 2026-12-21, tous les jobs verts, « Migrate staging » compris).
- [x] Les trois origines mènent à une révélation, chacune par les seules portes (L4A-T7, T8, T10). `matching-intro-open`,
  `-reveal`, `-decisions` verts en CI ; script sur `staging`, parcours A, B et C révélés (`run.md` § Mesures de clôture).
- [x] T18 a) à h) et TM2.1 à TM2.7 verts ; la part « réponse de l'API » de T18 d) est due à L4D. `matching-intro-reveal`,
  `introductions-core`, `matching-intro-decisions`, CI.
- [x] T19 a) (`messages`), b), c) verts ; `conversation_access_log` en L4G ; T19 d) en L4F. `t19-private-channels` (23
  cas), CI.
- [x] TB4 vert en base ; T2, T2.7, T4, T16, TM11 verts ; `commission_rates` vide. `messaging-conversations`,
  `t19-private-channels`, `billing-deals`, suite base complète en CI ; `staging` : `billing.commission_rates` = 0 ligne.
- [x] `0401` à `0411` appliquées sur `staging` (« Migrate staging » vert, lecture SQL). Job vert (23:08 UTC) ; lecture :
  versions `0401` à `0417` présentes (`0412` : `fix-2` ; `0413` à `0417` : jalon social), `matching.introductions` à 0.
- [x] Script joué sur `staging` jusqu'à la révélation, sortie collée dans `run.md`, aucune ligne restante. 13 étapes, 3
  parcours ; introductions, affaires, conversations, file : 0, 0, 0, 258 avant et après.
- [x] P1 à P4 closes dans `lot4-plan.md` ; `13` Q5, `11` Q1 et Q9 closes (déjà tranchées par `modele.md` §1, §4, §5).
- [x] Éclats base ≤ 7:30 en CI (6:39 et 4:58 ; la durée du job) ; `pnpm check` puis `pnpm test:e2e` verts en local ;
  attestation I-4 pour les 12 SHA relus ; `0412` reste à relire par `expert-cybersecurite` (veto `production`).

## Écarts, décisions ouvertes, risques
- **EC-L4A-1** : 12 commits pour 9 estimés ; 11 migrations pour 6. Les portes n'étaient dans aucune ligne du plan, et une
  ligne vise 60 tours. `0407` à `0411` du plan (L4G à L4J) deviennent `0412` et suivants ; A amende le plan.
- **EC-L4A-2** : `04` §4.3 compte les codes `introduction.*` et `conversation.*` ; chaque commit ne crée que les codes
  qu'il écrit ou que la ligne suivante écrit. A en fixe la répartition.
- **EC-L4A-3** : `influx.is_suspended()` et `identity.current_terms_version_id()` sont cités par `03` et `04`, et n'existent
  pas en base ; les CGU ont une version **par langue** (`identity.terms_in_force()`). Formes fixées par A.
- **EC-L4A-4** : C(21b) exige un second facteur frais pour la branche RG43 ; D84 interdit la seule **double validation**.
  Le second facteur du même agent reste admis ; A le confirme.
- **EC-L4A-5** : le worker ne sait pas rendre les e-mails de mise en relation avant L4D (`template_not_supported`,
  `connectors/brevo/index.ts` l. 1512). Le script de `staging` annule donc sa transaction : ni e-mail, ni affaire, ni
  ligne de registre.
- **Veto à recueillir** : S (P2, `04` §5.7.1 A2). Un veto bloque `production` ; l'exécution s'arrête quand même, une
  migration poussée ne se réécrivant pas.
- **Risques** : `0403` irréversible après la première affaire réelle ; `privacy.export_document()` et `execute_request()`
  (environ 900 lignes chacune) recréées en entier ; RGPD : durées à confirmer au Lot 6 (`13` Q11).
- **À remettre à L4B** : purge des brouillons, campagne « candidatures closes » retirée du fil (`11` RG65).
  **À L4D** : relances, expiration à 7 jours, deux politiques de lecture du profil révélé.

## Revue
(rempli par `/jalon-run` : L4AT-n, L4AS-n, une ligne chacun)
- L4A-R (2026-12-21, `16af0ffb..9dd613f9`) — `testeur` : 7 constats, 1 bloquant corrigé, 2 jalon (`fix-1`).
  `expert-cybersecurite` : non bloquant pour `main` et `staging` (D71), **veto `production` tant que L4AS-1 est
  ouvert** ; révélation : conditions 1 à 4 et 6 à 8 de l'avis S tenues, la 5 non. Constats « jalon » vérifiés au code à
  la consignation, numéros relevés après `2d05fb8f` (+22 dans `matching-intro-open`, +5 dans `matching-intro-reveal`).
- L4AT-1 — **bloquant, corrigé** par `2d05fb8f` : deux tests supposaient une CGU anglaise en vigueur (CI rouge).
- L4AT-2 — **JALON** (`fix-1`) — TM3.5 et invariant 8 non prouvés : `matching-intro-open.test.ts` l. 509 n'assère que
  `sla_due_at > created_at`, alors que la porte lit `backoffice.sla_policies` (`0407` l. 452-461). Scénario : une
  constante remplaçant `v_minutes` passe le test. Correctif : `target_decision_minutes` de `introductions` changé dans
  le scénario, attendu `sla_due_at = backoffice.business_deadline('introductions', created_at, <valeur>)`, TM3.5 au titre.
- L4AT-3 — **JALON** (`fix-1`) — TM3.3 non prouvé : aucune assertion « 0 conversation, 0 participant, 0 affaire » après
  l'ouverture, pour aucune des trois origines (`matching-intro-open.test.ts` l. 491, 590, 1262 : aucune lecture de
  `messaging.*` ni de `billing.deals` dans le fichier). Correctif : ces trois comptes à 0 dans chaque cas, TM3.3 au titre.
- L4AT-4 — avant production — aucune course à deux connexions : acceptation contre refus ou retrait, validation contre
  retrait, effacement contre acceptation, plafonds P2 et 20/60 des propositions.
- L4AT-5 — plus tard — passage d'année de `MER-` non testé (`0407` l. 489, 772) ; au-delà de 999 999, `lpad` tronque.
- L4AT-6 — plus tard — T18 g), TM2.5, T19 a-c et e), TM3.1, TM3.2, TM3.4 absents des titres.
- L4AT-7 — plus tard (C) — § Tests cite des fichiers autres que les livrés (`matching-intro-open`, `-reveal`, `-claims`,
  `-decisions`, `introductions-emails`) ; à aligner à la clôture.
- L4AS-1 — **JALON** (`fix-2`, veto `production`) — le rattachement se voit avant validation (invariants 4 et 7, avis S
  condition 5, `modele.md` §4 « chaque déposant n'apprend que son acte »). `0411` l. 312 : origine servie au seul
  initiateur ou après validation ; l. 294 : `rejected` réservé à l'initiateur, sinon `closed` sans motif ; export
  (l. 1425-1462) : le rattaché a pour acte `introduction.party_accepted` (`0407` l. 572-577), l'initiateur
  `introduction.created` ; défaut figé par `matching-intro-reveal.test.ts` l. 1249 (titre) et l. 1354-1355. Scénario :
  une marque demande le contact pour la campagne X, non validée ; le créateur postule à X ; sa liste rend
  `origin = null` (une vraie candidature : `creator_application`), son export `introduction.party_accepted`, et après
  un refus A il lit `closed` au lieu de `rejected` avec motif. Symétrique côté marque. Correctif : migration `0412`
  recréant `matching.introductions_of()` : avant validation et après un refus A, un rattaché lit la ligne d'un
  initiateur (origine = type de sa soumission, `rejected` avec motif) ; export : même code pour création et rattachement
  en file, registre inchangé ; test l. 1354-1355 inversé, cas « rattaché en file » dans `matching-intro-reveal` et
  `introductions-privacy`. **Choix à faire avant `fix-2`** (fondateur à la validation, sinon `product-owner`) :
  (a) motif servi au rattaché : liste A d'une origine (`0401` l. 159-175, `applies_to`) ne vaut pas pour l'autre ;
  a1 un code neutre par origine, aussi proposé aux agents pour un initiateur (recommandé ; un code réservé au rattaché
  le trahirait), a2 un second motif choisi par l'agent pour la soumission rattachée (colonne neuve, `reject_introduction`
  recréée) ; (b) relevé à la consignation : `rejection_motivated` part à l'initiateur seul (`0410` l. 436-441), son
  absence trahit le rattaché qui lit `rejected` : l'envoyer aussi (recommandé) ou l'accepter ; (c) relevé à la
  consignation : le retrait par l'initiateur ferme la mise en relation (`0407` l. 997), le rattaché lit `closed` sans
  acte : risque accepté comme une expiration sans sous-motif public (recommandé, revu avec L4AS-2) ou traité dans
  `fix-2`. (b) et (c) ne sont pas relus par `expert-cybersecurite`.
- L4AS-2 — avant production — même oracle par deux voies : le retrait par un rattaché répond `introduction_not_found`
  (`0407` l. 967-974) ; une candidature rattachée ne prend pas de place P1/P2 (`0402` l. 731, EC-L4A-07-3) ; la décompter
  et permettre le retrait de sa soumission, ou risque accepté par le fondateur.
- L4AS-3 — avant production — après validation, un retrait rend `forbidden` quand une expiration rend `closed` (`0411`
  l. 303-308) ; servir `status in ('expired','withdrawn') and was_approved` en `closed`.
- L4AS-4 — avant production — `record_introduction_acceptance(uuid)` enregistre la CGU en vigueur au clic sans recevoir
  la version affichée (`0408` l. 502, 601-606 ; modèle §5, 13 RG68) ; `p_terms_version_id` comparé, `stale_terms` sinon
  (comme `0407` l. 381) ; avis `expert-conformite-rgpd`.
- L4AS-5 — plus tard — `reveal_identity()` ne vérifie pas que l'agent responsable est actif (`0408` l. 246-274).
- L4AS-6 — plus tard — `MER-AAAA-NNNNNN` séquentielle : fuite de volume ; tri par référence (`0408` l. 474) : ordre de
  création.
- L4AS-7 — plus tard (Lot 6) — l'effacement garde `matching.open_refusals` et `matching.application_quotas` (`0411`
  l. 2034-2081) ; conservation des messages d'une personne effacée à arbitrer (`expert-conformite-rgpd`).
- L4AS-8 — plus tard, prévu en L4B — aucun plafond sur `brand_contact_request` (P5) ; à poser avant d'exposer la route.
- **I-4** — SHA relus, prêts pour `security-reviewed: 2026-12-21 covers …` : `8ade1877ae34673b286c03215ed8856f5287f00d`,
  `50c6279795b822aff1a23cd9de820e5937148f7e`, `400ff9b581eb3e743bd28885d5320e00cde85e77`,
  `2daf01d4fac0dddfda797b34a19004c45f0bdfa6`, `f6b9c419d7465577ca10db904ed9e8c1504d98ef`,
  `64c829381191335ab99493e1a647951d4f09575b`, `d56a2226fabc3adecf1c120ec4d4b4aff3a4d995`,
  `4e65b7e311fa55ddc62ba148715203830a291d14`, `9bb240d9df981dba0d737028f24fb4e9d984af49`,
  `a675b4d5f98225861e8de3a1786292c059af8cbb`, `a4af03d10665ca742d55f9b77244bcce80d653a6`,
  `9dd613f9d63a89bdd428cb5f09c5383bc07fbe21`. `0412` (`fix-2`) : à couvrir après relecture par `expert-cybersecurite`.
