# RUG-fix-1 — `fix(web): long words wrap on the campaign screens instead of widening the page`
Grille `dev-react-node`. Skill : `design-system-influx`.
**Avertissement :** `expert-ux` n'avait ni navigateur ni shell : J1 est déduit du code (cause certaine, rendu jamais vu).
Reproduire d'abord ; si le rendu contredit le constat, arrêt.
**Lire :** annexe § Revue UX (J1) ; code (`apps/web/src/components/`) : `campaign/ReadingParts.tsx` l. 31, 60-80 ;
`campaign/campaign-classes.ts` l. 109-110, 140 ; `campaign/CampaignReadBody.tsx` l. 252-258, 346 ;
`member/ui/feed-card-classes.ts` l. 27-29, 49-50 ; `campaign/CampaignFormScreen.tsx` l. 530-537 ; specs
`e2e/creator-campaigns.spec.ts` l. 62-123, 398-482, `e2e/brand-campaign-states.spec.ts` l. 54-156.
**Livrer :**
- d'abord, sans correctif, le cas ci-dessous rouge, chaque débord nommé ; un endroit qui ne déborde pas reste intact (EC) ;
- `wrap-anywhere` sur les six jeux : `BriefText`, `RECORD_TITLE_CLASSES`, `READ_BRAND_NAME_CLASSES`, présentation de
  la marque, titre et méta de C48, nom de l'en-tête de E07 ; `line-clamp-5` et mesure de « Lire la suite » inchangés ;
- un cas à 375, FR puis EN : mot de 45 signes sans espace dans le titre et le brief (nom et présentation de la marque si
  le semis l'accepte) ; E08.1, E08.2, E18.1, en-tête de E07 : `scrollWidth <= clientWidth` du document et de chaque
  élément corrigé, mot entier dans le DOM ; part marque en cas jumeau (`brand-campaign-states`) si une seconde session
  l'exige ; planchers relevés.
**Ne pas toucher :** tokens ; textes ; `wrap-anywhere` déjà posés ; `apps/api`, `packages/*` ; tolérances et masques.
**Prouver :** `pnpm check:fast` ; `pnpm --filter @influx/web exec playwright test e2e/creator-campaigns.spec.ts
e2e/brand-campaign-states.spec.ts e2e/charter-rendering.spec.ts --reporter=line`, le cas rouge sans le correctif ;
`E2E_VISUAL=app` des couples E07, E08, E18.1 (local) : écarts inchangés. Budget ≤ +3 s (`--workers=1`), dit dans le corps.
**Arrêt si :** aucun débord sans le correctif (constat contredit) ; un couple visuel change ; token ou texte neuf ;
budget dépassé.
