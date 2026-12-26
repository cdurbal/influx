# L4G — revue groupée de fin de jalon
Plage : du commit d'ouverture de L4G au dernier `fix`. Rapport de 10 Ko au plus par agent, pour `l4g/annexe.md` § Revue
(`L4GT-n` ou `L4GS-n`). Détail complet (fichier, ligne, scénario, correctif) pour les seuls constats « bloquant » et
« jalon » ; une ligne pour « avant production » et « plus tard ». Aucun fichier modifié ; diff lu par fichier.

## Pour `testeur`
- Couverture : chaque identifiant de l'annexe § Tests existe sous son nom et est vert ; CA de l'annexe § Critère de
  fin tracés vers un test ou renvoyés à un jalon nommé.
- T5.1 et T5.5 échouent vraiment si l'on rend le droit ou si l'on ajoute un lecteur (mutation constatée).
- T5.2 : exactement une ligne par appel, page vide et refus compris ; frontières 40 et 41 de RG61, 90 jours exacts.
- T19 d) : charge utile brute de chaque route membre, pas une liste de champs.
- E2e : durées contre 20 s ; aucune attente fixe ; éclats sous 7 min 30.
- Fiche : invariants 2, 4, 6, 8, 9, 10 vérifiés un par un.

## Pour `expert-cybersecurite`
- I-4 : migrations de 01 à 04 (portes `SECURITY DEFINER`, `search_path` vide, propriétaires, `REVOKE`, `GRANT`,
  `EXECUTE`, droits du worker) ; marqueur `security-reviewed:` à prévoir.
- A10 : aucun chemin de lecture hors de la porte, droits par colonne et vues compris ; journal écrit avant la première
  ligne servie, append-only ; une transaction annulée ne sert aucun message sans trace.
- T5.6, T5.7 : refus membre, `aal1`, suspendu ; consultation du journal et du classement journalisée.
- D47, RG54, RG133 : aucune lecture ni écriture d'agent déductible par l'autre partie (compteur, ordre, état, e-mail).
- D46, D78 : aucune coordonnée, aucun montant hors du modèle §2 ; aucun texte dans un journal, une alerte, une erreur.
- T14, T15 : 404 unique, débits par compte et par adresse sur les routes neuves ; texte brut au front.
- P8 : l'avis écrit en A tient au vu du code livré.
