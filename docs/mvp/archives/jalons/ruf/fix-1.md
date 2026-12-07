# RUF-fix-1 — `fix(web): keep the wizard foot above the bottom bar and the focused field above the foot`
Grille `dev-react-node`. Skill : `design-system-influx`.
**Lire :** annexe § Revue UX (J1) ; `E03a` l. 155 ; `E10a` l. 115 ; `R05` l. 69 ; code (`apps/web/src/components/`) :
`member/ui/wizard-classes.ts` l. 116-123, `Wizard.tsx` l. 219-220, `page-frame-classes.ts` l. 42-47 ;
`member/shell-classes.ts` l. 57-62 ; `brand-profile/brand-profile-classes.ts` l. 14 ; `landing/CookieBanner.tsx`
l. 58-75 ; `src/app/globals.css` l. 49-87, `(space)/layout.tsx` l. 17 ;
`e2e/creator-profile.spec.ts` l. 462-463 ; `e2e/member-shell.spec.ts` l. 212-225.
**Livrer :**
- attribut sur le pied (`Wizard.tsx:220`) ; dans `globals.css` (base, `env()` sans utilitaire), sous 768 px,
  `bottom: calc(var(--size-nav-bottom-height) + env(safe-area-inset-bottom))` (modèle l. 78-80) ;
  `max-md:bottom-…` retiré (`wizard-classes.ts:121`) ;
- hauteur du pied mesurée (ResizeObserver, comme `--cookie-banner-height`) ; `scroll-padding-bottom` et réserve sous le
  dernier contenu = barre + pied + zone de geste, pied sur deux lignes compris ; rien ne change dès 768 px ;
- aucun token, clé ni texte neuf ; `--size-mobile-space-wizard` gardé (sans appelant : dit) ;
- C39 (`sticky-aside-classes.ts:12`), même défaut : dit dans le corps, non corrigé.
**Ne pas toucher :** tokens ; textes ; C39 ; `[data-action-bar]` ; `apps/api`, `packages/*`.
**Prouver :** `pnpm check:fast` ; `pnpm --filter @influx/web exec playwright test e2e/creator-profile.spec.ts --reporter=line` ;
un test à 375 px (`boundingBox`) : pied entier au-dessus de `[data-member-nav]` ; champ hors écran atteint par Tab
entier au-dessus du pied ; en bas de page, dernier contenu au-dessus du pied ; rouge sans le correctif. Zone
de geste simulée si Chromium accepte `Emulation.setSafeAreaInsetsOverride`, sinon dit (vue à F1). Budget ≤ +2 s
(`--workers=1`), dit dans le corps.
**Arrêt si :** token ou texte neuf nécessaire ; rendu dès 768 px changé ; budget dépassé.
