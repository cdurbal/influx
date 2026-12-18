# RUK-fix-2 — `fix(backoffice): sync line, identity marks and row chevrons of the records`
Grille `dev-react-node`.
**Constats :** annexe § Revue, RUKU-3, RUKU-4, RUKU-5 (jalon). Après fix-1 (mêmes couples).
**Lire :** fiche (invariants 1, 12, 13, 17) ; `MQ/proto-bo-fiche-compte.html` l. 151-159 ; `MQ/proto-bo-campagne.html`
l. 151-154 ; code : `BO/AccountSide.tsx` l. 117-145, `AccountCreatorBlocks.tsx` l. 125-134, `AccountBrandBlocks.tsx`
l. 187-198, `ui/IdentifiedView.tsx` l. 80-101, `AccountScreen.tsx` l. 182-192, `AccountTodo.tsx` l. 53-80,
`CampaignRecordBlocks.tsx` l. 75-101, `ui/RowList.tsx` (prop `end`), `ui/icons.ts`.
**Livrer :**
- RUKU-3 : aucune ligne de cause quand `status.cause === "synced"` : l'état seul, comme la maquette.
- RUKU-4 : `IdentifiedMark` dans les titres « Réseaux et audience » et « Interlocuteur », avec les clés gelées
  `accountCreator.markLabel` et `accountBrand.contactMarkLabel` (RUK-T1) ; nom accessible des titres inchangé ; `mark`
  et `contactMark` retirées si plus rien ne les lit.
- RUKU-5 : `ChevronRightIcon` (`aria-hidden`, `size-(--size-icon-sm)`) en `end` de chaque ligne de « À traiter », fiche
  et campagne ; dans `PW/visual/app-deviations-ruk.ts`, `todo` réécrit et `N1 todo: icons` retiré.
**Ne pas toucher :** `BO/ui/` (jumeaux G8 : la variante `todo` reste sans chevron), `sync-failures-view.ts`, liens et
faits des lignes, lectures (RUK-T4).
**Prouver :** une assertion par constat dans `PW/account-record.spec.ts`, `account-creator.spec.ts`,
`campaign-record.spec.ts` (« Synchronisé » une fois par service à jour ; marque des deux titres de la couleur de celle
du `h1` ; chevron présent, hors de l'arbre accessible) ; `BT/frozen-keys` vert ; couples E06, E17.1 deux passes
`E2E_VISUAL=app`, écarts expliqués réécrits `submitted` ; `pnpm check:fast`. e2e +0 s.
**Arrêt si :** un couple rougit hors de ces trois éléments ; une clé gelée change de mots.
