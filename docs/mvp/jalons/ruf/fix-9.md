# RUF-fix-9 — `fix(web): keep a completed step green when moving to the next step`
Grille `dev-react-node`. Défaut relevé par le fondateur en recette sur `staging` (2026-12-06), compte de test créateur.
**Constat (capture du fondateur) :** assistant créateur, étape « Vérifier et publier » ; en haut, C41 montre les segments
1, 3 et 5 en orange (états `gap`/`todo`) et 2 et 4 en vert, avec « 3 étapes à compléter », alors que les informations
des cinq étapes ont été saisies et que les segments étaient verts avant le passage à l'étape suivante. Les valeurs sont
bien relues dans le récapitulatif (titre court, bio, collaborations). **Attendu :** un segment dont tous les champs
obligatoires sont renseignés reste vert (`done`) après « Continuer », au retour (`goBack`) et à la relecture ; « n étapes
à compléter » ne compte que les vrais manques serveur.
**Précision du fondateur (2026-12-06) :** le segment passe à l'orange au clic sur « Continuer » **depuis les étapes 1, 3 et
5** (celles-là seules : 2 et 4 restent vertes). Piste : ce qui distingue 1, 3, 5 de 2, 4 (champs que `flushAll` envoie
ou non, étape dont la saisie est tenue en état local, étape 3 = réseaux, étape 5 = visuels ; manque calculé à
l'instant du changement d'étape avant que le `PATCH` ait rendu sa réponse). Le test de non-régression clique
« Continuer » depuis chacune des cinq étapes, un profil entièrement rempli, et exige des segments `done` à chaque fois.
**Lire :** annexe § Revue UX (AP1, AP2), `modele-archi.md` (état gardé, `flush`), `modele-ux.md` (C41 : `done`/`gap`/`todo`) ;
code (`apps/web/src/components/`) : `creator-profile/creator-profile-steps.ts` (`stepStatesOf`, `stepsToCompleteOf`,
`STEP_OF_*`), `creator-profile/CreatorProfileScreen.tsx` (changement d'étape, `flushAll`, lecture du profil après
PATCH), `member/ui/Wizard.tsx` ; `member/save-status-view.ts` ; `tests/profile-steps.test.ts` ;
`e2e/creator-profile.spec.ts` ; la marque (`brand-profile/brand-profile-steps.ts`, `BrandProfileScreen.tsx`) a la même
logique : même contrôle.
**Diagnostic d'abord (sans écrire de code de produit) :** reproduire en local par un parcours e2e jetable (créateur
neuf, les cinq étapes remplies complètement, « Continuer » à chaque étape, puis revue) ; relever à chaque étape les états
de C41 et la liste `missingRequired` servie. Écarter ou confirmer : (a) manques lus sur une réponse de `PATCH` ou de lecture
antérieure au `flush` (état périmé) ; (b) champ que l'étape ne rend pas mais que `missingRequired` compte (table
`STEP_OF_*` incomplète) ; (c) valeur vide normalisée différemment côté client et côté serveur (espaces, liste vide,
réseau sans audience) ; (d) étape 5 et visuels dont l'obligation dépend d'un état tenu mais non rechargé. Dire la cause
dans le corps du commit.
**Livrer :** le correctif de la cause trouvée, au plus simple, côté client seul ; aucun champ, route ni migration ;
même défaut cherché côté marque et corrigé s'il y est.
**Ne pas toucher :** textes et clés ; tokens ; `apps/api`, `packages/*`, `supabase/**` ; `e2e/visual/**`.
**Prouver :** `pnpm check:fast` ;
`pnpm --filter @influx/web exec playwright test e2e/creator-profile.spec.ts e2e/brand-profile.spec.ts --reporter=line` ;
un test de non-régression par la cause (unitaire dans `tests/profile-steps.test.ts` si la cause est la table ou la
normalisation ; e2e dans le parcours existant, +2 s au plus, si c'est l'état périmé) : rouge sans le correctif, une
fois ; tous les segments `done` à la revue quand tout est rempli, « n étapes à compléter » absent. Budget e2e mesuré
(`--workers=1`) et dit dans le corps.
**Arrêt si :** la cause est côté serveur (`missingRequired` faux) : décrire, ne pas corriger ; un texte ou une clé neuf serait
nécessaire ; le défaut ne se reproduit pas en local (alors dire les états observés, sans correctif).
