# Jalon SAF — Moteur pur Trust Score et Performance Score (`SA-3`)
> Source : `docs/mvp/jalons/lot6.1-social-apis-plan.md` (ligne SAF) · `docs/social-apis/08-lots-jalons-commits.md` l. 108–126 · 2026-12-31 · Branche : `main`, base locale · Statut : à valider · Annexe : `saf/annexe.md`

## Objectif et périmètre
Ouvrir le jalon macro `SA-3` par un moteur de calcul **pur et déterministe** (`05`, `D120`, `D121`, `D122`, `D117`) :
- modèle écrit (`saf/modele.md`, ligne d'arbitrage `expert-matching`) : types d'entrée, formules que `05` laisse ouvertes, liste fermée des codes d'explication, corpus chiffré ;
- `packages/domain/src/scoring/` : `weights.ts` (seul fichier des pondérations, barèmes, seuils, `FORMULA_VERSION`), `trust.ts`, `anomalies.ts`, `benchmarks.ts`, `performance.ts`, `composite.ts`, `explanations.ts`, `index.ts`, export `@influx/domain/scoring` ;
- corpus déterministe (`05` §4, `CA-SC01`, `CA-SC02`, `CA-SC03` côté moteur) et gardes statiques ;
- `packages/contracts/src/scoring.ts` : réponses Couche A, Couche I, créateur, backoffice.

**Ne change pas :** aucune migration, aucune table (`social.score_snapshots` et suivantes : `SAG`), aucun worker, aucune route, aucun écran, aucune variable d'environnement, aucune dépendance ; tri de la recherche intact (`RG-SC05`, `D11`) ; `PhotoCard.tsx` intacte (`D101`) ; `D48`, `D78` intacts (aucun montant) ; aucun test base ni e2e.

## Invariants
1. **Pureté (`RG-SC01`)** : `scoring/` n'importe que `scoring/` ; ni I/O, ni `Date.now()`, ni `new Date()` sans argument, ni `Math.random` ; la date de calcul `asOf` est un argument.
2. **Fichier unique (`RG-SC06`, `D121`)** : toute pondération, barème, coefficient, seuil et `FORMULA_VERSION` vit dans `weights.ts`, objet figé (`as const`, `Object.freeze`) ; aucun autre fichier de `scoring/` ne porte de littéral numérique hors la courte liste permise de `saf/modele.md` (`0`, `1`, `2` de la médiane, `100`).
3. **Sommes exactes** : `T1`–`T6` maxima = 100 ; `D1`–`D4` = 1.0 ; `V1/V2`, `E1/E2`, `R1/R2/R3`, `Δvis/Δeng/Δsub` = 1.0 chacun ; un test bloquant le vérifie.
4. **Donnée manquante ≠ 0** : une métrique absente redistribue les poids (`w'_i = w_i / Σ`) ou rend `insufficient_data` (`score_value = null`) ; jamais un zéro substitué.
5. **Zéro pénalité de confidentialité** : aucun type d'entrée ne porte de consentement démographique ; profils 1 et 4 de `05` §4 donnent des scores identiques.
6. **« Non vérifié », jamais 0/100 (`D120`)** : compte sans preuve de propriété → `unverified`, `value = null`.
7. **Formats séparés** : un `long_video` n'est jamais comparé à une cohorte `short_video` (`CA-SC02`) ; part de chaque format bornée à `[0,30 ; 0,70]`.
8. **Composite (`D122`)** : calculé dès deux réseaux `computed` seulement, `log10(max(followers,100)) × γ_conf`, disparité ≥ 20 pts signalée ; jamais à la place des scores par réseau.
9. **Couche A (`RG-SC04`, `D117`, `D114`)** : explications par codes fermés, 2 à 4, sans valeur brute ; le contrat Couche A refuse tout champ hors liste (`z.strictObject`) et ne porte ni abonnés, ni vues, ni taux, ni handle.
10. **`reviewed_benign` (`CA-SC03`)** : un signal classé bénin n'ôte aucun point.
11. **Vocabulaire neutre (`D34`)** : aucun code ni libellé n'emploie « fraude », « faux abonnés », « certifié ».
12. **Explicabilité** : chaque résultat porte `status`, `confidence`, `formulaVersion`, période de référence, `asOf` et ses codes.

## Lectures
Le détail par ligne est dans le champ **Tranches** de chaque prompt (`J brief saf <n>`).
- **01 (arbitrage)** : `05` l. 9–217 en entier ; `D117`, `D120`–`D122` ; `packages/contracts/src/social.ts:1-100` ; `0201_reference_taxonomies.sql` l. 143–160, 475–482.
- **02 à 05 (moteur)** : `saf/modele.md` ; `05` §2 (l. 27–56), §3.2–3.3 (l. 82–108), §3.4 (l. 110–156), §3.5 (l. 158–172) ; modèle de style `packages/domain/src/verification/{levels,parameters}.ts`.
- **06 (corpus)** : `saf/modele.md#8.` ; `05` §4–5 (l. 176–217) ; `packages/domain/tests/messaging-amounts.test.ts:1-40` ; `apps/api/tests/domain-guards.test.ts:109-200`.
- **07 (contrats)** : `saf/modele.md#7.` ; `packages/contracts/src/social.ts:1-100` ; `packages/contracts/tests/social.test.ts`.

## Commits
| # | Titre imposé (Conventional Commits) | Contenu en une phrase |
|---|---|---|
| 01 | — *(arbitrage `expert-matching`)* | `saf/modele.md` : entrées, formules ouvertes de `05` tranchées, codes fermés, contrats, corpus attendu, écarts `EC-SAF-*`. |
| 02 | `feat(domain): add centralized scoring weights and Trust Score engine (T1-T6)` | `weights.ts` (tout `trust-v1.0` et `perf-v1.0`), `trust.ts`, `anomalies.ts` : barème, cas froid `7/10`, `ANOM_*`, `reviewed_benign`, statuts. |
| 03 | `feat(domain): add peer-group percentile interpolation and cohort fallback engine` | `benchmarks.ts` : repli 3 niveaux (`N_min`), interpolation linéaire bornée sur 6 ancres, rang empirique, winsorisation `P99`. |
| 04 | `feat(domain): add Performance Score engine (D1-D4), dynamic weights and format split` | `performance.ts` : `D1`–`D4`, médianes, IQR, hit-rate, fenêtre 90/180 j, redistribution, `insufficient_data`, VOD/Shorts séparés. |
| 05 | `feat(domain): add multi-network composite score and Layer A/I explanation generator` | `composite.ts` et `explanations.ts` : pondération logarithmique, disparité, 2 à 4 codes fermés sans valeur brute. |
| 06 | `test(domain): add exhaustive scoring corpus, weight invariants and edge-case tests` | Corpus `05` §4 en fixture, `CA-SC01`–`03`, cas limites, gardes statiques (littéraux, pureté, lieu du calcul). |
| 07 | `feat(contracts): add Trust Score and Performance Score Zod response contracts` | `scoring.ts` : Couche A stricte, Couche I par format, vue créateur (conseils), vue backoffice (`T6`), codes tenus égaux au domaine. |
