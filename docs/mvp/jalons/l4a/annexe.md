# Jalon L4A — annexe

## Tests
Identifiant dans le titre du `describe` ; plancher = cas livrés, inscrit dans `case-floors.ts`, jamais baissé.
| Id | Fichier (`apps/api/db-tests/`) | Prouve | Plancher | Ligne |
|---|---|---|---|---|
| L4A-T1 | `introductions-core.test.ts` | TM2.3, TM2.4, TM2.6, TM2.7 ; chaque transition légale, une illégale par état, état révélé figé ; listes A et B disjointes ; lecture membre (invariant 4) ; T18 h) | 20 | 01 |
| L4A-T2 | `introductions-caps.test.ts` | P1 à P4 ; deux candidatures simultanées au dernier rang ; place rendue par refus, retrait, expiration, révélation ; brouillon invisible d'un agent | 14 | 02 |
| L4A-T3 | `billing-deals.test.ts` | affaire `open` vide licite ; une par mise en relation ; contraintes par état ; montant corrigé sans motif refusé ; T16 vert | 14 | 03 |
| L4A-T4 | `messaging-conversations.test.ts` | pause et clôture complètes ; réouverture ; `closed → closed` refusé ; un seul de chaque partie ; **TB4** (participant, second échange) | 16 | 04 |
| L4A-T5 | `t19-private-channels.test.ts` | **T19 a) à c), e)** : TA1 (`messages`), TA2, TA3 (les deux murs), TA4, TA6 ; **TB4** (canal `common`) ; message immuable ; agent sans `SELECT` | 18 | 05 |
| L4A-T6 | `introduction-emails.test.ts` | chronologie ; `messageId` unique ; une confirmation par destinataire ; charge sans adresse ni texte | 8 | 06 |
| L4A-T7 | `introductions-opening.test.ts` | C(21a) : origine et rôle, suspendu, blocage, doublon, campagne non publiée : même erreur ; rattachement (P4) ; TM3.3, TM3.4, TM3.5 ; retrait | 18 | 07 |
| L4A-T8 | `t18-introduction-reveal.test.ts` | **T18 a), d) à g)**, **TM2.1, TM2.2, TM2.5** : panne simulée sur chacune des écritures, deux connexions réelles | 18 | 08 |
| L4A-T9 | `introductions-claim.test.ts` | TM3.1, TM3.2 (expiration lue, sans tâche) ; conflit d'intérêts ; `aal1` refusé ; levée forcée par un admin | 12 | 09 |
| L4A-T10 | `introductions-decision.test.ts` | **T18 b), c)** ; branche RG43 ; TM3.6 ; réattribution historisée | 14 | 10 |
| L4A-T11 | `introductions-privacy.test.ts` | export sans acte ni motif de l'autre partie ; effacement avant et après révélation | 10 | 11 |
| L4A-T12 | `introduction-cycle-script.test.ts` | le script rejoue le cycle et n'écrit rien | 4 | 12 |

T2, T2.7, T4, TM11, T16, T3 et T1-R suivent chaque commit. **Aucun e2e** (budget 0 s).
**Base :** dernier run complet en CI (50492565365, 2026-12-19) : éclats 5:54 et 6:31, plafond 7:30. Ajout attendu :
60 à 100 s au total. La ligne 12 rééquilibre `shards.ts` ; un éclat qui resterait au-dessus de 7:00 ouvre un troisième
éclat (`.github/workflows/ci.yml`, `check-db-shards.ts`), avant L4B.

## Critère de fin
- [ ] Les trois origines mènent à une révélation, chacune par les seules portes (L4A-T7, T8, T10).
- [ ] T18 a) à h) et TM2.1 à TM2.7 verts ; la part « réponse de l'API » de T18 d) est due à L4D.
- [ ] T19 a) (`messages`), b), c) verts ; `conversation_access_log` en L4G ; T19 d) en L4F.
- [ ] TB4 vert en base ; T2, T2.7, T4, T16, TM11 verts ; `commission_rates` vide.
- [ ] `0401` à `0411` appliquées sur `staging` (« Migrate staging » vert, lecture SQL).
- [ ] Script joué sur `staging` jusqu'à la révélation, sortie collée dans `run.md`, aucune ligne restante.
- [ ] P1 à P4 closes dans `lot4-plan.md` ; `13` Q5, `11` Q1 et Q9 closes.
- [ ] Éclats base ≤ 7:30 en CI ; `pnpm check` puis `pnpm test:e2e` verts ; attestation I-4.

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
