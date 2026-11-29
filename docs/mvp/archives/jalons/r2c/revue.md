# R2C-R — revue groupée de fin de jalon
Plage : `<parent de 01>..HEAD` (`01` à `04`, plus les `fix-n` éventuels). Deux rapports de **10 Ko au plus** : détail complet (fichier, ligne, scénario, correctif) pour « bloquant » et « jalon » ; **une ligne** pour « avant production » et « plus tard ». Synthèse dans `r2c/annexe.md` § Revue ; une ligne `fix-n` dans `r2c/run.md` par constat bloquant ou jalon. Aucun fichier modifié par la revue.

## Pour `testeur` (`sonnet` · `high`) — constats `R2CT-n`
- Inv. 2, 4 : `R2C-T1` (plancher 9 → 11 au moins, aucune assertion retirée sans remplaçante plus stricte), `R2C-T2` (5 suites Cat. B, planchers de `db-tests/case-floors.ts` inchangés).
- Inv. 6 : preuve locale consignée avec les commandes exactes de la CI (seed compris) ; 2 éclats `db` + 3 éclats `e2e` verts ; durées avant/après citées ; éclat `db` ≤ 7 min 30 ; ou repli `EC-R2C-1` motivé par l'erreur exacte.
- Inv. 5, 7 : constats `02` et `04` présents, horodatés, cohérents (second `config push` sans diff ; comptes avant/après ; `storage.objects` = 0 ; 3 compartiments).
- Diff vide sur `apps/api/src/`, `supabase/migrations/`, `packages/contracts/`, `packages/web-platform/`, `apps/web/`, `apps/backoffice/`.
- `pnpm check` exécuté en `01` (preuve dans le message ou la note).

## Pour `expert-cybersecurite` (`opus` · `xhigh`) — constats `R2CS-n`
- Inv. 3, 4 : `eslint.config.mjs` (aucun `@supabase/*` hors `auth-js` dans `supabase.ts`), `FORBIDDEN_PACKAGES` effectif sur manifeste **et** lockfile, témoin exercé.
- Inv. 5 : seule la ligne `[storage.s3_protocol]` change ; poussée sur `staging` ; aucun autre réglage Auth/API modifié par le `config push` ; clés S3 absentes ou réserve `EC-R2C-3`.
- Inv. 6 : `ci.yml` n'affaiblit aucun contrôle (ancre `I-4`, `--frozen-lockfile`, versions épinglées, permissions du jeton) ; seules les listes `-x` et les deux étapes Storage changent.
- Inv. 7, 8 : vidage par l'API REST seule ; aucun secret, ref de projet, clé d'objet ni URL signée dans les commits, l'annexe ou l'historique shell cité ; `03` P10.6 tenu en base.
- **Marqueur I-4** : `node packages/test-kit/scripts/check-security-review.ts <parent de 01> HEAD` ; lister les SHA de `02` et `03` à couvrir en `05` (avis favorable ou non, par commit).
