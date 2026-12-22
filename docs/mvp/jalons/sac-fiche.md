# Jalon SAC — Connecteur de référence YouTube (`YouTubeProvider`) et provenance `official_api`
> Source : `docs/mvp/jalons/lot6.1-social-apis-plan.md` (ligne SAC) · `docs/social-apis/08-lots-jalons-commits.md` l. 59–69 · 2026-12-22 · Branche : `gemini-social-apis` · Statut : à valider · Annexe : `sac/annexe.md`

## Objectif et périmètre
Clore le jalon macro `SA-1` en branchant le premier connecteur réel sur le socle `SAA`/`SAB` :
- `apps/api/src/domains/social/providers/youtube/` : OAuth Google + identité de chaîne, Data API v3 (chaîne, uploads, vidéos), Analytics API v2 (performances, Shorts/VOD/Live), démographie adulte (filtre `D15`) ;
- modèle écrit de la provenance officielle (`sac/modele.md`, ligne d'arbitrage), puis migration `0421` (**I-4**, ex-`0418`, renumérotée par `fix-6`) : `official_api` sur les trois tables de chiffres, badges automatiques `D115`, porte de projection `D61`, fait `AL68` ;
- câblage du fournisseur dans le registre (`server.ts`, `worker.ts`), projection `D61` et rétention 30 j à chaque synchro ;
- suite base bout en bout contre `social-api-double`, et fiche de remise `SA-1` à la clôture.

**Ne change pas :** aucun écran (`SAE`), aucun consentement ni projection démographique publique (`SAD`), aucun score (`SAF`/`SAG`), aucune entrée `backoffice.alert_definitions` (`SAI`), aucun parcours Playwright (+0 s), aucun SDK Google, aucune variable d'environnement nouvelle (les quatre `YOUTUBE_*`/`SOCIAL_YOUTUBE_MODE` existent), ni `WRITE_ORIGIN_EXCEPTIONS` ni les 4 fichiers épinglés `PP-12`.

## Invariants
1. **Clients natifs (`D124`)** : zéro dépendance nouvelle ; tout appel passe par `boundedFetch` (10 s, 1 MiB, sans redirection) sur une liste fermée d'origines Google, ou la seule origine `YOUTUBE_API_BASE_URL` quand elle est posée (doublure).
2. **Scopes lecture seule (`06` §1.2, `RG-SA03`)** : `youtube.readonly` requis, `yt-analytics.readonly` demandé par défaut (absent → `partial_scopes`) ; `youtube`, `youtube.force-ssl`, `youtube.upload`, `yt-analytics-monetary.readonly` jamais demandés ; `access_type=offline`, `prompt=consent select_account`, `include_granted_scopes=false`, PKCE `S256`.
3. **Quota (`06` §3)** : jamais `search.list` ; `channels` (1) → `playlistItems` sur `UU…` (≤ 3 pages) → `videos` par lots de 50 ; chaque résultat porte `quotaUnitsSpent` exact ; Analytics compte 0 unité Data.
4. **Jamais de zéro inventé (`RG-SA30`, `CL-4`)** : `reach`/`impressions`/`saves` = `NULL` + `unavailable_by_api` ; abonnés masqués = `NULL` + `hidden_by_owner` ; commentaires désactivés ≠ 0 ; seuil de confidentialité = `restricted_by_threshold` ; `followersIsRounded` vrai dès 1 000.
5. **Mineurs exclus (`D15`, `RG-SA34`)** : `age13-17` jetée dans le connecteur avant tout retour ; `45-54`/`55-64`/`65-` agrégées en `45_plus` ; aucune renormalisation à 100 % ; `gender` seulement avec `viewerPercentage` ; `country` et `ageGroup,gender` en requêtes distinctes.
6. **Formats et minimisation** : `creatorContentType` → `api_native`, repli durée ≤ 180 s ou `liveStreamingDetails` → `duration_heuristic` ; vidéos privées ou non répertoriées exclues du scoring ; ni titre ni description conservés.
7. **Erreurs fermées (`02` §2.3, `CL-3`, `CL-6`, `CL-7`)** : `items: []` → `account_not_found` ; rôle Studio délégué (`403`) → `account_type_ineligible` ; `invalid_grant` → zéro retry ; `quotaExceeded`/`429` → classe quota (pause du bucket) ; aucune exception HTTP brute hors du fournisseur.
8. **Zéro fuite (`18` T1/T11/T13)** : ni jeton, ni `code`, ni handle ou URL brute dans les erreurs, `pino`, `ops` ou `audit.audit_events`.
9. **Provenance et badges (`D115`, `D114`, `D34`)** : appliqués exactement comme `sac/modele.md` les fixe ; écritures par portes `SECURITY DEFINER` seulement (`search_path=''`, 0 SQL dynamique), zéro droit nouveau à `influx_advertiser`, aucun champ identifiant ajouté en Couche A ; un badge manuel n'est jamais écrasé hors règle écrite.
10. **Projection `D61` (`RG-SA35`)** : `followers_count`, `posts_last_30_days`, `avg_comments_per_post` projetés avec `figures_source='official_api'` et `figures_measured_at=collected_at` ; l'historique garde déclaré et officiel ; `AL68` (> 30 %) est un fait journalisé, jamais une sanction.
11. **Rétention (`D123`)** : `retention_expires_at = collected_at + 30 j`, renouvelée à chaque synchro réussie ; purge `E-9` inchangée.
12. **Option A et isolation** : jamais de `supabase db reset` ni de `test:db` local ; preuve base et navigateur en CI `origin/gemini-social-apis` ; aucune touche à `main`, `.claude/`, `CLAUDE.md`, `.env*`.

## Lectures
Le détail par ligne est dans le champ **Tranches** de chaque prompt (`J brief sac <n>`).
- **01–04 (fournisseur)** : `06` §1–4 ; `03` §3.E et §4 ; `02` §2.2–2.3 ; `contracts.ts`, `errors.ts`, `http.ts` ; doublure `packages/test-kit/src/social-api-double.ts`.
- **05 (arbitrage)** : `D115+`, `D123+`, `D61`, `D34`, `D84` ; `0221` badges (l. 864–990) ; `0225` ; `0417` `persist_sync_snapshots` (l. 384–600) ; `02` §4.4–4.5.
- **06 (migration)** : `sac/modele.md` ; mêmes migrations ; `expected-rights.ts` ; `db-tests/social-schema.test.ts`.
- **07 (câblage)** : `registry.ts` l. 34–110, `server.ts` l. 705–720, `worker.ts` l. 490–505, `sync-worker.ts` l. 950–1190, `worker/repository.ts` l. 300–365.
- **08 (preuves)** : `03` §4–5 ; `db-tests/social-oauth-and-sync.test.ts` (patron), `shards.ts`, `case-floors.ts`.

## Commits
| # | Titre imposé (Conventional Commits) | Contenu en une phrase |
|---|---|---|
| 01 | `feat(api): implement YouTube OAuth client and channel identity verification` | `providers/youtube/{endpoints,auth}.ts` : URL d'autorisation, échange, refresh, révocation, `channels.list?mine=true`, cas Brand Account, sans chaîne, abonnés masqués. |
| 02 | `feat(api): implement YouTube Data API v3 channel and recent videos fetcher` | `providers/youtube/data-client.ts` : chaîne, uploads `UU…`, `videos.list` par 50, exclusion privées/non répertoriées, unités de quota exactes. |
| 03 | `feat(api): implement YouTube Analytics API v2 performance and format split client` | `providers/youtube/analytics-client.ts` : `reports.query` (vues, likes, commentaires, partages, rétention, abonnés gagnés/perdus), Shorts/VOD/Live, `partial_scopes`. |
| 04 | `feat(api): implement YouTube Analytics demographics client with D15 minor filter` | `providers/youtube/demographics-client.ts` : pays puis âge/genre en requêtes séparées, `age13-17` jetée, `45_plus`, `restricted_by_threshold`. |
| 05 | — *(arbitrage `architecte`)* | `sac/modele.md` : badges automatiques sans agent, provenance `official_api`, porte de projection `D61`, `engagement_band`, `AL68`, effets d'une révocation. |
| 06 | `feat(db): extend verification badges and profiles for official_api provenance` | Migration `0421` (ex-`0418`) selon `sac/modele.md`, `expected-rights.ts`, smoke `social-schema.test.ts` (**I-4**). |
| 07 | `feat(api): wire YouTubeProvider into registry, D61 projection and retention 30d` | `providers/youtube/index.ts`, registre dans `server.ts`/`worker.ts`, appel de la porte `0421` après chaque synchro, rétention 30 j. |
| 08 | `test(api): add full YouTube connector integration and quota/retention tests` | `db-tests/social-youtube-connector.test.ts` (shard équilibré) : bout en bout contre la doublure, `invalid_grant` (`SABT-1`), quotas, purge, `AL68`, badges. |
