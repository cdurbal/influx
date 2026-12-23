# SAC — revue groupée (fin de jalon)
**Plage :** du premier commit `SAC-01` au dernier commit avant la revue sur `gemini-social-apis` (`git log --oneline` depuis la clôture `SAB`). Lire `sac-fiche.md`, `sac/annexe.md`, `sac/modele.md`. Les deux revues tournent en parallèle, sans commit.

**Format commun des constats :** identifiant `SACT-n` ou `SACS-n`, gravité `bloquant` | `jalon` | `avant production` | `plus tard`. **Rapport de 10 Ko au plus.** Pour « bloquant » et « jalon » : fichier, ligne, scénario de défaillance, correctif. Pour « avant production » et « plus tard » : **une ligne**. Écrire le verdict et une ligne par constat dans `sac/annexe.md` § Revue ; chaque « bloquant » ou « jalon » devient une ligne `fix` de `sac/run.md`.

## Pour `testeur`
- Planchers : `SAC-T1` à `SAC-T7` atteints, aucun plancher baissé (`case-floors.ts` des paquets touchés).
- Invariants 3 à 7 et 10 prouvés par un test nommé chacun (quota exact, zéro inventé, `D15`, formats, erreurs fermées, projection `D61`, `AL68` au seuil).
- `SABT-1` (`invalid_grant` en base) couvert ; éclats base équilibrés (écart ≤ 60 s, chacun ≤ 7 min 30, `SABT-2`).
- Run CI vert sur le dernier commit ; aucun test désactivé ni `skip`.

## Pour `expert-cybersecurite`
- **I-4** : `SAC-06` (`0418`, `expected-rights.ts`) et tout `fix(db)` ultérieur : portes `SECURITY DEFINER` (`search_path=''`, 0 SQL dynamique, `EXECUTE` ciblé), zéro droit `influx_advertiser`, T2/T4 verts. Donner la liste des SHA à couvrir par l'attestation.
- Invariant 1 : origines fermées de `boundedFetch`, aucune redirection suivie, `YOUTUBE_API_BASE_URL` sans effet hors doublure, aucun SDK.
- Invariant 2 : scopes demandés exacts ; invariant 8 : aucun jeton, `code`, handle ni URL brute dans erreurs, journaux, `audit`.
- Invariant 9 : badges automatiques conformes à `sac/modele.md`, aucune élévation d'un badge manuel, Couche A sans champ nouveau (`D114`) ; révocation → retrait effectif.
- Reliquat `SABS-1` à `SABS-4` : signaler s'il est aggravé par `SAC`.
