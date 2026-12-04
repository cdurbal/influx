# RUI-R — revue groupée (`testeur` + `expert-cybersecurite`)
**Plage :** du commit d'ouverture du jalon à `HEAD` (après F1). **Lire :** fiche, annexe, `run.md`, modèles P, A,
B, S ; le diff de la plage (`git diff <ouverture>..HEAD -- apps packages`).

## Pour `testeur`
- Chaque identifiant de l'annexe § Tests existe au niveau annoncé et échoue sans le code ; table `CA` → test (E14,
  E05b.1).
- Invariants 10 et 13 : chaque « à préserver » de `E14` §1 et `E05b` §1 a son test ; aucune assertion retirée ni
  assouplie (diff de `verification-*.spec.ts`, `creator-campaigns.spec.ts` ; remplacements listés dans les corps de
  commit) ; attributs `data-*` de `E14` §7 présents ; planchers relevés.
- Invariant 15 : couples N1 à N3 des 13 états ; aucune tolérance ni masque changé ; aucune image.
- Invariant 16 : budget e2e mesuré par spec ; éclats et job dans leurs bornes.
- Anciens composants sans appelant supprimés (liste de A) ; aucun module en double.

## Pour `expert-cybersecurite`
- Invariants 2, 4 à 8 : diff vide des chemins serveur (sauf exceptions de A et de l'invariant 2) ; RUI-T1 (clés gelées) ; aucune demande
  créée par une visite (E14-Q2) ; RUI-T2 (aucun nom de fichier envoyé ni gardé) ; RUI-T3 (ni `website`, ni contact,
  ni identifiant de marque ; une lecture `brand-campaigns` par affichage ; 404 unique).
- Contestation sans coordonnée ni pièce jointe ; aucune donnée personnelle de plus dans les journaux (D60).
- **I-4** : commits qui exigent `security-reviewed:` (liste de S, au moins 03 et 05) ; attestation
  `security-reviewed: <date> covers <sha>…` préparée pour la clôture.

## Format
Rapport de 10 Ko au plus, dans l'annexe § Revue : `RUIT-n`, `RUIS-n`, gravité « bloquant », « jalon »,
« avant production », « plus tard ». Détail complet (fichier, ligne, scénario, correctif) pour les seuls
« bloquant » et « jalon », une ligne pour les autres. Chaque « bloquant » ou « jalon » devient une ligne `fix-n`
de `run.md`, à valider par le fondateur avant exécution.
