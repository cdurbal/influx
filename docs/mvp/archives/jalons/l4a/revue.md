# L4A-R — revue groupée de fin de jalon (D71, `CLAUDE.md` §7 règle 5)
Plage : du commit d'ouverture de L4A à HEAD ; migrations `0401` à `0411`. Contrat : fiche, `modele.md` et son avis de
sécurité. **Rapport de 10 Ko au plus** par revue : détail complet (fichier, ligne, scénario, correctif) pour les seuls
constats « bloquant » et « jalon » ; **une ligne** pour « avant production » et « plus tard ».

## Pour `testeur` (sonnet high)
- Annexe § Tests : chaque identifiant dans un titre, au plancher, vert ; aucun attendu antérieur affaibli (`git diff` de
  `t16-commission`, `t2-rls-matrix`, `t4-roles`, `t8-privacy-execution`, `campaigns-*`, `profiles-creator-identity`).
- T18, TM2, T19 a) à c), TB4 : le test échoue-t-il si la règle est retirée ? Trois mutations annulées : contrainte des
  deux acceptations, `messages_party_channel`, une écriture de RG74.
- Concurrence : deux connexions réelles. Bords : 10e et 11e candidature, 5e et 6e du jour, 30e et 31e de la campagne,
  verrou à 30 min, échéance un vendredi soir, 31 décembre (référence annuelle).
- Éclats base en CI contre 7:30. Sortie : `L4AT-n`, reportés dans l'annexe § Revue.

## Pour `expert-cybersecurite` (opus xhigh)
- **D'abord la révélation** : tout chemin vers `identity_revealed_at`, droits d'`influx_intro_owner`, marqueur de
  transaction, `search_path`, aucun `execute` dynamique, conditions de l'avis S tenues.
- **Oracles** (invariants 4, 5, 7) : ce qu'une partie apprend par une ligne, un code d'erreur, un horodatage, un compteur,
  une référence `MER-`, un délai, un export.
- **Apartés** : politiques constantes, activité, curseurs, déclencheurs ; échange direct ; aucun `SELECT` d'agent sur
  `messages`.
- Aucun taux ni calcul (T16) ; aucun texte ni coordonnée dans la file, le registre ou les journaux (D46, D60).
- Effacement et export (11) ; refus journalisés bornés ; script de `staging` sans écriture ni secret.
- I-4 : SHA complets de 01 à 11 prêts pour l'attestation `security-reviewed: <date> covers <sha>…`.
- Sortie : `L4AS-n`, reportés dans l'annexe § Revue ; veto explicite, s'il y en a un, sur `production`.

Un constat « jalon » ou « bloquant » ouvre une ligne `fix` ; s'il touche une migration poussée, une migration suivante.
