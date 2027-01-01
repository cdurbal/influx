# SAI — constats `expert-ux` (sans commit)
**Plage :** les commits 06 à 08 de SAI. Lire `sai-fiche.md`, `sai/modele.md`, `sai/ecrans.md`. Aucun parcours Playwright en SAI (E2E backoffice : `SAJ-05`) : lire les composants, leurs modules `*-view.ts` et leurs tests ; les captures se feront en `SAJ-05` (constat « plus tard » s'il en faut une).

**À vérifier :** conformité à `sai/ecrans.md` (emplacements, états, textes mot pour mot) ; charte KEO Emerald (tokens seuls, `design-system-influx`) ; densité poste de travail (`backoffice-ops`), clavier, focus rendu, contraste AA ; état jamais porté par la seule couleur (`15` RG66) ; score `null` jamais lu comme 0 (`D120`) ; vocabulaire `D34` ; un commercial comprend en 10 secondes quoi faire d'une anomalie ou d'une alerte.

**Format :** identifiant `SAIU-n`, gravité `bloquant` | `jalon` | `avant production` | `plus tard` ; **rapport de 10 Ko au plus** ; détail complet (fichier, ligne, scénario, correctif) pour « bloquant » et « jalon », **une ligne** pour les autres. Une ligne par constat dans `sai/annexe.md` § Revue ; chaque « bloquant » ou « jalon » devient une ligne `fix` de `sai/run.md`.
