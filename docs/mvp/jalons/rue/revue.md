# RUE-R — revue groupée (`testeur` + `expert-cybersecurite`)
**Plage :** du commit d'ouverture du jalon à `HEAD` (après F1). **Lire :** fiche, annexe, `run.md`, modèles P, A,
B, S ; le diff de la plage (`git diff <ouverture>..HEAD -- apps/web packages`).

## Pour `testeur`
- Chaque identifiant de l'annexe § Tests existe au niveau annoncé et échoue sans le code ; table `CA` → test.
- Invariant 8 et 11 : chaque « à préserver » du §1 des six fiches a son test ; aucune assertion retirée ni
  assouplie (diff des specs, assertions remplacées listées dans les corps de commit) ; planchers relevés.
- Invariant 13 : couples N1 à N3 de chaque état de maquette ; aucune tolérance ni masque changé ; aucune image.
- Invariant 15 : budget e2e mesuré par commit ; éclats et job dans leurs bornes.
- Anciens composants sans appelant supprimés (liste de A) ; aucun module en double.

## Pour `expert-cybersecurite`
- Invariants 2, 4, 5, 6, 14 : diff vide des chemins serveur ; RUE-T1 (clés gelées) ; réponse neutre du code ;
  consentement et CGU (preuve RG32) ; adresse et effacement inchangés côté serveur, aucun code frais consommé
  avant le contrôle local.
- E11-Q22 : aucune session laissée ouverte par « Utiliser une autre adresse » ; navigation client (X1) sans fuite
  d'état entre comptes.
- Journaux et réseau : aucune donnée personnelle de plus (D60) ; enregistrement au fil sans rafale.
- **I-4** : commits qui exigent `security-reviewed:` (liste de S, au moins 03, 08, 09) ; attestation
  `security-reviewed: <date> covers <sha>…` préparée pour la clôture.

## Format
Rapport de 10 Ko au plus, dans l'annexe § Revue : `RUET-n`, `RUES-n`, gravité « bloquant », « jalon »,
« avant production », « plus tard ». Détail complet (fichier, ligne, scénario, correctif) pour les seuls
« bloquant » et « jalon », une ligne pour les autres. Chaque « bloquant » ou « jalon » devient une ligne `fix-n`
de `run.md`, à valider par le fondateur avant exécution.
