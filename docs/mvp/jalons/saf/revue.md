# SAF — revue groupée (fin de jalon)
**Plage :** du commit de `saf/modele.md` au dernier commit avant la revue sur `main` (`git log --oneline` depuis l'ouverture de SAF). Lire `saf-fiche.md`, `saf/annexe.md`, `saf/modele.md`. Les revues tournent en parallèle, sans commit.

**Format commun des constats :** identifiant `SAFT-n` ou `SAFS-n`, gravité `bloquant` | `jalon` | `avant production` | `plus tard`. **Rapport de 10 Ko au plus.** Pour « bloquant » et « jalon » : fichier, ligne, scénario de défaillance, correctif. Pour « avant production » et « plus tard » : **une ligne**. Écrire le verdict et une ligne par constat dans `saf/annexe.md` § Revue ; chaque « bloquant » ou « jalon » devient une ligne `fix` de `saf/run.md`.

## Pour `testeur`
- Planchers `SAF-T1` à `SAF-T11` atteints, aucun plancher baissé, aucun `skip` ; CI `main` verte sur le dernier commit poussé.
- Invariants 2 à 8, 10 et 12 prouvés chacun par un cas nommé ; bornes des paliers testées des deux côtés.
- Corpus : les cinq profils de `05` §4 et `CA-SC01` à `CA-SC03` présents ; chaque écart `EC-SAF-*` cité dans le cas qui l'applique ; déterminisme (même entrée, même sortie, sans horloge).
- Gardes `SAF-T9` : un fichier fautif de démonstration les ferait échouer (exemple positif testé).

## Pour `expert-cybersecurite`
- Aucun commit I-4 attendu (ni migration, ni politique, ni `GRANT`, ni `config.toml`) : le confirmer.
- Invariant 9 : `layerAScoreSchema` strict, sans abonnés, vues, taux, handle ni URL ; les codes Couche A ne permettent pas de reconstituer une valeur brute ni d'identifier un compte (`D114`, `RG-SC04`).
- Invariant 11 et `D34` : aucun code accusatoire ; vue backoffice `T6` séparée de la Couche A.
- Robustesse : entrées extrêmes (`NaN`, négatives, `Infinity`, listes vides, dates futures) sans exception non typée ni score hors `[0, 100]`.
- Donner la liste des SHA de code à couvrir par l'attestation.
