# SAH — constats `expert-ux` (sans commit)
**Plage :** les commits 05 à 08 de SAH. Lire `sah-fiche.md`, `sah/modele.md`, `sah/textes.md`. Rendre les écrans par `pnpm --filter @influx/web exec playwright test e2e/social-scores-screens.spec.ts --project=social --reporter=line` et leurs captures, sans serveur de développement.

**À vérifier :** conformité à `sah/modele.md` (emplacements, états, textes mot pour mot) ; charte KEO Emerald (tokens seuls, `design-system-influx`) ; mobile-first (360 px), clavier, focus, contraste AA ; statut jamais par la couleur seule ; « Non vérifié » jamais lu comme une mauvaise note ; global après les réseaux (`D122`) ; compréhension en 10 secondes d'une jauge et de son explication.

**Format :** identifiant `SAHU-n`, gravité `bloquant` | `jalon` | `avant production` | `plus tard` ; **rapport de 10 Ko au plus** ; détail complet (fichier, ligne, scénario, correctif) pour « bloquant » et « jalon », **une ligne** pour les autres. Une ligne par constat dans `sah/annexe.md` § Revue ; chaque « bloquant » ou « jalon » devient une ligne `fix` de `sah/run.md`.
