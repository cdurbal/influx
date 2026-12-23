# SAC-fix-2 — `fix(api): leave D61 figures null when a truncated content batch cannot prove them`
Grille `dev-react-node`. Constat : `SACT-3` (classé « avant production », inclus dans le jalon par le fondateur).
**Tranches :** `apps/api/src/domains/social/sync-worker.ts:995-1045` · `apps/api/src/domains/social/derived-metrics.ts` · `apps/api/src/domains/social/providers/youtube/data-client.ts:545-610` · `apps/api/tests/social-sync-worker.test.ts:2274-2393`
**Cause :** au-delà de 150 contenus en 180 j (`truncated`, `contracts.ts` l. 141), fix-1 dérive `postsLast30Days` d'un lot incomplet : borne basse silencieuse si les 150 retenus tombent tous dans les 30 j (`RG-SA30`, `RG-SA35`).
**Règle (`EC-SAC-R-1`, fixée ici) :** lot tronqué → `postsLast30Days` dérivé seulement si son contenu le plus ancien (toute visibilité) est publié avant `collectedAt − 30 j` (la troncature écarte les plus anciens) ; sinon `null`. `avgCommentsLast12` dérivé seulement si le lot porte au moins 12 contenus publics notés ; sinon `null`. Lot non tronqué et valeur du fournisseur : inchangés. Publications `null` = pas d'audience officielle à cette synchro (0418 l. 429-434), jamais 0.
**Code :** `sync-worker.ts` (bloc fix-1) ; au besoin un prédicat pur dans `derived-metrics.ts` ; `tests/social-sync-worker.test.ts`, `tests/case-floors.ts`.
**Livrer :**
- La règle, commentaire du bloc à jour.
- +3 cas : tronqué tout entier dans les 30 j → publications `null`, commentaires dérivés ; tronqué couvrant la fenêtre → publications exactes ; tronqué avec moins de 12 publics → commentaires `null`. Plancher 27 → 30.
**Ne pas toucher :** `data-client.ts`, `contracts.ts`, migrations, tests base.
**Prouver :** `pnpm --filter @influx/api test:unit -- tests/social-sync-worker.test.ts --reporter=dot` ; `pnpm check:fast`.
**Arrêt si :** l'ordre de `UU…` ou la sémantique de `truncated` contredit la règle (troncature qui écarte des contenus récents).
