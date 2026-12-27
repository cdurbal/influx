# L4H — revue groupée de fin de jalon
Plage : du commit d'ouverture de L4H au dernier `fix`. Rapport de 10 Ko au plus par agent, pour `l4h/annexe.md` § Revue
(`L4HT-n` ou `L4HS-n`). Détail complet (fichier, ligne, scénario, correctif) pour les seuls constats « bloquant » et
« jalon » ; une ligne pour « avant production » et « plus tard ». Aucun fichier modifié ; diff lu par fichier.

## Pour `testeur`
- Couverture : chaque identifiant de l'annexe § Tests existe sous son nom, planchers tenus ; CA20 à CA25, CA42 à CA46
  tracés vers un test ou renvoyés à un jalon nommé.
- TM7 : le corpus est figé (un cas modifié fait échouer, mutation constatée) ; seuils de `18` §6.5 réellement
  bloquants ; rappel consigné.
- CA21 : zéro ligne écrite par le contrôle préalable, toutes tables comptées ; RG50 et RG83 : charge utile brute, pas
  une liste de champs.
- Frontières : 5 et 6 signalements actifs ; levée d'un blocage par un tiers refusée ; période nocturne rejouée.
- E2e : durée contre 10 s ; aucune attente fixe ; éclats sous 7 min 30.
- Fiche : invariants 1, 2, 5, 7, 8, 10, 11 vérifiés un par un.

## Pour `expert-cybersecurite`
- I-4 : migrations de 02 à 04 (portes `SECURITY DEFINER`, `search_path` vide, `REVOKE`, `GRANT`, `EXECUTE`, droits du
  worker sur `audit.*`) ; marqueur `security-reviewed:` à prévoir.
- C(26) : aucun texte détecté dans une table, l'audit, pino, une alerte, un e-mail, une erreur ; positions seules.
- Indicateurs : `sent_despite_warning` non forgeable par le client ; contexte de marque lu en base.
- C(27), RG140, T19 f) : aucun chemin (politique, porte, route, compteur, alerte) ne montre à un agent un signalement
  visant un message d'agent, ni à l'administrateur auteur ; le signalant ne lit pas l'auteur.
- RG83, RG50 : rien de déductible par la personne visée ou le destinataire (état, compteur, ordre, e-mail).
- Blocage : écriture fermée aux deux en base, pas seulement à la route ; rien supprimé ni dé-révélé ; exclusion de
  recherche intacte.
- I-3 : e-mail sans autre donnée que tête, séquence, instant, statut ; destinataire en configuration, aucun secret
  dans le code ; AL36 sur rupture. T14, T15 : 404 unique, débits sur les routes neuves.
