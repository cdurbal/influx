# SAG — revue groupée (fin de jalon)
**Plage :** du commit de `sag/modele.md` au dernier commit avant la revue sur `main` (`git log --oneline` depuis l'ouverture de SAG). Lire `sag-fiche.md`, `sag/annexe.md`, `sag/modele.md`, la note de la ligne 01. Les revues tournent en parallèle, sans commit.

**Format commun des constats :** identifiant `SAGT-n` ou `SAGS-n`, gravité `bloquant` | `jalon` | `avant production` | `plus tard`. **Rapport de 10 Ko au plus.** Pour « bloquant » et « jalon » : fichier, ligne, scénario de défaillance, correctif. Pour « avant production » et « plus tard » : **une ligne**. Écrire le verdict et une ligne par constat dans `sag/annexe.md` § Revue ; chaque « bloquant » ou « jalon » devient une ligne `fix` de `sag/run.md`.

## Pour `testeur`
- Planchers `SAG-T1` à `SAG-T8` atteints, aucun plancher baissé, aucun `skip` ; suite base complète verte ; `shards.ts` à jour, éclat ≤ 8 min.
- Invariants 4, 5, 9, 10, 11 et 12 prouvés chacun par un cas nommé ; bornes testées des deux côtés (`Trust` 49/50, `N_min` 29/30, seuil `AL69`).
- `CA-SC01` à `CA-SC03` en base ; profils 1 et 4 de `05` §4 égaux ; chaque `EC-SAG-*` cité dans le cas qui l'applique.
- Déclencheurs `RG-SC03` : chacun enfile une fois, un recalcul répété n'écrit ni doublon de snapshot ni second `AL69`.

## Pour `expert-cybersecurite`
- **I-4** : migrations `0460`, `0461`, `0462` (tables, politiques, `GRANT`, portes `SECURITY DEFINER`, `search_path=''`, aucun SQL dynamique) ; `expected-rights.ts` exact ; zéro droit `influx_advertiser` sur `social.*` ; `E-8` dans `ELEVATED_OPERATIONS`, pool `worker`.
- **`D117`, revue demandée en SAG** : précision `/100` en Couche A ; règle `SAFS-2` de la ligne 01 appliquée ; aucune déduction possible d'un abonné, d'une vue, d'un taux ni d'un identifiant (`D114`, `RG-SC04`) ; `creator_layer_a()` et carte intactes (`D122`, `D101`).
- Invariant 8 : `anomaly_signals` fermée aux marques et au créateur, absente de l'export ; `benignKeys`, `excluded`, `checks.declared` sans écriture libre (`SAFS-6`).
- `AL69` sans sanction ni vocabulaire accusatoire (`D34`) ; effacement RGPD complet (`D72`).
- Donner la liste des SHA de code à couvrir par l'attestation, les trois commits I-4 nommés.
