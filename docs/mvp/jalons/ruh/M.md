# RUH-M — `docs(mvp): RUH arbitration, matching`
Grille `expert-matching`. Skill : `matching-spec`.
**Lire :** fiche ; F0 ; `modele-po.md` ; `E02` l. 212-240 ; `E02b` l. 226-260 ; `E09` l. 209-239 ; `E15` l. 120-127 ;
`10` §D (l. 415-514 : RG42 l. 473, RG45 l. 499), §E (l. 515-624), §F (l. 625-650) ; `07` RG48, RG113 (l. 517, 560) ;
`archives/jalons/rud/modele-matching.md` §4 ; `packages/contracts/src/creator-search.ts` (l. 59, 139-153),
`creator-projection.ts` (l. 55-113) ; locales `creator-search.json`, `creator-profile.json` (`preview.share.*`,
`reference.*`, par `Grep`).
**Livrer :** `docs/mvp/jalons/ruh/modele-matching.md`, 10 Ko au plus :
- E02-Q3 : part d'audience = tranches servies de F6 (`ge_80`, `50_80`, `lt_50`), choix multiple, visible si un pays ;
  raisons sans « 10 à 30 % » ni « 30 à 50 % » ;
- E02-Q4, E09-Q6 : libellés courts par tranche (clé, bornes, aucune tranche inventée) ;
- E02-Q6 : badge de photo, sources et priorité ; « Profil récent » (RG45.2) contre « Nouveau profil » ;
- E02b-Q1 : barres des tranches servies, jamais un pays sous 10 % ; E02b-Q11 : portée et engagement (RG48, RG113) ;
  E02b-Q12 : `figuresMeasuredAt` de la ligne ;
- E02-Q5, E09-Q11 : vigilance (RG42) et date des chiffres sur la carte, part règle (forme : B) ;
- E15-Q2 : exemple tiré de `before` (RUD-M §4) confirmé, ou amendé avec motif.
**Ne pas toucher :** code ; spécifications ; contrats.
**Prouver :** chaque réponse cite le champ servi (fichier:ligne) ; aucune valeur reconstituée.
**Arrêt si :** une réponse exige une donnée non servie, un score (D11) ou affaiblit le k-anonymat (RG52, TM12.1) :
ligne `fondateur`.
