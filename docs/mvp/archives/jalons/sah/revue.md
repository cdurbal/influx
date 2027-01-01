# SAH — revue groupée (fin de jalon)
**Plage :** du commit de `sah/donnees.md` au dernier commit avant la revue sur `main` (`git log --oneline` depuis l'ouverture de SAH). Lire `sah-fiche.md`, `sah/annexe.md`, `sah/donnees.md`, `sah/modele.md`. Les revues tournent en parallèle, sans commit.

**Format commun des constats :** identifiant `SAHT-n` ou `SAHS-n`, gravité `bloquant` | `jalon` | `avant production` | `plus tard`. **Rapport de 10 Ko au plus.** Pour « bloquant » et « jalon » : fichier, ligne, scénario de défaillance, correctif. Pour « avant production » et « plus tard » : **une ligne**. Écrire le verdict et une ligne par constat dans `sah/annexe.md` § Revue ; chaque « bloquant » ou « jalon » devient une ligne `fix` de `sah/run.md`.

## Pour `testeur`
- Planchers `SAH-T1` à `SAH-T7`, `SAH-E1` à `SAH-E3` atteints, aucun plancher baissé ; budget e2e ≤ 20 s (`sum-e2e-durations.ts`, trois passes).
- Invariants 2, 3, 4, 6 et 7 prouvés chacun par un cas nommé ; les cinq statuts couverts ; un et deux réseaux, disparité.
- `PhotoCard.tsx`, carte de résultats et sélections inchangées (`git diff` de la plage) ; aucun `page.route` sur `/api/v1/*` hors erreur et hors ligne ; aucun `skip` ; CI `main` verte sur le dernier commit.

## Pour `expert-cybersecurite`
- Ligne 03 : droit ou porte conforme à `sah/donnees.md` ; le créateur ne lit que ses propres scores de Couche A (T14) ; migration et `GRANT` éventuels marqués I-4 ; `expected-rights.ts` à jour.
- Invariants 1, 6 et 7 : réponses et DOM de la marque sans format, point, conseil, chiffre brut, handle ni URL (`D114`, `RG-SC04`) ; aperçu sans déduction provisoire (`SAFS-2`).
- Vocabulaire `D34` : aucune clé de `sah/textes.md` n'affirme une authenticité d'audience ou une fraude.
- Donner la liste des SHA de code à couvrir par l'attestation, I-4 distingués.
