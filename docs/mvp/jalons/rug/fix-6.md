# RUG-fix-6 — `feat(web): the brand deletes a draft, refused or submitted campaign from its list`
Grille `dev-react-node`. Skill : `design-system-influx`.
**Retour du fondateur (F1, 2026-12-08), mot pour mot :** « La marque doit pouvoir supprimer les campagnes en brouillon et
les campagnes non validées. » Décision : retrait journalisé, brouillon, refusée, soumise (D99, fix-5).
**Lire :** annexe § Recette du fondateur (F1) ; § D99 ; `E12` l. 73-104 ; code : `CA/CampaignListScreen.tsx`,
`campaign-list-view.ts`, `campaign-api.ts`, `use-campaign-passage.ts` (modèle) ; `U/RowList.tsx` l. 19-39 (`action`),
`Dialog.tsx` ; spec `e2e/brand-campaign-states.spec.ts` l. 54-156, 295 ; `e2e/visual/app-deviations.ts` l. 989-1024.
**Livrer :**
- d'abord, sans correctif : cas rouge (aucun geste de suppression sur une ligne `draft`) ;
- « Supprimer » (bouton texte, nom « Supprimer la campagne {titre} ») dans `action` des seules lignes `draft`,
  `rejected`, `pending_review` ; dialogue C27 : ce qui disparaît, définitif ; pour une soumise, qu'elle sort de l'examen
  de votre commercial ; « Supprimer », « Annuler » ; ni délai ni nom de commercial (RU-29, RU-37) ;
- `POST …/withdraw` une fois ; succès : ligne retirée, annonce polie (C29), focus au titre de la liste ; 404 : même
  effet ; échec : C17 dans le dialogue, rien de retiré ; état hors du composant ;
- clés neuves `campaign:list.withdraw.*` FR/EN listées (relues à F1) ; aucune clé gelée ; cause neuve
  `campaignListWithdraw` dans `RUG_CAUSES`, écarts `rug()` des couples E12.1 qui changent.
**Ne pas toucher :** API ; `RowList`, `Dialog` ; publiées, en pause, closes : aucun bouton.
**Prouver :** cas e2e FR puis EN : trois états supprimables, trois non ; clavier (focus piégé, Échap, retour) ;
« Annuler » sans appel ; RUG-T3 étendu au seul `withdraw` ; axe 375 et 1 440 ; `pnpm check:fast` ; `pnpm --filter
@influx/web exec playwright test e2e/brand-campaign-states.spec.ts --reporter=line` ; `E2E_VISUAL=app` E12.1 ;
planchers relevés. Budget +2 s.
**Arrêt si :** `RowList` ou `Dialog` doit changer ; un état publié montre « Supprimer » ; budget dépassé.
