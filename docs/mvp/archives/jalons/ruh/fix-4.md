# RUH-fix-4 — `test(web): the refusals and failures of the selection, the note, the request and the checks (RUHT-4)`
Grille `testeur`. Skill : `test-strategy`.
**Constat :** RUHT-4 (annexe § Revue) : RUH-T5 (états sans maquette, B familles F1 à F8) sans refus ni échec provoqué
en e2e ; `data-selection-failure` jamais lu ; six crochets sans test unitaire.
**Lire :** `ruh/modele-ux.md` §1 ; `creator-search/use-selection-toggle.ts`, `ProfileSelection.tsx`, `ShortlistNote.tsx`,
`use-note-autosave.ts`, `use-selection-request.ts`, `shortlists-view.ts` (`SelectionFailure`) ;
`creator-profile/CreatorMyProfile.tsx` l. 440-470 ; `page.route` : `e2e/account-data.spec.ts` l. 57-91 ;
`brand-creator-shortlists.spec.ts`, `verification-creator.spec.ts` (RUH-T9).
**Livrer :** chaque cas « RUH-T5 » dans son titre, `page.route` limité à l'appel visé :
- ajout refusé (un `SelectionFailure` du contrat) : région et texte sous le cœur (`data-selection-failure`), cœur
  inchangé, focus gardé ;
- `PUT` de la note en 500 : « Réessayer », texte gardé, aucun second envoi sans geste ;
- lecture des vérifications en échec, puis « Envoyer » : l'écran figé tel quel (RUHU-2 : le profil part seul sans le
  dire ; constater, ne pas corriger) ;
- demande de sélection refusée : message, formulaire gardé ;
- unitaire de `use-selection-toggle` (clic en vol, attente, refus, ajout et retrait annoncés) ; Vitest tourne en
  `node` : au besoin, décision extraite en fonction pure dans `creator-search/`, comportement constant.
**Ne pas toucher :** comportement des écrans ; contrats ; aucune dépendance (jsdom, testing-library) ; planchers.
**Prouver :** `pnpm check:fast` ; `pnpm --filter @influx/web exec playwright test brand-creator-shortlists
verification-creator --reporter=line` ; planchers relevés. Budget +6 s au plus (cas greffés aux sessions existantes).
**Arrêt si :** un défaut d'écran autre que RUHU-2 (constat, pas de correctif) ; l'extraction change un comportement ;
budget dépassé.
