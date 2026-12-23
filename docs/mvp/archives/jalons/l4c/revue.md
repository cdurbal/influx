# L4C-R — revue groupée de fin de jalon (D71, `CLAUDE.md` §7 règle 5)
Plage : du commit d'ouverture de L4C à HEAD ; migration `0421` ; `apps/api/src/domains/backoffice/introduction-queue*` ;
`apps/backoffice/src/components/Introduction*`, `introduction-queue-view.ts`. Contrat : fiche, `modele.md`.
**Rapport de 10 Ko au plus** par revue : détail complet (fichier, ligne, scénario, correctif) pour les seuls constats
« bloquant » et « jalon » ; **une ligne** pour « avant production » et « plus tard ».

## Pour `testeur` (sonnet high)
- Annexe § Tests : chaque identifiant dans un titre, au plancher, vert ; aucun attendu antérieur affaibli (`git diff` de
  `matching-intro-claims`, `matching-intro-decisions`, `t2-rls-matrix`, `t4-roles`, `t16-commission`).
- Mutations annulées : condition du verrou retirée de la prise, masquage RG35 retiré de la liste, motif `other` sans
  commentaire accepté, `p_confirm_reveal` forcé à vrai par l'API : un test rougit-il ?
- Bords : verrou à 29 min 59 et 30 min 01 ; deux prises dans la même milliseconde ; échéance franchie pendant la
  lecture ; campagne fermée entre l'ouverture et la décision ; agent désactivé titulaire (RG49).
- Écrans : FR et EN, 1 024 et 1 280, clavier seul, AA ; budget e2e contre 20 s. Sortie : `L4CT-n`, dans l'annexe.

## Pour `expert-cybersecurite` (opus xhigh)
- **Invariants 1 à 7, 12** : titulaire seul ; RG35 par liste, compteur, identifiant, mesures ; une ouverture, une ligne
  `introduction.reviewed` ; la liste n'écrit rien et ne sert aucune identité non révélée hors libellés S-7.
- Révélation : jamais sans deux acceptations, confirmation et R frais de la session du contexte (jamais du corps).
- RG109.8 : aucune exportation par pagination, mesures ou « attention » ; T15 sur liste et ouverture, par compte et
  par adresse.
- Refus : la partie visée n'apprend rien (C(18)), ni par code, ni par délai, ni par compteur ; aucun montant (T16).
- I-4 : SHA complets de 01 prêts pour `security-reviewed: <date> covers <sha>…`.
- Sortie : `L4CS-n`, dans l'annexe ; veto explicite, s'il y en a un, sur `production`.

Un constat « jalon » ou « bloquant » ouvre une ligne `fix` ; s'il touche une migration poussée, une migration suivante.
