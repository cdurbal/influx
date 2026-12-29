# L4K — revue groupée de fin de jalon (et de fin du Lot 4)
Plage : du commit d'ouverture de L4K au dernier `fix`. Rapport de 10 Ko au plus par agent, pour `l4k/annexe.md`
§ Revue (`L4KT-n` ou `L4KS-n`). Détail complet (fichier, ligne, scénario, correctif) pour les seuls constats
« bloquant » et « jalon » ; une ligne pour « avant production » et « plus tard ». Aucun fichier modifié.

## Pour `testeur`
- Couverture : chaque identifiant de l'annexe § Tests existe sous son nom, planchers tenus ; CA6, CA7, Q12, RG54
  tracés vers un test.
- CA6 : charge de l'instantané comparée brute, avant et pendant l'examen ; table champ → régime exhaustive.
- Frontières : date limite reportée, avancée ; plafond haussé, baissé ; correction pendant l'examen ; `paused`.
- Accueils : charge brute avant et après révélation ; zéro élément ; compte suspendu.
- Téléphone : 374/375/767/768 px de large, 499/500 px de haut ; rétrécissement avec une prise en cours.
- `18` §10 Lot 4 : chaque case non cochée a une preuve nommée ou une échéance.
- E2e ≤ 20 s, aucune attente fixe, éclats sous 7 min 30. Invariants 1 à 11 de la fiche vérifiés un par un.

## Pour `expert-cybersecurite`
- I-4 : migration de 01 (garde, porte, `GRANT`, `audit.event_types`), de 06 s'il y en a une, code de 07 ; marqueur
  `security-reviewed:` à prévoir.
- P13 : conditions de `modele.md` §1 tenues par le serveur ; aucune affaiblit le poste de travail (D12, D37) ;
  réauthentification avant valider ou refuser.
- Téléphone : aucun chemin de lecture d'un fil hors de la fonction journalisante (T5.1) ; fil non participant non
  monté ; masquage jamais tenu pour une mesure de sécurité.
- Q12 et D78 : aucun champ interne ni montant dans un e-mail, une notification ou une réponse servie au créateur.
- Accueils et cloche : aucune identité avant révélation (D45), aucun texte de message, aucune coordonnée (D46).
- RG54 : identifiant d'une autre marque refusé ; jamais servi au créateur.
