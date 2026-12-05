# RUF-R — revue groupée (`testeur` + `expert-cybersecurite`)
**Plage :** du commit d'ouverture du jalon à `HEAD` (après F1). **Lire :** fiche, annexe, `run.md`, modèles P, A,
B, S ; le diff de la plage (`git diff <ouverture>..HEAD -- apps packages`).

## Pour `testeur`
- Chaque identifiant de l'annexe § Tests existe au niveau annoncé et échoue sans le code ; table `CA` → test (E03,
  E10).
- Invariant 4 : RUF-T2 couvre chaque champ modifiable des schémas `PATCH` ; table « Contrôle champ par champ » et
  « À préserver » soldées ligne à ligne.
- Invariants 11 et 14 : aucune assertion retirée ni assouplie (diff de `creator-profile.spec.ts`,
  `creator-portfolio.spec.ts`, `brand-profile.spec.ts`, `member-shell.spec.ts`, `verification-*.spec.ts` ;
  remplacements listés dans les corps de commit) ; attributs `data-*` présents ; planchers relevés ; soumission
  possible à chaque commit (transition de A).
- Invariant 16 : couples N1 à N3 des 16 états (+ 2 ancres) ; aucune tolérance ni masque changé ; aucune image.
- Invariant 17 : budget e2e mesuré par spec ; éclats et job dans leurs bornes.
- Anciens composants sans appelant supprimés (liste de A) ; aucun module en double.

## Pour `expert-cybersecurite`
- Invariants 2, 5 à 8 : diff vide des chemins serveur (hors cas `db-tests` accordés) ; RUF-T1 (clés gelées) ;
  RUF-T3 (appels et charges inchangés, format décoché non envoyé) ; RUF-T6 (champs C24 absents des lectures de
  l'autre partie, RUBS-4) ; site jamais montré à un créateur ; aucun nom de fichier montré ; aucun montant.
- RUBS-5 : aucun `href` ni `src` venu d'une saisie sans filtre https ; aperçu de marque (F0 Q7) sans site ni
  interlocuteur ; aucune donnée personnelle de plus dans les journaux (D60).
- **I-4** : commits qui exigent `security-reviewed:` (liste de S, au moins 02, 06, 08) ; attestation
  `security-reviewed: <date> covers <sha>…` préparée pour la clôture.

## Format
Rapport de 10 Ko au plus, dans l'annexe § Revue : `RUFT-n`, `RUFS-n`, gravité « bloquant », « jalon »,
« avant production », « plus tard ». Détail complet (fichier, ligne, scénario, correctif) pour les seuls
« bloquant » et « jalon », une ligne pour les autres. Chaque « bloquant » ou « jalon » devient une ligne `fix-n`
de `run.md`, à valider par le fondateur avant exécution.
