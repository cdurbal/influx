# Jalon SAF — annexe

## Tests
| ID | Niveau | Fichier *(nouveau sauf mention)* | Ce qu'il prouve | Plancher |
|---|---|---|---|---|
| `SAF-T1` | Unitaire | `packages/domain/tests/scoring-weights.test.ts` | Sommes exactes (invariant 3), objet figé, `FORMULA_VERSION` (`trust-v1.0`, `perf-v1.0`), `T1`–`T6` = 30/20/15/15/10/10 (`D120`), `D1`–`D4` = 35/30/25/10 (`D121`). | ≥ 8 |
| `SAF-T2` | Unitaire | `packages/domain/tests/scoring-trust.test.ts` | Chaque palier de `T1` à `T5`, bornes incluses (7, 8, 30, 31, 60, 61, 90 j ; δ 10/20/30 %), `unverified` → `null`, `partial`, `stale`, `computed`, confiance. | ≥ 24 |
| `SAF-T3` | Unitaire | `packages/domain/tests/scoring-anomalies.test.ts` | Quatre `ANOM_*` et leur absence (pic corrélé à un contenu viral), cas froid `7/10`, plafond −10, `reviewed_benign` sans déduction, signal à revoir dès 4 pts. | ≥ 12 |
| `SAF-T4` | Unitaire | `packages/domain/tests/scoring-benchmarks.test.ts` | Repli exact → transversal → priors (`N_min = 30`, 29 et 30), interpolation monotone bornée `[0, 100]` (sous `p10`, sur les ancres, au-delà de `p95`), rang empirique, winsorisation `P99`. | ≥ 12 |
| `SAF-T5` | Unitaire | `packages/domain/tests/scoring-performance.test.ts` | `M_min = 5` (4 et 5), fenêtre 180 j, `exposure ≥ 100`, `V1` seul si abonnés masqués, `E1` seul sans commentaires, `D4` absente redistribuée (38,89/33,33/27,78), `D1` ou `D2` absente → `insufficient_data`, `R1` (0,25 → 85 ; 0,80 → 59 ; 2,50 → 20), `g(0) = 55`, formats séparés et bornés. | ≥ 24 |
| `SAF-T6` | Unitaire | `packages/domain/tests/scoring-composite.test.ts` | Un seul réseau → pas de composite ; deux → pondération `log10 × γ` ; réseau non `computed` exclu ; disparité à 19 et 20 pts. | ≥ 8 |
| `SAF-T7` | Unitaire | `packages/domain/tests/scoring-explanations.test.ts` | 2 à 4 codes, liste fermée, ordre stable ; aucun chiffre ni unité dans un code ; vocabulaire neutre (invariant 11) ; Couche I sans code supplémentaire identifiant. | ≥ 8 |
| `SAF-T8` | Unitaire | `packages/domain/tests/scoring-corpus.test.ts` + `fixtures/scoring-corpus.json` | Cinq profils de `05` §4 (écarts `EC-SAF-*` appliqués), `CA-SC01`, `CA-SC02`, `CA-SC03` côté moteur, micro > méga, profils 1 et 4 identiques. | ≥ 10 |
| `SAF-T9` | Unitaire | `apps/api/tests/domain-guards.test.ts` *(étendu)* | Littéraux numériques permis seuls hors `weights.ts` ; aucun `Date.now`, `Math.random`, import hors `scoring/` ; aucune fonction de score hors `packages/domain/src` (`RG-SC01`). | +3 (17 → ≥ 20) |
| `SAF-T10` | Unitaire | `packages/contracts/tests/scoring.test.ts` | Couche A refuse abonnés, vues, taux, handle, champ inconnu ; valeur entière `0..100` ou `null` ; 2 à 4 codes ; Couche I par format ; vues créateur et backoffice. | ≥ 12 |
| `SAF-T11` | Unitaire | `apps/api/tests/domain-guards.test.ts` *(étendu)* | Codes d'explication, statuts, niveaux de confiance et `ANOM_*` égaux entre domaine et contrats. | +1 (≥ 21) |

- **Planchers :** `packages/domain/tests/case-floors.ts`, `packages/contracts/tests/case-floors.ts`, `apps/api/tests/case-floors.ts` relevés par la ligne qui ajoute les cas ; aucun plancher baissé.
- **Base et e2e :** aucun ; budget e2e du jalon : **0 s**. Palier de test : `pnpm check:fast` à chaque commit ; `pnpm check` et `pnpm test:e2e` en clôture seulement.

## Critère de fin
- [x] `saf/modele.md` committé (ligne 01) ; six commits aux titres exacts — preuve : SHA `edcf69d7`, `741b7f6e`, `dba9d423`, `ab54d2f5`, `9285268c`, `de351c8f`, `b8dfb67f`.
- [x] `pnpm check:fast` vert à chaque commit ; `pnpm check` puis `pnpm test:e2e` verts en clôture — preuve : verdicts `J run` du 2026-12-31 (`prettier` rouge sur `CLAUDE.local.md` et lint sur `playwright.local.config.ts`, deux fichiers locaux non versionnés ; trois cas base rouges par données résiduelles, verts après remise à zéro locale).
- [x] `SAF-T1` à `SAF-T11` à leur plancher — preuve : `pnpm test` (domain, contracts, api unit) et `check-case-floors`, planchers 21/57/49.
- [x] Corpus `05` §4 reproduit, écarts écrits — preuve : `SAF-T8` (`scoring-corpus.test.ts`, 19 cas) et `saf/modele.md` § Écarts.
- [x] `@influx/domain/scoring` et `@influx/contracts/scoring` exportés, aucun importeur en production encore (`SAG`) — preuve : `package.json` des deux paquets.
- [x] Revue groupée sans « bloquant » ni « jalon » ouvert ; reliquat en `21` §8 (`SAF-D34`, `SAFS-2` et suivants) — `fix-1` `4324d2e5`, `fix-2` `efe22cd3`.

## Écarts, décisions ouvertes, risques
- **`EC-SAF-0`** : branche `main` et base locale (comme SAE), sans base ni e2e nouveaux.
- **Corpus `05` §4** : le profil 1 annonce un Trust Score de **98**, inatteignable avec le barème de `D120` (aucune déduction de 2 points n'existe). Le barème tranché par le fondateur fait foi ; la ligne 01 ajuste les entrées ou l'attendu et l'écrit (`EC-SAF-1`) ; aucune modification de pondération.
- **Formules ouvertes de `05`** : `R3`, combinaison des trois `Δ` de `D4`, effacement de la pénalité `T4` après 90 j, règles exactes de `confidence` et `status`, extrapolation hors ancres, méthode du rang empirique, déclenchement de la fenêtre 180 j : tranchées par la ligne 01 (micro-écarts `EC-SAF-*`, `expert-matching`, validation `product-owner`) ; toute réponse qui touche une pondération de `D120` ou `D121` s'arrête (fondateur).
- **Priors de démarrage** : SAF n'utilise que des priors de fixture ; les valeurs réelles de `social.benchmark_priors` (YouTube, par tranche) sont semées en `SAG`, source à trancher à sa préparation.
- **`D34`** : codes d'explication et libellés futurs (`SAH`) rattachés à la porte juriste ; aucun libellé FR/EN dans SAF.
- **`SAEU-5`** (phrase sans identifiant technique) : écran, hors SAF ; reporté à `SAH`.

## Revue
Revue groupée (2026-12-31, plage `3225b66c..b8dfb67f`) :
- **`testeur`** : 0 bloquant, 2 jalon (`fix-1`, `fix-2`), 1 avant production, 2 plus tard ; planchers `SAF-T1` à `SAF-T11` atteints, aucun `skip`. CI `main` non vérifiable : aucun push avant la clôture (run vert du push de clôture cité en preuve).
- **`expert-cybersecurite`** : 0 bloquant, 1 jalon (même défaut que `SAFT-1`), 3 avant production, 5 plus tard ; aucun commit I-4 (ni migration, ni politique, ni `GRANT`, ni `config.toml`).

| Id | Gravité | Constat | Sort |
|---|---|---|---|
| `SAFT-1` = `SAFS-1` | jalon | Entrée non finie ou négative (`NaN`, `±Infinity`, négatif) en abonnés, vues, interactions, chiffres déclarés ou officiels : `performance.ts` l. 222, 235, 396-399, 598 la laissent passer (score `NaN` `computed`, composite `NaN`) ; `anomalies.ts` l. 113-115 lève un faux `ANOM_SUB_SPIKE` sur `NaN` ; `benchmarks.ts` lève une erreur sur likes `NaN` ou comments `Infinity` | `fix-1` : un utilitaire d'entrée unique, toute valeur hors `Number.isFinite(x) && x >= 0` → `null` (manquante, jamais 0) ; garde finale score non fini → `insufficient_data` ; tests paramétrés |
| `SAFT-2` | jalon | Bornes non testées des deux côtés : `T5` 29/30 et 89/90 j (`scoring-trust.test.ts` l. 330) ; cas froid `T6` 29/30 j et 4/5 contenus (`scoring-anomalies.test.ts` l. 308) ; exposition 99/100 (`scoring-performance.test.ts` l. 274) | `fix-2` : un cas par borne |
| `SAFS-2` | avant production | La Couche A laisse déduire `T6` : `integrity.variation_under_review` et la valeur exacte révèlent un `ANOM_SUB_SPIKE`, suspicion non revue (`D34`, art. 22 RGPD) | À arbitrer avant `SAG-02` (fondateur, `product-owner`, `expert-conformite-rgpd`) ; option : un signal ouvert n'affecte ni valeur ni codes A/I avant revue d'un agent |
| `SAFT-3` | avant production | Deux contenus de même `id` comptés deux fois (`D3` 87 → 82) | Unicité garantie par le schéma de `SAG`, ou dédoublonnage dans le moteur |
| `SAFS-5` | avant production | Les routes de `SAG` pourraient servir un résultat du domaine brut | Mapping explicite puis `layerAScoreSchema.parse`, test de refus (`SAG`) |
| `SAFS-6` | avant production | `benignKeys`, `excluded`, `checks.declared` font monter un score | Écriture privilégiée backoffice, journalisée, sous RLS ; `excluded` non librement modifiable par le créateur (`SAG`) |
| `SAFT-4` | plus tard | Gardes `numericLiterals` et `impureCallsIn` contournables (`.5`, `Date()`, alias) | Durcir les gardes `SAF-T9` |
| `SAFT-5` | plus tard | Invariant 12 (explicabilité) sans cas nommé hors corpus | Un cas nommé hors corpus : `status`, `confidence`, `formulaVersion`, période, `asOf`, codes |
| `SAFS-3` | plus tard | `asOf` illisible → 1970, `RangeError` non typée | Erreur typée `invalid_as_of` |
| `SAFS-4` | plus tard | `statusSince` futur accepté | Borner à `asOf` |
| `SAFS-7` | plus tard | Le composite laisse approcher le rapport des poids d'audience | Risque accepté (`D122`) |
| `SAFS-8` | plus tard | `asOf` à la milliseconde en Couche A | Date seule |
| `SAFS-9` | plus tard | Un prior malformé fait échouer tout le groupe | `CHECK` en base et capture par compte (`SAG`) |

- **Attestation**, à poser après le push de clôture : `security-reviewed: 2026-12-31 covers 741b7f6e dba9d423 ab54d2f5 9285268c de351c8f b8dfb67f` et le SHA de `fix-1` (`fix-2` : tests seuls).
