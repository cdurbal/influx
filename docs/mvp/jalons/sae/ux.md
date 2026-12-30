# SAE — constats `expert-ux` (sans commit)
**Plage :** les commits 04 à 07 de SAE. Lire `sae-fiche.md`, `sae/modele.md`, `sae/textes.md`. Rendre les écrans par `pnpm --filter @influx/web exec playwright test e2e/social-screens.spec.ts --reporter=line` et leurs captures, sans serveur de développement.

**À vérifier :** conformité à `sae/modele.md` (emplacements, états, textes mot pour mot) ; charte KEO Emerald (tokens seuls, `design-system-influx`) ; mobile-first (360 px), clavier, focus, contraste AA ; provenance jamais par la couleur seule ; `RG-CONF24` (« de votre audience », état écrit) ; compréhension en 10 secondes du bloc de connexion et du panneau.

**Format :** identifiant `SAEU-n`, gravité `bloquant` | `jalon` | `avant production` | `plus tard` ; **rapport de 10 Ko au plus** ; détail complet (fichier, ligne, scénario, correctif) pour « bloquant » et « jalon », **une ligne** pour les autres. Une ligne par constat dans `sae/annexe.md` § Revue ; chaque « bloquant » ou « jalon » devient une ligne `fix` de `sae/run.md`.
