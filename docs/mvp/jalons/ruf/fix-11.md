# RUF-fix-11 — `feat(web): show the profile steps as a third level of the member column`
Grille `dev-react-node`. Skill : `design-system-influx`. Extension RUF-X, D97 (2), (3), (8) ; aucune route, lecture d'API, champ
ni token neufs. Avant fix-12 : les écrans d'aujourd'hui (E03.6, E03.7, E10.4 à E10.6) restent.
**Lire :** annexe § Extension RUF-X ; `decisions-detail.md` § D97 (l. 1122-1130) ; maquette `maquettes/profil-definitif.html` :
A1, A3 (l. 443-487, 614-665), § 2 (l. 710-715), § 3 et C1 (l. 850-898), § 4 table et accessibilité (l. 985-996, 1013-1020),
§ 5 (l. 1030-1045, 1054), § 7 points 3, 4, 5, 9 (l. 1102-1109) ; `modele-archi.md` §1 ; code (`apps/web/src/`) :
`components/member/MemberNav.tsx`, `MemberShell.tsx` l. 112-122, 374-445, `shell-classes.ts`, `use-same-page-links.ts`,
`lib/member-nav.ts` l. 94-122, `components/member/ui/Wizard.tsx` l. 160-187, `ui/icons.ts` ;
`creator-profile/creator-profile-steps.ts` l. 208-291, `CreatorProfileScreen.tsx` l. 132-145, 296-335, 517-552, 646-720 ;
`brand-profile/brand-profile-steps.ts` l. 150-235, `BrandProfileScreen.tsx` l. 267-270, 465-500, 554-600 ; tests
`member-nav.test.ts`, `member-nav-ui.test.ts`, `member-wizard.test.ts`, `profile-steps.test.ts`.
**Livrer :**
- colonne ≥ 1 024 px, créateur et marque : sous « Mon profil » / « Mon profil de marque », liste de liens nommée
  `wizard.stepsLabel` : forme + « n · libellé » + mot `wizard.stepState` (virgule masquée ; créateur `wizard.steps.N.short`,
  marque titres complets), puis `wizard.review.title` (`ListChecks`) ; états par `stepStatesOf` ; formes `CircleCheck`,
  `TriangleAlert`, `CircleDot`, `CircleDashed` (ces deux ajoutées à `icons.ts`) ; `data-step-state` sur chaque lien, valeurs
  des segments ; 44 px au moins ; classes dans `shell-classes.ts` ;
- quand : étape non `edit` et revue (moment 1) : étapes + entrée de revue, courante sur la revue ; étape `edit` (E03.8,
  E10.7 : moment 3) : étapes seules ; E03.7, E10.5, E10.6, autres pages, chargement, sans alias : rien. « Mon profil »
  ancêtre dès qu'une étape ou la revue est courante ; un seul `aria-current="page"` ;
- source unique : la colonne dessine la résolution de l'écran (`creatorScreenOf`/`brandScreenOf`, `stepStatesOf`), jamais
  une seconde logique. Voie préférée : l'écran la publie par le contexte membre (comme `creatorProfile.adopt`), effacée au
  démontage (fix-12 tiendra un moment que l'adresse ne dit pas). Admise : le shell lit `?step=` (`useSearchParams` dans un
  `Suspense` local, repli sans étapes) sur le résumé qu'il tient. Choix et raison dans le corps ;
- liens d'étape : `pushState` par `useSamePageLinks` posé sur la colonne, comme les segments ; focus au `h2` (C41) ;
  `ClientLinks`, `useLeavingPage` intacts ;
- C41 : `h1` = `page.title` à tout moment, créateur et marque ; `wizard.title`, `wizard.editTitle` retirées des deux espaces,
  FR et EN ; `creatorProfile:wizard.draftLead` sous le `h1` en brouillon (marque : `draftNote` inchangée) ; segments masqués
  dès `lg` par une prop de `Wizard` (planche `state-board` inchangée), gardés dessous ; E10.7 sans segments ;
- `account:nav.accountProfile` : « Mon profil de marque » / “My brand profile” ; clés neuves mot pour mot de la maquette
  (l. 1031-1038, 1042) ; liste clé, FR, EN dans le corps, pour le juriste (relecture D48 avant `production`).
**Ne pas toucher :** clés gelées (RUF-T1) ; tokens ; E03.6, E03.7 et l'aperçu (fix-12) ; C44 (fix-13) ; barre du bas et
page-menu sous 1 024 px ; `apps/api`, `packages/*`, `supabase/**` ; `e2e/visual/**`, `e2e/support/visual/**` (couples qui
changent listés dans le corps).
**Prouver :** `pnpm check:fast` ; `pnpm --filter @influx/web exec playwright test e2e/creator-profile.spec.ts
e2e/brand-profile.spec.ts e2e/member-shell.spec.ts e2e/creator-portfolio.spec.ts e2e/verification-creator.spec.ts
e2e/verification-brand.spec.ts --reporter=line` (son serveur fait `next build` : un `useSearchParams` sans `Suspense` y
échoue) ; unitaires : entrées de colonne par écran (moment 1, revue, moment 3, E03.7, chargement), rendu de `MemberNav`
(ancêtre, un seul `aria-current`), prop de segments de `Wizard` ; e2e dans les parcours existants : à 1 440, étapes et mots,
`aria-current` sur l'étape, clic d'étape de colonne puis saisie gardée, segments masqués ; à 375, segments visibles, rien
dans la barre ; E10.7 sans segment ; chaque ajout rouge sans le correctif, une fois ; assertions lisant `wizard.title`,
`editTitle` ou cliquant un segment à 1 440 passées à `page.title` et aux liens de colonne, sans être assouplies, listées ;
axe 0 sur une étape à 1 440 FR. Planchers relevés. Budget e2e ≤ +3 s mesuré avant et après (`--workers=1`), dit dans le corps.
**Arrêt si :** une clé gelée changerait ; un token ou un texte hors maquette serait nécessaire ; colonne et C41 diraient
deux états pour une étape ; le build exigerait de suspendre tout le shell ; budget dépassé.
