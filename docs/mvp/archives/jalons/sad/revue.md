# SAD — revue groupée (fin de jalon)
**Plage :** du commit de `sad/modele.md` au dernier commit avant la revue sur `main` (`git log --oneline` depuis l'ouverture de SAD). Lire `sad-fiche.md`, `sad/annexe.md`, `sad/modele.md`. Les revues tournent en parallèle, sans commit.

**Format commun des constats :** identifiant `SADT-n`, `SADS-n` ou `SADR-n`, gravité `bloquant` | `jalon` | `avant production` | `plus tard`. **Rapport de 10 Ko au plus.** Pour « bloquant » et « jalon » : fichier, ligne, scénario de défaillance, correctif. Pour « avant production » et « plus tard » : **une ligne**. Écrire le verdict et une ligne par constat dans `sad/annexe.md` § Revue ; chaque « bloquant » ou « jalon » devient une ligne `fix` de `sad/run.md`.

## Pour `testeur`
- Planchers `SAD-T1` à `SAD-T6` atteints, aucun plancher baissé (`case-floors.ts`).
- Invariants 1, 2, 3, 5, 6, 7 et 10 prouvés chacun par un cas nommé ; `CA-CONF01` à `CA-CONF04` présents.
- Non-régression `D110` (`profiles-creator-bands`) et `F6` (recherche) sans attendu modifié.
- Éclats base équilibrés (écart ≤ 60 s) ; CI `main` verte sur le dernier commit ; aucun `skip`.

## Pour `expert-cybersecurite`
- **I-4** : `0456`, `0457`, `0458` et tout `fix(db)` : portes `SECURITY DEFINER` (`search_path=''`, 0 SQL dynamique, EXECUTE ciblé), zéro droit `influx_advertiser`, T2/T4 verts. Donner la liste des SHA à couvrir par l'attestation.
- Invariant 6 : aucune fuite Couche A (handle, URL, exact, dimension refusée, inférence d'un refus) ; Couche I limitée aux dimensions partagées.
- Routes de `SAD-05` : session, ligne d'autrui, plafond, `no-store`, réponse sans donnée démographique.
- Effacement : jetons purgés sans appel réseau en transaction, révocation enfilée, aucun jeton dans l'export ni dans les journaux.

## Pour `expert-conformite-rgpd` (réserve `SA1-RGPD`, `0458` seulement)
- Export (art. 15 et 20) et effacement (art. 17) complets pour `social.*` ; historique des consentements pseudonymisé comme `identity.consent_events` ; séparation des trois consentements (`RG-CONF07`).
- Verdict : la réserve `SA1-RGPD` peut-elle sortir de `21` §8 ? Une ligne.
