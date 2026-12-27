# L4H-fix-11 — `docs(mvp): L4H attestation scope and the warning key before the closing push`
Documentation seule. Constats L4HS-1, L4HS-2 (jalon, annexe § Revue), à valider par le fondateur.
**Tranches :** `docs/mvp/jalons/l4h/annexe.md:40-44` · `docs/mvp/jalons/l4h/annexe.md:72-72` · `docs/mvp/jalons/l4h/cloture.md` · `apps/api/src/config/schema.ts:1544-1552` · `apps/api/src/config/schema.ts:1650-1660`
**Code :** `docs/mvp/jalons/l4h/annexe.md` (l. 42, l. 72), `docs/mvp/jalons/l4h/cloture.md` (étapes 4, 5, 8).
**Livrer :**
- annexe l. 42 : commits I-4 = 02, 03, 04, 05 (0442, `c30eeb5c` : `SECURITY DEFINER`, `GRANT` de colonne sur `profiles.advertiser_profiles`) et fix-1 (0443) ; l. 72 cohérente ;
- `cloture.md` étape 5 : l'attestation `security-reviewed: 2026-12-27 covers` liste mot pour mot les 16 sha de L4HS-1 ; un sha de fix-7 à fix-10 s'y ajoute seulement s'il touche une migration, une politique, un `GRANT` ou `audit.*` ;
- `cloture.md`, avant l'étape 8 : « Action FONDATEUR », texte de L4HS-2 ; sans confirmation du fondateur que la clé est posée sur `staging`, `ETAT: arret fondateur` avant le push ;
- `cloture.md` étape 4 : `MESSAGE_WARNING_KEY` de `production`, valeur propre, au reliquat de l'ouverture.
**Ne pas toucher :** § Revue de l'annexe, critère de fin, code, `staging`.
**Prouver :** `node .claude/scripts/jalon.mjs lint l4h` sans erreur.
**Arrêt si :** l'étape 8 n'a pas d'emplacement clair pour l'action (le dire en note, ne rien inventer).
