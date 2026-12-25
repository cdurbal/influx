# L4F — revue groupée de fin de jalon
Plage : du commit d'ouverture de L4F au dernier `fix`. Rapport de 10 Ko au plus par agent, dans `l4f/annexe.md` § Revue
(une ligne par constat, `L4FT-n` ou `L4FS-n`). Détail complet (fichier, ligne, scénario, correctif) pour les seuls
constats « bloquant » et « jalon » ; une ligne pour « avant production » et « plus tard ». Chaque constat « bloquant » ou
« jalon » devient une ligne `fix` au `run.md`.

## Pour `testeur`
- Couverture : chaque identifiant de l'annexe § Tests existe sous son nom et est vert ; CA de l'annexe § Critère de
  fin tracés ou renvoyés à L4G ou L4H.
- T19 d) : la comparaison porte sur la charge utile brute de chaque route membre, pas sur une liste de champs.
- Idempotence, plafonds 20 et 300 (frontières exactes), cycle de notification (immédiat, rappel, réarmement).
- E2e : durées mesurées contre 20 s ; aucune attente fixe (le sondage de P7 se pilote) ; éclats sous 7 min 30.
- Fiche : invariants 2 à 6, 9, 10, 14 vérifiés un par un.

## Pour `expert-cybersecurite`
- I-4 : migrations de 01 et 02 (portes `SECURITY DEFINER`, `search_path` vide, propriétaires, `GRANT`, `EXECUTE`) ;
  marqueur `security-reviewed:` à prévoir.
- D47 : aucune donnée dérivée d'un aparté invisible (compteur, ordre, état, curseur, e-mail) ; tentative sur l'aparté
  adverse journalisée sans contenu.
- D46 : aucune coordonnée de l'autre partie dans une réponse, un e-mail ou le texte de l'information.
- `sender_account_id` et tout identifiant d'agent jamais servis à un membre ; aucun droit de lecture des messages à
  `influx_agent` ou `influx_admin` (L4G).
- T14 : 404 unique, corps compris ; débit par adresse sur les routes neuves.
- E-mails : ni texte ni extrait ; lien du fil sans élargir le contrôle de sortie ; aucune adresse de réponse.
- D78 : aucun montant ni taux ; registre et journaux sans texte de message (RG46).
