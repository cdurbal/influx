# RUE-fix-1 — `fix(web): name the path alone in the G3 report and prove the focus after a slow home`
Grille `dev-react-node`.
**Lire :** fiche (invariants 5, 11, 15) ; annexe § Revue (RUES-1, RUET-6) ; `modele-archi.md` §1 (`Grep "G3"`) ;
code : `W/member/client-links.ts` l. 80-134 (`decisionOf`, l. 95), `W/member/ClientLinks.tsx` l. 40-60 ;
`tests/client-links.test.ts` l. 189-215 ; `e2e/signup-nominal.spec.ts` l. 158-172, 287-299, 325-341 ;
`e2e/support/journey.ts` l. 316-330 (`expectArrivalAt`).
**Livrer :**
- RUES-1 : la décision `unprefixed` ne porte que `destination.pathname` (ni requête ni ancre, D60) ; `push`
  inchangé (requête et ancre gardées) ;
- `client-links.test.ts` l. 199-201 attend `"/marque"` ; un cas neuf : requête et ancre
  (`/marque?email=a%40b.c#x`) jamais rapportées ; G1, G2 et le préfixe nu inchangés ;
- RUET-6 : aux trois arrivées de `signup-nominal.spec.ts` (l. 172, 299, 341), `page.route` retarde de 500 ms
  `**/api/v1/me/brand-profile` ou `**/api/v1/me/creator-profile`, puis `route.continue()` ; `expectArrivalAt`
  inchangé ; route levée après l'arrivée.
**Ne pas toucher :** `config/link-report.ts` (RUES-3, plus tard) ; navigation `push` ; vitrine ; `apps/api`,
`packages/*`.
**Prouver :** `pnpm check:fast` ; `pnpm --filter @influx/web exec vitest run tests/client-links.test.ts` ;
`pnpm --filter @influx/web exec playwright test e2e/signup-nominal.spec.ts --reporter=line` ; cas G3 neuf rouge
sur l'ancien code (vérifié une fois) ; plancher de `tests/case-floors.ts` relevé ; e2e : aucun parcours ajouté,
budget +1,5 s (3 × 500 ms), dit dans le corps du commit. Commit signalé I-4 (délégué de clic, S) : la clôture
ajoute son sha à l'attestation (annexe § Revue).
**Arrêt si :** le `h1` n'a pas le focus sous le retard (défaut d'écran : `ETAT: arret invariant`, état observé) ;
une autre attente G1 à G3 change.
