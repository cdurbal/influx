# RUK-R — revue groupée (`testeur` + `expert-cybersecurite`)
**Plage :** du commit d'ouverture à `HEAD` (après F1). **Lire :** fiche, annexe, `run.md`, F0, modèles ; `git diff
<ouverture>~1..HEAD -- apps packages`.

## Pour `testeur`
- Chaque identifiant de l'annexe § Tests existe au niveau annoncé et échoue sans le code ; table `CA` → test (86).
- Invariant 4 : RUK-T2 couvre chaque « Fonctionnalités à préserver » des six fiches.
- Invariants 13 et 14 : un gabarit C61, un C58 ; vue provisoire partie (RUK-T6) ; saisie gardée sur erreur et repli
  refermé.
- Invariant 15 : aucune assertion retirée ni assouplie dans les specs du backoffice ; remplacements listés ; CA57 à CA61
  déplacés en 06 sans perte.
- Invariants 17 et 18 : couples des états dessinés, tolérances intactes, budget mesuré.

## Pour `expert-cybersecurite`
- Invariants 3, 5 à 9, 11, 12 : diff serveur vide ; RUK-T1, T3, T4, T7 ; C62 sur chaque donnée identifiée ; journal
  inchangé.
- Double validation (07 à 09) : PD1 à PD7, B-5, 60 s, justification, aucun mode dégradé pour la recherche, conflit ;
  confirmation d'identité à comportement constant.
- Invitations et comptes internes (08) : lien une fois, invitation d'admin, secours, adresse directe d'un agent.
- Fiches : une lecture par ouverture, visuels au geste ; recherche : une lecture par requête, paire bloquée.
- I-4 : liste de S ; attestation `security-reviewed: <date> covers <sha>…` préparée pour 07, 08 et tout commit signalé.

## Format
**Rapport de 10 Ko au plus**, annexe § Revue : `RUKT-n`, `RUKS-n` ; gravité « bloquant », « jalon », « avant
production », « plus tard ». Détail complet (fichier, ligne, scénario, correctif) pour « bloquant » et « jalon », une
ligne pour les autres. Chaque « bloquant » ou « jalon » devient une ligne `fix-n`, validée par le fondateur.
