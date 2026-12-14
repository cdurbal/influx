# RUJ-R — revue groupée (`testeur` + `expert-cybersecurite`)
**Plage :** du commit d'ouverture à `HEAD` (après F1). **Lire :** fiche, annexe, `run.md`, F0, modèles ; `git diff
<ouverture>~1..HEAD -- apps packages`.

## Pour `testeur`
- Chaque identifiant de l'annexe § Tests existe au niveau annoncé et échoue sans le code ; table `CA` → test.
- Invariants 4 à 6 : RUJ-T2 et RUJ-T3 couvrent les neuf files ; aucune ouverture sans geste.
- Invariants 13 et 14 : un seul cadre, un seul gabarit ; saisie gardée sur erreur et volet refermé.
- Invariant 15 : aucune assertion retirée ni assouplie dans les specs du backoffice ; remplacements listés.
- Invariants 17 et 18 : couples des états dessinés, tolérances intactes, budget mesuré. X1 à comportement constant.

## Pour `expert-cybersecurite`
- Invariants 3, 7 à 10, 12 : diff serveur vide ; RUJ-T1, T5, T6 ; C62 sur chaque donnée identifiée ; journal inchangé.
- Verrou, jeton, levée forcée, conflit d'intérêts (file 5) après X1 ; page soumise : ni seconde ouverture, ni contact.
- « Ce n'était pas moi » : gestes réels, aucune fausse assurance. Connexion et activation : aucun changement de
  comportement. I-4 : liste de S, attestation préparée.

## Format
**Rapport de 10 Ko au plus**, annexe § Revue : `RUJT-n`, `RUJS-n` ; gravité « bloquant », « jalon », « avant
production », « plus tard ». Détail complet (fichier, ligne, scénario, correctif) pour « bloquant » et « jalon », une
ligne pour les autres. Chaque « bloquant » ou « jalon » devient une ligne `fix-n`, validée par le fondateur.
