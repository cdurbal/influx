# RUE-fix-2 — `test(web): the loading and error of the homes, the member 404 and error, axe in both languages`
Grille `dev-react-node`.
**Lire :** fiche (invariants 8, 11, 12, 15) ; annexe § Tests (RUE-T4, RUE-AX), § Revue (RUET-3, RUET-4) ; `E01a`,
`E01b` §7, `E11b`, `E20b` §10 (`Grep`, tranches seules) ; code : `W/brand-profile/BrandHome.tsx` l. 95-110,
`W/creator-profile/CreatorHome.tsx`, `app/[locale]/(member)/not-found.tsx`, `error.tsx` ; specs
`e2e/journey-screens.spec.ts` l. 1-60, `account-screens.spec.ts` l. 90-180, `member-shell.spec.ts` l. 395-420.
**Livrer :**
- RUET-3 : par accueil, un cas e2e (marque en FR, créateur en EN) : `page.route` abat
  `**/api/v1/me/brand-profile` (resp. `creator-profile`) ; chargement annoncé, puis erreur et « Réessayer » ;
  route levée, « Réessayer » rend l'accueil ; titre `E01.n-Tm` de la fiche ;
- RUET-4 : la 404 membre (adresse inconnue sous l'espace) et l'erreur membre rendues par Next
  (`not-found.tsx`, `error.tsx`), FR et EN, lien de retour souligné ;
- axe `locale × [375, 1440]` par les boucles existantes : E11.4 panneau d'aide ouvert, E11.5, E11.6, E11.7,
  E20.5 en EN, écrans C50 sans maquette (CGU bloquantes, déconnecté, supprimé, 404, erreur, compte interne,
  suspendu).
**Ne pas toucher :** code des écrans ; assertions existantes ; `apps/api`, `packages/*`.
**Prouver :** `pnpm check:fast` ; chaque spec touchée,
`pnpm --filter @influx/web exec playwright test <spec> --reporter=line` ; chaque cas neuf rouge sans son
comportement (vérifié une fois) ; `e2e/case-floors.ts` relevé ; budget +2 à +3 s mesuré par spec avant et
après, dit dans le corps du commit.
**Arrêt si :** axe trouve une règle, ou un état diffère de sa fiche (correctif d'écran hors de ce prompt) ;
l'erreur membre ne se provoque qu'avec un chemin de test dans le code de production ; budget > +3 s.
