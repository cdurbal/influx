# RUL-fix-5 — `fix(ui): landmarks named apart, axe best practices in the acceptance pass`
Grille `dev-react-node`. Skill : `design-system-influx`. R, RULT-1 (jalon).
**Lire :** fiche (invariant 9) ; annexe § Tests (RUL-T6), § Revue (RULT-1) ; `04.md` l. 7 ; code : `e2e/support/axe.ts`,
`e2e/visual/app.spec.ts` (l. 241-270), `member/ui/StickyAside.tsx` (`MobileActionBar`), `creator-search/AnonymousProfileScreen.tsx`
(l. 421), `ProfileSelection.tsx` (l. 162), `campaign/CampaignRecord.tsx` (l. 499, 532) ; backoffice
`MemberInvitationsScreen.tsx` (l. 375-380), `ui/DenseTable.tsx` (l. 245-248), `HealthParts.tsx` (l. 45), `Health*.tsx` ;
maquettes `proto-profil-anonyme.html` (l. 229, 246), `proto-campagne-marque.html` (l. 204, 231), `proto-bo-admin.html`
(l. 158, 304-318).
**Livrer :**
- option `bestPractice` d'`expectNoAxeViolation` (tag `best-practice` en plus), passée par la seule passe RUL-T6
  d'`app.spec.ts` ; les parcours de CI gardent leurs tags ;
- un nom distinct pour chaque repère homonyme (`landmark-unique`) : `E02b.1:profil` et `E18.1:publiee` à 375 ;
  `E21.4:invitations`, `invitation-creee` et `E21.7:sante` à 1 280 et 1 440. La maquette fait foi (ses noms, aucun repère
  où elle n'en a pas) ; corriger à l'appel, sans changer les autres usages de `MobileActionBar` ni de `DenseTable` ;
  libellé neuf pris dans les libellés existants si possible, sinon FR et EN ;
- écarts de couples déplacés relistés sous leur cause de `06b` §7, aucun sans cause.
**Ne pas toucher :** clés gelées (`frozen-keys-*.json`) ; tokens ; maquettes ; règles axe désactivées ou exclues.
**Prouver :** `e2e/visual/app.spec.ts` (`E2E_VISUAL=app`, 5 états, axe à 0 avec `best-practice`) ; `brand-creator-shortlists`,
`campaign-record`, `backoffice`, `backoffice-ops-screens` ; `frozen-keys.test.ts` des deux fronts ; `pnpm check:fast`.
**Arrêt si :** un nom exige un arbitrage de produit ou une clé réglementaire ; une autre violation `best-practice`.
