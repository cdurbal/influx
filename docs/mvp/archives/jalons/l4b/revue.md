# L4B-R — revue groupée de fin de jalon (D71, `CLAUDE.md` §7 règle 5)
Plage : du commit d'ouverture de L4B à HEAD ; migrations `0418`, `0419` ; domaine `apps/api/src/domains/introductions/` ;
`apps/web/src/components/introductions/`. Contrat : fiche, `modele.md`. **Rapport de 10 Ko au plus** par revue : détail
complet (fichier, ligne, scénario, correctif) pour les seuls constats « bloquant » et « jalon » ; **une ligne** pour
« avant production » et « plus tard ».

## Pour `testeur` (sonnet high)
- Annexe § Tests : chaque identifiant dans un titre, au plancher, vert ; aucun attendu antérieur affaibli (`git diff` de
  `t2-rls-matrix`, `t4-roles`, `t16-commission`, `introductions-*`, `matching-intro-*`, `search-*`).
- Mutations annulées : P5 retiré de la porte, filtre C(18) retiré de la projection, libellé 3 distinct du 2 : un test
  rougit-il ?
- Bords : N-ième et N+1-ième demande de la marque, 10e et 11e candidature, brouillon à 30 j moins une minute, campagne
  passée en pause pendant la rédaction, CGU changées entre l'ouverture du panneau et l'envoi.
- Écrans : huit états FR et EN, 375 et 1 280, clavier, AA ; budget e2e contre 20 s. Sortie : `L4BT-n`, dans l'annexe.

## Pour `expert-cybersecurite` (opus xhigh)
- **Oracles (invariants 2 à 4)** : ce qu'une partie apprend par une route, un code, un corps, un délai, un compteur,
  l'état d'une paire (RG53), la projection enrichie.
- T14 sur chaque route nouvelle ; aucune table de `matching` lue par l'API hors des fonctions.
- Détection de coordonnées : rien stocké ni journalisé en clair (C(26), D60) ; aucune coordonnée servie (D46).
- Aucun montant ni taux (T16) ; purge : seuls les brouillons, jamais une soumission ni un journal.
- I-4 : SHA complets de 01 et 02 prêts pour `security-reviewed: <date> covers <sha>…`.
- Sortie : `L4BS-n`, dans l'annexe ; veto explicite, s'il y en a un, sur `production`.

Un constat « jalon » ou « bloquant » ouvre une ligne `fix` ; s'il touche une migration poussée, une migration suivante.
