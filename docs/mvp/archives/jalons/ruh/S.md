# RUH-S — `docs(mvp): RUH arbitration, security`
Grille `expert-cybersecurite`. Skill : `security-rgpd-audit`.
**Lire :** fiche ; modèles P, M, A, B ; `10` §G (l. 679-751), §I (l. 813-848) ; `17` §7.1 (l. 2199-2298), §7.3
(l. 2434-2467) ; `18` T1 (l. 286-332), T9 (l. 643-666), T14 (l. 731-758), TM11, TM12 (l. 1012-1031) ;
`archives/jalons/rud/modele-secu.md` l. 36-41 ; `archives/jalons/rug/modele-secu.md` ; `apps/web/tests/frozen-keys.test.ts`,
`fixtures/frozen-keys-*.json` ; locales `creator-search.json`, `creator-profile.json`, `verification.json` (clés
citées, par `Grep`) ; `apps/api/src/platform/member-rate.ts` l. 39.
**Livrer :** `docs/mvp/jalons/ruh/modele-secu.md`, 10 Ko au plus :
- RU-30 : clés FR et EN gelées (badges et mention RG10, D48, RG61.6, « vos notes restent privées », `preview.observed`…) :
  base de RUH-T1 ;
- anonymat : D45, D46, RG65, `17` §7.1 ; RUBS-3 (nom de carte, `alt`, initiales, titre, adresse, `data-*`) : base de
  RUH-T2 ; E02b-Q5 ; aucune valeur hors couche A ;
- RG66 (une lecture par alias), RG59, RG63 ; lectures d'images de A contre T9 et le débit ; CA39.5 (`shortlistId`,
  jamais d'alias) ;
- D48, D78 : aucun montant ; phrase des coûts (E02b.1-S40) relue ;
- E15-Q4 (lien de réseau) ; RG104 ; ligne 10 selon F0 Q5 (lecture de l'agent journalisée, RG40) ;
- **demande groupée (F0 Q12)** : route ou porte de A contre T14 (créateur seul, compte de la session, aucune
  demande d'autrui), tout ou rien, journal de chaque demande, RG12 au dépôt sans examen d'une audience avant la
  propriété ; code né d'un geste (D95 (5)), nom de fichier jamais lu, captures (T9, D82) ; clés `verif.*` gelées ;
  débit (`member-rate.ts`) ;
- I-4 : commits qui exigent `security-reviewed:` (03, 04, 05, 08, 09, 10, 11, 12 attendus ; ajouter ou retirer, motivé) ;
- relecture de P, M, A : accord ou veto, une ligne par décision qui touche l'anonymat ou une lecture.
**Ne pas toucher :** code ; spécifications ; décisions du fondateur.
**Prouver :** chaque point a sa ligne ; veto éventuel motivé (règle, scénario).
**Arrêt si :** veto ; une décision exige un changement serveur hors F0 Q9 et Q12.
