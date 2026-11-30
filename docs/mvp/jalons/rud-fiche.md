# Jalon RUD — Lectures d'API additives que les maquettes affichent
> Source : `lot3bis-plan.md` l. 28, `22-refonte-ux-ui/08-plan-de-developpement.md` l. 83-95 · 2026-11-30 · Statut : à valider · Annexe : `rud/annexe.md`

## Objectif et périmètre
Servir, par `apps/api` et `packages/contracts`, les données que les maquettes validées affichent et
qu'aucune route ne sert (`R06b` §5), avant les écrans qui les lisent (RUE à RUK). RU-21 option B
(D87) : **lectures additives seulement**, droits et journal compris. Une donnée que A refuse est
écrite « retirée de l'écran » dans `R06a`, jamais inventée.
**Ne change pas :** écrans (aucun composant, aucune page), verrou, échéance figée (D81), règles
de gestion, montants, vitrine, RLS existante (sauf porte nouvelle accordée par A).
**Seul retrait accordé :** le site web de la marque dans la réponse servie au créateur (RU-23, D87).
**Hors périmètre :** écrans (RUE-RUK) ; désactivation et transfert d'un compte interne (E21-Q17,
Lot 5 sauf F0) ; textes EN du backoffice (D36).

## Invariants
1. Aucun code avant la réponse F0, mot pour mot dans la note de `run.md`.
2. Additif : aucune ligne `-` d'un champ de schéma de réponse dans `packages/contracts`, sauf
   `website` de `campaign-creator-view.ts:101` (07a) ; aucun champ renommé, aucune règle changée.
3. Diff vide : `apps/web/src/components`, `apps/backoffice/src/components`, `packages/ui`, specs e2e,
   sauf l'appelant du site web retiré (07a).
4. Toute route nouvelle : schéma zod de réponse (sinon pas de démarrage), entrée de l'inventaire des
   droits (`packages/test-kit/src/rights/`, `t14-backoffice-route-inventory`), `SET LOCAL ROLE`, aucun
   `BYPASSRLS`, refus par défaut (P1, P4).
5. Aucune lecture identifiée au backoffice sans journal (`15` RG40, `queue.*`, `history.account_read`) ;
   une donnée servie avec une liste ou une alerte n'ouvre jamais une fiche en silence (E04-Q10).
6. Côté membre, anonymisation par séparation d'objets (P5) : aucun champ de couche identifiante pour
   le rôle annonceur ; tranches seules ; T1 sur la charge brute, TM11 sur les types.
7. Côté créateur, ni e-mail, ni téléphone, ni site web, ni identifiant de marque (D46, RU-23) ; page de
   marque limitée aux campagnes que ce créateur voit, aucun annuaire (`06` RG4, RG73).
8. Ni taux, ni montant côté créateur, ni net (D48, D78) ; lecture par compte sans montant.
9. Droits de chaque file intacts (`adminOnly`, RG36, CA63) : compteurs et retards filtrés par rôle.
10. Toute liste bornée ou paginée (RG34) ; un total n'est servi que si A l'accorde.
11. Règle de calcul dans `apps/api` seulement ; faits comparés (RU-25) : fonction pure unique, deux
    faits fermés, aucun score (D11).
12. Migration seulement si F0 (RU-22) ou A l'exige : SQL relu, `0335` et suivantes, `REVOKE ALL`,
    toute la suite base ; commit signalé I-4 (`security-reviewed:` à la revue).
13. Aucune assertion retirée ni assouplie, aucun plancher baissé ; planchers relevés au commit.
14. e2e : 0 s ajoutée (aucun parcours) ; seule 07a peut toucher une spec existante.

## Lectures
`R06a`, `R06b`, `R08` = `docs/mvp/22-refonte-ux-ui/` ; `E..` = `ecrans/E...md` ; `03` = matrice des
droits ; `18` = plan de test ; `C` = `packages/contracts/src/` ; `D` = `apps/api/src/domains/`.
Communes : fiche ; `R06a` l. 51-55 (RU-21 à RU-25) ; `R06b` §5 (l. 65-122) ; `R08` §6 (l. 83-95) ;
`decisions-detail.md` D87 (l. 897-914) ; `03` P1-P5 (l. 784-923), §3.6 (l. 749-778) ; `18` T14
(l. 731), TM11 (l. 1012). Chaque prompt de code : `pnpm check:fast` puis `test:db` du domaine.
| # | Tranches (le prompt complète) |
|---|---|
| A | Toutes les §9 citées en `R06a` l. 51 ; `03` §3.2, §3.3, §3.5 (l. 233-748), P7 (l. 946-1144) |
| S | modèle A ; `03` §7 (l. 1821-1852), §8 (l. 1853-1891) ; `15` RG40 (l. 376), RG42 (l. 395) |
| M | `E05b` l. 211-229 ; `E08` l. 151-163 ; `E15` l. 123-149 ; `10` (D11, par `Grep`) |
| 00 | A, S, M ; `06` RG4, RG15, RG17, RG73, RG74 (l. 146-560) ; D40 (l. 395) ; `09` RG98 (l. 794) |
| 01 | `E04` l. 180-200, `E16` l. 176-221 ; `C/backoffice-queues.ts`, `backoffice-auth.ts` ; `D/backoffice/queues*` |
| 02 | `E06a` l. 149-194 ; `C/backoffice-accounts.ts` ; `D/backoffice/accounts*`, `account-history/`, `account-brand/` |
| 03 | `E05` l. 167-215, `E06b` l. 86-116 ; `D/backoffice/account-creator/`, `queues/repository.ts` |
| 04 | `E13` l. 146-189 ; `C/identified-creator-search.ts` ; `D/search/identified-search/` ; `18` TM12 (l. 1021) |
| 05 | `E12` l. 105-128, `E17` l. 121-164, `E18` l. 129-172 ; `C/campaign-review.ts`, `campaign.ts` |
| 06 | `E02b` l. 213-260, `E09` l. 195-248, `E14` l. 150-175, `E15` l. 112-149 ; `18` T1 (l. 286) |
| 07a | `R06a` l. 53 ; `C/campaign-creator-view.ts` ; `D/campaigns/creator-view.ts` |
| 07 | `E05b` l. 184-229, `E08` l. 136-163, `E10b` l. 130-153 ; modèle M ; `18` T2 (l. 333) |
| 08 | `E21a` l. 122-162, `E09` l. 229 ; `C/backoffice-actions.ts`, `selection-requests.ts` |

## Commits
| # | Titre imposé | Contenu |
|---|---|---|
| F0 | fondateur | Démarrage ; RU-22 (sélection jointe, désactivation) ; avis RGPD de 03 et E16-Q06 ; fils. |
| A | `docs(mvp): RUD arbitration, contracts` | `rud/modele-archi.md` : chaque lecture (route, champs, rôle, porte, journal, plafond) ou son retrait. |
| S | `docs(mvp): RUD arbitration, security` | `rud/modele-secu.md` : relecture de A, parts RU-24, RU-42, E06-Q04, E13-Q01 ; veto. |
| M | `docs(mvp): RUD arbitration, compared facts` | `rud/modele-matching.md` : RU-25, deux faits fermés, entrées et sorties. |
| 00 | `docs(mvp): specifications amended for RUD` | `02`, `03`, `04`, `06` (site web), `06a`, `06b`, D93. |
| 01 | `feat(api): queue counters, overdue and claimed entries, agent name` | E04, E16 ; `me` enrichi. |
| 02 | `feat(api): the account record lists entries, campaigns and activity` | E06, sans montant. |
| 03 | `feat(api): creator identity in the record, next entry label, history` | E05, E06b ; journal RG40. |
| 04 | `feat(api): identified search visuals, campaigns and owners` | E13 ; D82, RG77, RG78. |
| 05 | `feat(api): campaign due date, lock, logo and missing fields` | E12, E17, E18 ; additif, D78. |
| 06 | `feat(api): shortlist dates and thumbnails, audience by network` | E02b, E09, E14, E15 ; anonymat. |
| 07a | `feat(api)!: the brand website leaves the creator view` | RU-23, seul retrait de contrat. |
| 07 | `feat(api): brand page under a visible campaign, compared facts` | E05b, E08, E10 ; RU-24, RU-25. |
| 08 | `feat(api): sync failures by line; joined shortlist per RU-22` | E21, E09.3 ; `0335` si F0. |

Ordre de fin : 08, R (revue groupée, I-4), C (clôture ; `lot3bis-plan.md` reste ouvert).
