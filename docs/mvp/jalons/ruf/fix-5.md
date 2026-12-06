# RUF-fix-5 — `test(web): no link from a typed address and no amount on the RUF screens, in French and English`
Grille `testeur`.
**Lire :** annexe § Revue (RUFS-1, RUFT-4) ; fiche, invariants 7 et 8 ; `modele-secu.md` §3 ; code
(`apps/web/src/components/`) : `creator-profile/creator-recap.ts` l. 151, `brand-profile/brand-recap.ts` l. 100, 182 ;
specs (`apps/web/e2e/`) : `creator-portfolio.spec.ts` l. 280-373, `brand-profile.spec.ts` l. 144-414 et 594,
`verification-brand.spec.ts` l. 160-180, `creator-profile.spec.ts` l. 387-394, 483, 733, 900-903, 1017-1130.
**Livrer :**
- RUFS-1 : `main a[href^="http"]` à 0 sur E03.6 et E03.7 (FR 375, EN 1 440), E10.4, E10.5, E10.6 et la ligne du badge,
  chaque fois avec une valeur `https://` semée et affichée (portfolio : l'URL Instagram du semis ; marque : `contactUrl`
  saisi en `https://…` dans le test l. 144, le site réduit à son domaine) ;
- RUFT-4 : `/[€$£]|\b(tarifs?|prix|montants?|price|fee|amount)\b/i` sur `shown` (EN), la revue E03.6 et « Mon profil »
  E03.7 en FR et EN ; aucun faux positif sur « engagement rate » ; motifs des l. 394 et 902 gardés.
**Ne pas toucher :** code de produit ; aucune assertion retirée ni assouplie.
**Prouver :** `pnpm check:fast` ; `pnpm --filter @influx/web exec playwright test e2e/creator-portfolio.spec.ts
e2e/brand-profile.spec.ts e2e/verification-brand.spec.ts e2e/creator-profile.spec.ts --reporter=line` ; chaque ajout
rouge une fois sur un défaut injecté, non commité : `profileUrl` puis `contactUrl` rendus en `<a href>` (RUFS-1) ; une
valeur EN affichée par l'étape 3 portant « price » (RUFT-4). Budget ≤ +1 s (`--workers=1`), dit dans le corps. Tests
seuls : pas d'I-4.
**Arrêt si :** une adresse saisie est déjà rendue en lien, ou un montant paraît (défaut de produit : constat, pas de
correctif ici) ; budget dépassé.
