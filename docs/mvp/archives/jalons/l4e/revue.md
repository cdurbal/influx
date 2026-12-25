# L4E — revue groupée de fin de jalon
Plage : du commit d'ouverture de L4E au dernier `fix`. Rapport de 10 Ko au plus par agent, dans `l4e/annexe.md` § Revue
(une ligne par constat, `L4ET-n` ou `L4ES-n`). Détail complet (fichier, ligne, scénario, correctif) pour les seuls
constats « bloquant » et « jalon » ; une ligne pour « avant production » et « plus tard ». Chaque constat « bloquant » ou
« jalon » devient une ligne `fix` au `run.md`.

## Pour `testeur`
- Couverture : chaque identifiant de l'annexe § Tests existe sous son nom et est vert ; CA27 à CA37 et TM3.4 tracés.
- Échec partiel (RG60) : un cas par cause, message mot pour mot, « ce qui a réussi reste ».
- Plafonds (20, 60) lus en table et non en dur, au serveur comme à l'écran.
- E2e : durées mesurées contre 20 s ; aucune attente fixe ; éclats sous 7 min 30.
- Fiche : invariants 1 à 6, 9, 10, 12 vérifiés un par un.

## Pour `expert-cybersecurite`
- I-4 : migrations de 01 et 02 (portes `SECURITY DEFINER`, `search_path` vide, propriétaires, `GRANT` par colonne,
  politiques) ; marqueur `security-reviewed:` à prévoir.
- D45 : rien d'identifiant du créateur vers la marque, réponse d'API comprise (CA34) ; G4 à G6 jamais côté marque.
- D46 : aucune coordonnée de la marque vers le créateur ; motif libre : contrôle existant inchangé.
- D78 : aucun montant ni taux dans les réponses neuves ni à l'écran.
- RG64 : l'autorisation n'est accessible qu'à un admin `aal2`, consommée une fois, journalisée ; un agent ne se l'accorde pas.
- RG63 : retrait refusé après révélation ; motif jamais servi à un membre.
- File 9 : une entrée ne se clôt que par un lot de l'appelant sur sa campagne.
- Journalisation (invariant 13) ; aucune donnée personnelle superflue au registre (motif hors `batch_created`, EC-L4A-07-5).
