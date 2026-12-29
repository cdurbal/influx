# L4J — revue groupée de fin de jalon
Plage : du commit d'ouverture de L4J au dernier `fix`. Rapport de 10 Ko au plus par agent, pour `l4j/annexe.md` § Revue
(`L4JT-n` ou `L4JS-n`). Détail complet (fichier, ligne, scénario, correctif) pour les seuls constats « bloquant » et
« jalon » ; une ligne pour « avant production » et « plus tard ». Aucun fichier modifié ; diff lu par fichier.

## Pour `testeur`
- Couverture : chaque identifiant de l'annexe § Tests existe sous son nom, planchers tenus ; CA85 à CA90, TB4 à TB6
  tracés vers un test ou renvoyés à un jalon nommé.
- CA90 et RG163 : charge utile brute des membres comparée avec et sans alerte (liste, fil, activité, non-lus,
  notifications), pas une liste de champs.
- Frontières : objet de 2, 3, 80, 81 caractères ; deux accords simultanés ; accord sur un remplacé ; second échange
  non clos ; corpus des montants (séparateurs, devises, arrondi, lettres).
- Aucun montant stocké ni affiché aux membres (D48, D78) : grep des réponses et des libellés.
- E2e : ≤ 15 s, aucune attente fixe, éclats sous 7 min 30.
- Fiche : invariants 1, 2, 4 à 9, 11, 12 vérifiés un par un.

## Pour `expert-cybersecurite`
- I-4 : migrations de 02 à 05 (portes `SECURITY DEFINER`, `search_path` vide, `REVOKE`, `GRANT`, `EXECUTE`,
  politiques, `audit.event_types`) ; marqueur `security-reviewed:` à prévoir.
- C(50), C(52), C(53) tenues en base ; RG164 : `private_amount_source()` ne rend qu'un rôle ; un membre n'en apprend
  rien (route, erreur, délai, e-mail).
- Jeton d'alerte : lié au corps, au canal, au fil et à l'agent ; rejeu, durée, comparaison à temps constant.
- RG150 : objet absent des e-mails, journaux pino, registre, alertes ; nom d'un agent non participant jamais servi.
- L4HS-9 soldée : aucun fil sans détection ; aucune réponse ne distingue un fil illisible d'un fil inconnu.
