# RUE-S — `docs(mvp): RUE arbitration, security`
Grille `expert-cybersecurite`. Skill : `security-rgpd-audit`.
**Lire :** fiche ; `modele-po.md`, `modele-archi.md`, `modele-ux.md` ; `E11a` l. 4-22, 177-193 ; `E11b` l. 4-21,
152-167 ; `E20a` l. 4-19, 164-179 ; `E20b` l. 4-19, 159-173 ; `05` F, G (l. 322-455), RG46, RG112, RG113, RG137
(`Grep`) ; `17` §3.2 (l. 418-464), §6.1, §6.3, §6.4 (l. 1815-1828, 1858-1939) ; D72 (`Grep "^## D72 " -A 20`).
**Livrer :** `docs/mvp/jalons/rue/modele-secu.md`, 10 Ko au plus :
- E11-Q6 (`code.sent` neutre gardé), E11-Q8 (consigne de sécurité de la phrase), E11-Q22 (« Utiliser une autre
  adresse » : déconnexion puis étape e-mail ; aucune session laissée ouverte) ;
- RU-30 : liste exacte des clés réglementaires FR et EN gelées (invariant 4, RUE-T1) ;
- E20.3 inversé (adresse avant code frais) : aucun code frais consommé sur une adresse refusée en local (U33,
  E20-Q10) ; E20.7 dans un repli : mot à taper, code `account_deletion`, aucun envoi sans les deux ;
- enregistrement au fil (A) : aucune donnée personnelle de plus dans les journaux (D60) ; RG143 (sans pays) ;
- I-4 : commits qui exigent `security-reviewed:` (03, 08, 09 attendus par le plan ; ajouter ou retirer, motivé) ;
- relecture de P et A : veto ou accord, une ligne par décision touchant code, session ou effacement.
**Ne pas toucher :** code ; spécifications ; décisions du fondateur.
**Prouver :** chaque point a sa ligne ; veto éventuel motivé (règle, scénario).
**Arrêt si :** veto ; une décision exige un changement serveur (RUE n'en a pas).
