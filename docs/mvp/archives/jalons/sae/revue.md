# SAE — revue groupée (fin de jalon)
**Plage :** du commit de `sae/modele.md` au dernier commit avant la revue sur `main` (`git log --oneline` depuis l'ouverture de SAE). Lire `sae-fiche.md`, `sae/annexe.md`, `sae/modele.md`. Les revues tournent en parallèle, sans commit.

**Format commun des constats :** identifiant `SAET-n` ou `SAES-n`, gravité `bloquant` | `jalon` | `avant production` | `plus tard`. **Rapport de 10 Ko au plus.** Pour « bloquant » et « jalon » : fichier, ligne, scénario de défaillance, correctif. Pour « avant production » et « plus tard » : **une ligne**. Écrire le verdict et une ligne par constat dans `sae/annexe.md` § Revue ; chaque « bloquant » ou « jalon » devient une ligne `fix` de `sae/run.md`.

## Pour `testeur`
- Planchers `SAE-T1` à `SAE-T7`, `SAE-E1` à `SAE-E3` atteints, aucun plancher baissé ; budget e2e ≤ 20 s (`sum-e2e-durations.ts`).
- Invariants 2, 4, 5, 6, 7 et 11 prouvés chacun par un cas nommé ; `CA-CONF01` à `CA-CONF04` présents dans `SAE-E3`.
- Aucun parcours existant modifié par la ligne 08 ; aucun `page.route` sur les routes sociales hors erreur et hors ligne ; aucun `skip` ; CI `main` verte sur le dernier commit.

## Pour `expert-cybersecurite`
- Aucun commit I-4 attendu (ni migration, ni politique, ni `GRANT`, ni `config.toml`) : le confirmer.
- Invariant 1 et `RG-CONF11` : DOM et réponses de la marque sans handle, URL, chiffre exact, ni indice d'un refus.
- `window.location.assign(authorizationUrl)` : origine attendue, aucune redirection ouverte ; paramètre `oauth_status` lu en liste fermée et retiré.
- `labelVersion` en liste fermée (`SADS-5`) ; doublure et clé factice confinées aux parcours (boucle locale, aucune valeur de `staging`).
- Donner la liste des SHA de code à couvrir par l'attestation.
