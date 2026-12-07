# RUG-S — `docs(mvp): RUG arbitration, security`
Grille `expert-cybersecurite`. Skill : `security-rgpd-audit`.
**Lire :** fiche ; modèles P, A, B ; `09` §I (l. 687-791), §J (l. 792-833) ; `11` §D (l. 365-411) ; `18` T1
(l. 286-332), T14 (l. 731-758), T16 (l. 759-790), TM11 (l. 1012-1020) ; `archives/jalons/ruf/modele-secu.md` ;
`rud/modele-secu.md` l. 36-40 ; `apps/web/tests/frozen-keys.test.ts`, `fixtures/frozen-keys-ruf.json` ; locales
`campaign.json` (clés citées, par `Grep`) ; titres de `apps/api/db-tests/campaign-feed-route.test.ts`,
`campaigns-creator-feed.test.ts`.
**Livrer :** `docs/mvp/jalons/rug/modele-secu.md`, 10 Ko au plus :
- RU-30 : clés FR et EN gelées (déclaration RG85, notices RG32 et RG40, RG80, D48, étiquettes de couche, zone
  interne) : base de RUG-T1 ;
- D78 : valeurs jamais lues par un créateur (budget, tranche, valeur du produit, référence interne…) ; preuve serveur
  existante ou cas `db-tests` à ajouter (RUBS-4, RUG-T6) ; T16 (RUG-T7) ;
- RG24 et F0 Q6 (fiche close) : accord ou veto ;
- RG81, RU-37 : aucun contact, aucun commercial nommé ; site et nom de fichier jamais montrés ;
- RUBS-5 relu ; journaux (D60) ; serveur inchangé (RUG-T3) ; exception `packages/domain` de A relue ;
- I-4 : commits qui exigent `security-reviewed:` (04, 05, 08, 09 attendus ; ajouter ou retirer, motivé) ;
- relecture de P et A : accord ou veto, une ligne par décision qui touche une donnée interne ou un montant.
**Ne pas toucher :** code ; spécifications ; décisions du fondateur.
**Prouver :** chaque point a sa ligne ; veto éventuel motivé (règle, scénario).
**Arrêt si :** veto ; une décision exige un changement serveur hors F0 Q8.
