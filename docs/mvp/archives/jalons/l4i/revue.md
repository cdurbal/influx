# L4I — revue groupée de fin de jalon
Plage : du commit d'ouverture de L4I au dernier `fix`. Rapport de 10 Ko au plus par agent, pour `l4i/annexe.md` § Revue
(`L4IT-n` ou `L4IS-n`). Détail complet (fichier, ligne, scénario, correctif) pour les seuls constats « bloquant » et
« jalon » ; une ligne pour « avant production » et « plus tard ». Aucun fichier modifié ; diff lu par fichier.

## Pour `testeur`
- Couverture : chaque identifiant de l'annexe § Tests existe sous son nom, planchers tenus ; CA36 à CA41, CA82 à CA84
  tracés vers un test ou renvoyés à un jalon nommé.
- RG72 : charge utile brute de l'autre partie comparée avant et après dépôt, pas une liste de champs (activité,
  non-lus, ordre de liste, notifications).
- Frontières : 10 et 11 documents ; taille exacte et +1 octet ; deux agents au même contrôle ; dépôt puis clôture.
- T9.5 : métadonnées lues dans les octets, pas un booléen. E2e : ≤ 10 s, aucune attente fixe, éclats sous 7 min 30.
- Fiche : invariants 1, 2, 4, 6, 7, 8, 11 vérifiés un par un.

## Pour `expert-cybersecurite`
- I-4 : migrations de 01 et 02 (portes `SECURITY DEFINER`, `search_path` vide, `REVOKE`, `GRANT`, `EXECUTE`,
  politiques par canal, `original_filename`) ; marqueur `security-reviewed:` à prévoir.
- Conditions de l'avis P11 (`modele.md` §1) tenues dans le code, une par une.
- D46, RG69 : nom d'origine absent de toute réponse membre, e-mail, journal pino, erreur, alerte.
- D90, T9.2, T9.7 : aucune URL signée ou publique, aucun hôte, clé, en-tête R2/S3 ; journal avant service.
- Relais : sniff avant ré-encodage, borne de pixels, `nosniff`, `Content-Disposition`, débits et quotas (T15, T9.8).
- RG72, RG118 : rien de déductible par l'autre partie (404 unique, compteur, e-mail, ordre). C(24) : lecture
  non participante motivée.
