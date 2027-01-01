# SAI — revue groupée (fin de jalon)
**Plage :** du commit de `sai/modele.md` au dernier commit avant la revue sur `main` (`git log --oneline 979af219..HEAD`). Lire `sai-fiche.md`, `sai/annexe.md`, `sai/modele.md`, `sai/ecrans.md`. Les revues tournent en parallèle, sans commit.

**Format commun des constats :** identifiant `SAIT-n` ou `SAIS-n`, gravité `bloquant` | `jalon` | `avant production` | `plus tard`. **Rapport de 10 Ko au plus.** Pour « bloquant » et « jalon » : fichier, ligne, scénario de défaillance, correctif. Pour « avant production » et « plus tard » : **une ligne**. Écrire le verdict et une ligne par constat dans `sai/annexe.md` § Revue ; chaque « bloquant » ou « jalon » devient une ligne `fix` de `sai/run.md`.

## Pour `testeur`
- Planchers `SAI-T1` à `SAI-T7` atteints, aucun plancher baissé ; éclats base ≤ 8 min (`shards.ts`) ; aucun `skip`.
- Invariants 1 à 5 prouvés chacun par un cas nommé ; chaque `AL66`–`AL72` levée puis retombée ou close ; seuils lus en table, aucun en dur.
- Aucun fichier de `packages/domain/src/scoring/` ni de `apps/web` modifié (`git diff` de la plage) ; CI `main` verte sur le dernier commit.

## Pour `expert-cybersecurite`
- `0466` : portes `SECURITY DEFINER` à `search_path` vide, `aal2`, `EXECUTE` aux seuls rôles de `modele.md` ; aucun `BYPASSRLS` ; `expected-rights.ts` conforme ; sort des `SELECT` directs (`SA1-JOURNAL`) appliqué.
- Invariants 1, 6 et 8 : chaque lecture et action journalisée ; ni jeton, ni identifiant OAuth, ni handle, ni URL dans une réponse hors vue identifiée, une alerte, un e-mail ou un journal (T11, T13) ; rien vers Brevo ni Apollo.
- Resynchro : débit par agent, quota respecté, aucun appel fournisseur dans la requête HTTP ; classement unique, motif fermé.
- Donner la liste des SHA de code à couvrir par l'attestation, I-4 distingués (au moins 03).
