# RUF-fix-7 — `test(web): the RUF tests named by their identifiers, and the creator states without a mockup`
Grille `testeur`.
**Lire :** annexe § Tests (table), § Revue (RUFT-8) ; `E03b` §5 (l. 76-99) ; `ruf/modele-ux.md` (familles F1 à F8) ;
code (`apps/web/src/components/creator-profile/`) : `CreatorProfileScreen.tsx` l. 184-248, `creator-publication-view.ts`
l. 52 ; specs (`apps/web/e2e/`) : titres `test(` de `creator-profile.spec.ts`, `creator-portfolio.spec.ts`,
`brand-profile.spec.ts`, `verification-brand.spec.ts`, `visual/app.spec.ts`.
**Livrer :**
- chaque identifiant de l'annexe § Tests absent aujourd'hui (E03.4-T01, E03.5-T01, T02, E03.6-T01 à T03, E03.7-T01,
  T02 en e2e, E03.8-T01, E10.4-T01 à E10.7-T01, RUF-T4, RUF-T5) dans un titre de test ou de `test.step` ; aucun test
  scindé, aucune assertion déplacée ;
- trois cas courts dans `creator-portfolio.spec.ts` : sans alias (`page.noStorefront`, interrupteur inactif) ;
  modification refusée d'un profil publié (`refusalViewOf`, révision) ; chargement, indisponible (`page.unavailable`),
  hors ligne (`account.offline`) ;
- dans le corps : table identifiant → test et `CA` → test, construites par `Grep`.
**Ne pas toucher :** code de produit ; aucune assertion retirée ni assouplie.
**Prouver :** `pnpm check:fast` ; `pnpm --filter @influx/web exec playwright test e2e/creator-portfolio.spec.ts
e2e/creator-profile.spec.ts e2e/brand-profile.spec.ts e2e/verification-brand.spec.ts --reporter=line` ; chaque cas
ajouté rouge une fois sur un défaut injecté, non commité : `EmptyState` de `page.noStorefront`, avis de la révision
refusée, `ErrorNotice` de `page.unavailable` retirés. Budget ≤ +3 s (`--workers=1`), dit dans le corps ; planchers
relevés.
**Arrêt si :** un état diffère de `E03b` §5 et de B (constat) ; un identifiant n'a aucun test (constat, rien d'inventé) ;
budget dépassé.
