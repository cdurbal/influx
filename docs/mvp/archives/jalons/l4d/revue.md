# L4D-R — revue groupée de fin de jalon (D71, `CLAUDE.md` §7 règle 5)
Plage : du commit d'ouverture de L4D à HEAD ; migrations de 01 à 03 ; `domains/introductions/*`,
`connectors/brevo/index.ts`, `maintenance/periodic.ts` ; `apps/web/src/components/introductions/*`. Contrat : fiche,
`modele.md`. **Rapport de 10 Ko au plus** par revue : détail complet (fichier, ligne, scénario, correctif) pour les
seuls constats « bloquant » et « jalon » ; **une ligne** pour « avant production » et « plus tard ».

## Pour `testeur` (sonnet high)
- Annexe § Tests : chaque identifiant dans un titre, au plancher, vert ; aucun attendu antérieur affaibli (`git diff`
  de `matching-intro-reveal`, `introductions-member-*`, `introductions-emails`, `t1-anonymisation`, `t2-rls-matrix`,
  `t4-roles`, `t16-commission`).
- Mutations annulées : confirmation retirée du contrôle serveur, politique révélée sans test de révélation, relance
  d'une partie qui a accepté, un interdit de RG78 ajouté au rendu : un test rougit-il ?
- Bords : J+3, J+6, J+7 à ±1 s ; acceptation et clôture dans la même seconde ; refus contre seconde acceptation ;
  CGU changée entre deux acceptations (RG68).
- Écrans : FR et EN, 375 et 1 280, clavier seul, AA ; budget e2e contre 20 s ; quatre éclats sous 7 min 30.
  Sortie : `L4DT-n`, dans l'annexe.

## Pour `expert-cybersecurite` (opus xhigh)
- **Invariants 1 à 8, 10, 11** : rien avant la seconde acceptation ; politique révélée en base, testée sur la réponse
  brute ; aucune coordonnée à l'écran, en réponse ni en e-mail (D46) ; aucun montant (T16) ; 404 unique (T18 e).
- Refus de partie : ni motif, ni côté, ni délai qui renseigne l'autre partie (C(18), RG88).
- Worker : droits limités aux portes de 03 et au statut des e-mails ; contenu de l'e-mail contre RG78 et RG100.
- **Relectures dues** : `0420` (L4BS-1 = L4CS-6) ; `reject_introduction` et `export_document` (L4AS-1).
- I-4 : SHA complets de 01, 02, 03 et des relectures, prêts pour `security-reviewed: <date> covers <sha>…`.
- Sortie : `L4DS-n`, dans l'annexe ; veto explicite, s'il y en a un, sur `production`.

Un constat « jalon » ou « bloquant » ouvre une ligne `fix` ; s'il touche une migration poussée, une migration suivante.
